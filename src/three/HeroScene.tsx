import { Suspense, useEffect, useMemo, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Environment, Float, Lightformer, useTexture } from '@react-three/drei';
import * as THREE from 'three';
import { motionState } from '../lib/motion';

/* --------------------------------------------------------------------------
   Hero 3D avatar.
   The cut-out photograph is drawn unlit (no tone mapping, no lighting), so
   skin tone and facial identity are never altered. Depth comes from layers:
   far shapes → particles → glow & ring → rim light → body → head, each moving
   at its own rate with the cursor. The head layer turns a few degrees toward
   the cursor; the torso breathes; everything floats and eases back to rest
   when the cursor leaves. Scrolling turns the whole scene.
   -------------------------------------------------------------------------- */

interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

interface Eyes {
  left: { x: number; y: number };
  right: { x: number; y: number };
  radius: { x: number; y: number };
}

export interface HeroSceneProps {
  src: string;
  crop: Region;
  head?: Region;
  /** Pupil positions: enables eye tracking and blinking on the head layer. */
  eyes?: Eyes;
  /** Fewer particles/shapes and lower pixel ratio for phones & tablets. */
  lite: boolean;
  /** Pause rendering when the hero is scrolled out of view. */
  active: boolean;
  onReady: () => void;
}

const PINK = '#DB547C';
const RASPBERRY = '#B81850';
const BURGUNDY = '#800021';
const BLUSH = '#FFB3C6';
const PEACH = '#FFE4D8';
const FIG_H = 3;

/* ---------- canvas-generated textures (no extra downloads) ---------- */

function makeCanvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function useSceneTextures() {
  return useMemo(() => {
    const glow = makeCanvasTexture(512, 512, (ctx) => {
      const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
      g.addColorStop(0, 'rgba(219,84,124,0.85)');
      g.addColorStop(0.35, 'rgba(184,24,80,0.45)');
      g.addColorStop(0.7, 'rgba(128,0,33,0.12)');
      g.addColorStop(1, 'rgba(48,8,23,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 512, 512);
    });
    const dot = makeCanvasTexture(64, 64, (ctx) => {
      const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      g.addColorStop(0, 'rgba(255,255,255,1)');
      g.addColorStop(0.4, 'rgba(255,179,198,0.6)');
      g.addColorStop(1, 'rgba(255,179,198,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 64, 64);
    });
    return { glow, dot };
  }, []);
}

/* ---------- pointer (whole window, so motion works over the text too) ---------- */

type PointerRef = React.MutableRefObject<{ x: number; y: number }>;

function usePointer(): PointerRef {
  const p = useRef({ x: 0, y: 0 });
  useEffect(() => {
    const move = (e: PointerEvent) => {
      p.current.x = (e.clientX / window.innerWidth) * 2 - 1;
      p.current.y = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    const leave = () => {
      p.current.x = 0;
      p.current.y = 0;
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    window.addEventListener('blur', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
      window.removeEventListener('blur', leave);
    };
  }, []);
  return p;
}

/* ---------- photo-layer shaders ---------- */

const vert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Unlit photo with a crop window and a soft fade at the bottom edge.
// Optional eyes: the iris area shifts a few pixels toward the cursor, and the
// upper lid (skin sampled from just above the eye) sweeps down to blink.
const photoFrag = /* glsl */ `
  uniform sampler2D map;
  uniform vec4 region;   // uv offset.xy, uv size.zw
  uniform vec2 fade;     // plane-local v: alpha 0 at fade.x → 1 at fade.y
  uniform float opacity;
  uniform float eyesOn;
  uniform vec2 eyeL;
  uniform vec2 eyeR;
  uniform vec2 eyeRad;
  uniform vec2 look;     // uv offset of the irises
  uniform float blink;   // 0 open → 1 closed
  varying vec2 vUv;

  vec4 eye(vec2 uv, vec2 c, vec4 base, inout bool hit) {
    vec2 d = (uv - c) / eyeRad;
    float e = length(d);
    if (e > 1.25) return base;
    hit = true;
    // Iris/pupil follow: displace only inside the eye, fading to zero at its edge.
    float m = 1.0 - smoothstep(0.45, 1.0, e);
    vec4 col = texture2D(map, uv - look * m);
    // Blink: the lid edge travels from the top of the eye (d.y = 1) to its bottom.
    float edge = 1.05 - blink * 1.75;
    float inside = 1.0 - smoothstep(0.98, 1.2, e);
    float on = step(0.02, blink);
    float cover = smoothstep(edge - 0.14, edge + 0.14, d.y) * inside * on;
    // Lid skin, "painted in" from around the eye: the skin on the eye's own
    // outline in this direction, mixed with the softer skin just under the eye.
    vec2 dir = d / max(e, 0.001);
    vec4 ring = texture2D(map, c + dir * eyeRad * 1.18);
    vec4 under = texture2D(map, vec2(uv.x, c.y - eyeRad.y * 2.6));
    vec3 lid = mix(under.rgb, ring.rgb, 0.6) * (0.8 + 0.06 * d.y);
    col = mix(col, vec4(lid, col.a), cover);
    // Lash line along the moving lid edge.
    float lash = (1.0 - smoothstep(0.0, 0.2, abs(d.y - edge))) * (1.0 - smoothstep(0.7, 1.0, e)) * on * smoothstep(0.02, 0.3, blink);
    col.rgb *= 1.0 - 0.55 * lash;
    return col;
  }

  void main() {
    vec2 uv = region.xy + vUv * region.zw;
    vec4 c = texture2D(map, uv);
    if (eyesOn > 0.5) {
      bool hit = false;
      c = eye(uv, eyeL, c, hit);
      if (!hit) c = eye(uv, eyeR, c, hit);
    }
    float f = smoothstep(fade.x, fade.y, vUv.y);
    gl_FragColor = vec4(c.rgb, c.a * f * opacity);
    #include <colorspace_fragment>
  }
`;

// Silhouette glow: the photo's alpha, softened and tinted — a moving rim light.
const rimFrag = /* glsl */ `
  uniform sampler2D map;
  uniform vec4 region;
  uniform vec2 fade;
  uniform vec3 color;
  uniform float intensity;
  uniform vec2 texel;
  varying vec2 vUv;
  void main() {
    vec2 uv = region.xy + vUv * region.zw;
    float a = 0.0;
    for (int i = -2; i <= 2; i++) {
      for (int j = -2; j <= 2; j++) {
        a += texture2D(map, uv + vec2(float(i), float(j)) * texel).a;
      }
    }
    a /= 25.0;
    float f = smoothstep(fade.x, fade.y, vUv.y);
    gl_FragColor = vec4(color * intensity, a * f * intensity);
  }
`;

function regionToUv(r: Region) {
  // Texture flipY = true → v=0 is the bottom of the image.
  return new THREE.Vector4(r.x, 1 - r.y - r.height, r.width, r.height);
}

function photoMaterial(map: THREE.Texture, r: Region, fade: [number, number], eyes?: Eyes) {
  const toUv = (p: { x: number; y: number }) => new THREE.Vector2(p.x, 1 - p.y);
  return new THREE.ShaderMaterial({
    uniforms: {
      map: { value: map },
      region: { value: regionToUv(r) },
      fade: { value: new THREE.Vector2(...fade) },
      opacity: { value: 1 },
      eyesOn: { value: eyes ? 1 : 0 },
      eyeL: { value: eyes ? toUv(eyes.left) : new THREE.Vector2() },
      eyeR: { value: eyes ? toUv(eyes.right) : new THREE.Vector2() },
      eyeRad: { value: new THREE.Vector2(eyes?.radius.x ?? 1, eyes?.radius.y ?? 1) },
      look: { value: new THREE.Vector2() },
      blink: { value: 0 },
    },
    vertexShader: vert,
    fragmentShader: photoFrag,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
}

/* ---------- the avatar ---------- */

function Avatar({ src, crop, head, eyes, lite, pointer, onReady }: Omit<HeroSceneProps, 'active'> & { pointer: PointerRef }) {
  const photo = useTexture(src);
  const gl = useThree((s) => s.gl);
  const tex = useSceneTextures();
  const root = useRef<THREE.Group>(null);
  const torso = useRef<THREE.Group>(null);
  const headPivot = useRef<THREE.Group>(null);
  const ringA = useRef<THREE.Mesh>(null);
  const ringB = useRef<THREE.Mesh>(null);
  const rim = useRef<THREE.Mesh>(null);
  // Blink scheduler: a quick close/open every few seconds, sometimes twice.
  const blinkState = useRef({ next: 1.5, start: -1, double: false });
  const lookCur = useRef(new THREE.Vector2());

  const img = photo.image as { width: number; height: number };
  const aspect = (crop.width * img.width) / (crop.height * img.height);
  const fw = FIG_H * aspect;

  useMemo(() => {
    photo.colorSpace = THREE.SRGBColorSpace;
    photo.anisotropy = Math.min(8, gl.capabilities.getMaxAnisotropy());
    photo.needsUpdate = true;
  }, [photo, gl]);

  const bodyMat = useMemo(() => photoMaterial(photo, crop, [0.0, 0.3]), [photo, crop]);

  // Head layer geometry, in the body plane's coordinates.
  const headLayer = useMemo(() => {
    if (!head) return null;
    const w = (head.width / crop.width) * fw;
    const h = (head.height / crop.height) * FIG_H;
    const cx = ((head.x + head.width / 2 - crop.x) / crop.width - 0.5) * fw;
    const bottom = FIG_H / 2 - ((head.y + head.height - crop.y) / crop.height) * FIG_H;
    return { w, h, cx, bottom, mat: photoMaterial(photo, head, [0.0, 0.22], eyes) };
  }, [photo, head, crop, fw, eyes]);

  const rimMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        uniforms: {
          map: { value: photo },
          region: { value: regionToUv(crop) },
          fade: { value: new THREE.Vector2(0.05, 0.4) },
          color: { value: new THREE.Color(PINK) },
          intensity: { value: 0.9 },
          texel: { value: new THREE.Vector2(5 / img.width, 5 / img.height) },
        },
        vertexShader: vert,
        fragmentShader: rimFrag,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    [photo, crop, img.width, img.height],
  );

  useEffect(
    () => () => {
      bodyMat.dispose();
      rimMat.dispose();
      headLayer?.mat.dispose();
    },
    [bodyMat, rimMat, headLayer],
  );

  useEffect(() => {
    // Wait two frames so the first rendered frame is on screen before the fallback fades.
    let a = 0;
    let b = 0;
    a = requestAnimationFrame(() => (b = requestAnimationFrame(onReady)));
    return () => {
      cancelAnimationFrame(a);
      cancelAnimationFrame(b);
    };
  }, [onReady]);

  useFrame((state, dt) => {
    const t = state.clock.elapsedTime;
    const px = pointer.current.x;
    const py = pointer.current.y;
    const scroll = motionState.heroProgress;
    const g = root.current;
    if (g) {
      // Body turns gently toward the cursor, plus a slow idle sway; scroll adds a turn.
      g.rotation.y = THREE.MathUtils.damp(g.rotation.y, px * 0.12 + Math.sin(t * 0.35) * 0.03 + scroll * 0.5, 3, dt);
      g.rotation.x = THREE.MathUtils.damp(g.rotation.x, -py * 0.06 + Math.cos(t * 0.3) * 0.015, 3, dt);
      g.position.y = Math.sin(t * 0.6) * 0.05; // floating
    }
    if (torso.current) torso.current.scale.y = 1 + Math.sin(t * 1.55) * 0.0045; // breathing
    const hp = headPivot.current;
    if (hp) {
      // The head leads the body a little: a few degrees more toward the cursor.
      hp.rotation.y = THREE.MathUtils.damp(hp.rotation.y, px * 0.11, 4, dt);
      hp.rotation.x = THREE.MathUtils.damp(hp.rotation.x, -py * 0.07, 4, dt);
      hp.rotation.z = THREE.MathUtils.damp(hp.rotation.z, -px * 0.02, 4, dt);
    }
    if (rim.current) {
      // Rim light sits opposite the cursor, like a light source following it.
      rim.current.position.x = THREE.MathUtils.damp(rim.current.position.x, -px * 0.05, 3, dt);
      rim.current.position.y = THREE.MathUtils.damp(rim.current.position.y, -py * 0.035 + 0.01, 3, dt);
      rimMat.uniforms.intensity.value = 0.5 + Math.sin(t * 0.8) * 0.08;
    }
    if (headLayer && eyes) {
      const u = headLayer.mat.uniforms;
      // Eyes lead the head: fast, slightly overshooting damp toward the cursor.
      const lx = THREE.MathUtils.clamp(px, -1, 1) * eyes.radius.x * 0.3;
      const ly = THREE.MathUtils.clamp(py, -1, 1) * eyes.radius.y * 0.22;
      lookCur.current.x = THREE.MathUtils.damp(lookCur.current.x, lx, 10, dt);
      lookCur.current.y = THREE.MathUtils.damp(lookCur.current.y, ly, 10, dt);
      (u.look.value as THREE.Vector2).copy(lookCur.current);
      const b = blinkState.current;
      if (b.start < 0 && t >= b.next) b.start = t;
      let amount = 0;
      if (b.start >= 0) {
        const k = t - b.start; // 75 ms close, 45 ms hold, 120 ms open
        if (k < 0.075) amount = k / 0.075;
        else if (k < 0.12) amount = 1;
        else if (k < 0.24) amount = 1 - (k - 0.12) / 0.12;
        else {
          b.start = -1;
          if (!b.double && Math.random() < 0.18) {
            b.double = true;
            b.next = t + 0.12;
          } else {
            b.double = false;
            b.next = t + 2.4 + Math.random() * 3.6;
          }
        }
      }
      u.blink.value = amount * amount * (3 - 2 * amount);
    }
    if (ringA.current) ringA.current.rotation.z = t * 0.12;
    if (ringB.current) {
      ringB.current.rotation.z = -t * 0.08;
      ringB.current.rotation.x = 1.15 + Math.sin(t * 0.4) * 0.08 + scroll * 0.8;
    }
  });

  const ringY = FIG_H * 0.18;

  return (
    <group ref={root}>
      <FitCamera aspect={aspect} />
      {/* glow + rings behind the figure */}
      <mesh position={[0, ringY, -0.9]} renderOrder={-3}>
        <planeGeometry args={[fw * 2.6, fw * 2.6]} />
        <meshBasicMaterial map={tex.glow} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={ringA} position={[0, ringY, -0.7]} renderOrder={-2}>
        <torusGeometry args={[fw * 0.62, 0.012, 16, 160]} />
        <meshBasicMaterial color={BLUSH} transparent opacity={0.75} toneMapped={false} />
      </mesh>
      {!lite && (
        <mesh ref={ringB} position={[0, ringY, -0.6]} rotation={[1.15, 0, 0]} renderOrder={-2}>
          <torusGeometry args={[fw * 0.78, 0.006, 12, 200]} />
          <meshBasicMaterial color={PINK} transparent opacity={0.55} toneMapped={false} />
        </mesh>
      )}

      {/* rim light, body, head — the torso group breathes from its base */}
      <group ref={torso} position={[0, -FIG_H / 2, 0]}>
        <group position={[0, FIG_H / 2, 0]}>
          <mesh ref={rim} position={[0, 0, -0.04]} scale={1.018} renderOrder={-1} material={rimMat}>
            <planeGeometry args={[fw, FIG_H]} />
          </mesh>
          <mesh position={[0, 0, 0]} renderOrder={1} material={bodyMat}>
            <planeGeometry args={[fw, FIG_H]} />
          </mesh>
          {headLayer && (
            <group ref={headPivot} position={[headLayer.cx, headLayer.bottom, 0.012]}>
              <mesh position={[0, headLayer.h / 2, 0]} renderOrder={2} material={headLayer.mat}>
                <planeGeometry args={[headLayer.w, headLayer.h]} />
              </mesh>
            </group>
          )}
        </group>
      </group>
    </group>
  );
}

/* ---------- background layers ---------- */

function Particles({ count, texture, pointer }: { count: number; texture: THREE.Texture; pointer: PointerRef }) {
  const ref = useRef<THREE.Points>(null);
  const positions = useMemo(() => {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      arr[i * 3] = (Math.random() - 0.5) * 12;
      arr[i * 3 + 1] = (Math.random() - 0.5) * 8;
      arr[i * 3 + 2] = -1 - Math.random() * 5;
    }
    return arr;
  }, [count]);

  useFrame((state, dt) => {
    const p = ref.current;
    if (!p) return;
    p.rotation.y = state.clock.elapsedTime * 0.015 + motionState.heroProgress * 0.6;
    p.position.x = THREE.MathUtils.damp(p.position.x, -pointer.current.x * 0.35, 2, dt);
    p.position.y = THREE.MathUtils.damp(p.position.y, -pointer.current.y * 0.22, 2, dt);
  });

  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial map={texture} size={0.06} sizeAttenuation transparent opacity={0.65} depthWrite={false} color={BLUSH} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/** A group whose position eases opposite to the pointer, scaled by `depth`. */
function ParallaxLayer({ depth, pointer, children }: { depth: number; pointer: PointerRef; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    const g = ref.current;
    if (!g) return;
    g.position.x = THREE.MathUtils.damp(g.position.x, -pointer.current.x * depth, 2.2, dt);
    g.position.y = THREE.MathUtils.damp(g.position.y, -pointer.current.y * depth * 0.6 + motionState.heroProgress * depth * 2, 2.2, dt);
  });
  return <group ref={ref}>{children}</group>;
}

/** Constant spin, sped up by scrolling (scroll-controlled 3D rotation). */
function Spin({ speed = 0.1, children }: { speed?: number; children: React.ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    const s = speed * (1 + motionState.heroProgress * 6);
    ref.current.rotation.x += dt * s * 0.6;
    ref.current.rotation.y += dt * s;
  });
  return <group ref={ref}>{children}</group>;
}

const metal = { color: '#1A1A1A', metalness: 0.95, roughness: 0.2, envMapIntensity: 1.3 } as const;

function Shapes({ lite, pointer }: { lite: boolean; pointer: PointerRef }) {
  return (
    <>
      <ParallaxLayer depth={0.55} pointer={pointer}>
        <Float speed={0.8} rotationIntensity={0.4} floatIntensity={0.6}>
          <Spin speed={0.08}>
            <mesh position={[-2.6, 1.4, -3.4]}>
              <torusGeometry args={[0.8, 0.07, 32, 128]} />
              <meshStandardMaterial {...metal} />
            </mesh>
          </Spin>
        </Float>
        <Float speed={0.6} rotationIntensity={0.3} floatIntensity={0.5}>
          <Spin speed={0.05}>
            <mesh position={[2.7, -1.5, -3.8]}>
              <icosahedronGeometry args={[0.9, 1]} />
              <meshBasicMaterial color={PINK} wireframe transparent opacity={0.22} toneMapped={false} />
            </mesh>
          </Spin>
        </Float>
      </ParallaxLayer>

      <ParallaxLayer depth={0.3} pointer={pointer}>
        <Float speed={1.1} rotationIntensity={0.8} floatIntensity={0.8}>
          <Spin speed={0.18}>
            <mesh position={[2.2, 1.5, -1.6]}>
              <octahedronGeometry args={[0.32, 0]} />
              <meshPhysicalMaterial color={PEACH} metalness={0.1} roughness={0.08} clearcoat={1} transparent opacity={0.6} envMapIntensity={1.6} />
            </mesh>
          </Spin>
        </Float>
        {!lite && (
          <Float speed={0.9} rotationIntensity={0.5} floatIntensity={0.7}>
            <mesh position={[-2.25, -1.3, -1.9]}>
              <sphereGeometry args={[0.22, 48, 48]} />
              <meshStandardMaterial {...metal} roughness={0.12} />
            </mesh>
          </Float>
        )}
      </ParallaxLayer>

      {!lite && (
        <ParallaxLayer depth={-0.18} pointer={pointer}>
          <Float speed={1.4} rotationIntensity={1} floatIntensity={0.6}>
            <Spin speed={0.25}>
              <mesh position={[1.8, -1.6, 0.9]}>
                <dodecahedronGeometry args={[0.15, 0]} />
                <meshStandardMaterial color="#1A1A1A" metalness={0.6} roughness={0.3} emissive={RASPBERRY} emissiveIntensity={0.5} />
              </mesh>
            </Spin>
          </Float>
        </ParallaxLayer>
      )}
    </>
  );
}

/** Pull the camera back on narrow/tall canvases so the figure always fits. */
function FitCamera({ aspect }: { aspect: number }) {
  const { camera, size } = useThree();
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    const fovRad = THREE.MathUtils.degToRad(cam.fov);
    const needH = FIG_H + 0.7;
    const needW = FIG_H * aspect + 1.0;
    const distH = needH / 2 / Math.tan(fovRad / 2);
    const distW = needW / 2 / Math.tan(fovRad / 2) / (size.width / size.height);
    cam.position.set(0, 0, Math.max(distH, distW));
    cam.updateProjectionMatrix();
  }, [camera, size, aspect]);
  return null;
}

function SceneContents(props: HeroSceneProps) {
  const pointer = usePointer();
  const tex = useSceneTextures();
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[3, 4, 5]} intensity={1.2} color={PEACH} />
      <pointLight position={[-2.4, 1.6, -1.2]} intensity={22} distance={9} color={PINK} />
      <pointLight position={[2.6, -1.2, -1]} intensity={16} distance={9} color={BURGUNDY} />

      <Environment resolution={128}>
        <Lightformer form="rect" intensity={2} position={[0, 4, 2]} scale={[8, 2, 1]} color="#FFFFFF" />
        <Lightformer form="rect" intensity={1.6} position={[-5, 0, 0]} rotation-y={Math.PI / 2} scale={[6, 3, 1]} color={PINK} />
        <Lightformer form="rect" intensity={0.8} position={[5, -1, 1]} rotation-y={-Math.PI / 2} scale={[5, 2, 1]} color={PEACH} />
      </Environment>

      <Particles count={props.lite ? 200 : 600} texture={tex.dot} pointer={pointer} />
      <Shapes lite={props.lite} pointer={pointer} />

      <Suspense fallback={null}>
        <Avatar {...props} pointer={pointer} />
      </Suspense>
    </>
  );
}

export default function HeroScene(props: HeroSceneProps) {
  return (
    <Canvas
      className="hero-canvas"
      dpr={props.lite ? [1, 1.5] : [1, 2]}
      frameloop={props.active ? 'always' : 'never'}
      camera={{ position: [0, 0, 6.4], fov: 35, near: 0.1, far: 50 }}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      aria-hidden="true"
      tabIndex={-1}
    >
      <SceneContents {...props} />
    </Canvas>
  );
}

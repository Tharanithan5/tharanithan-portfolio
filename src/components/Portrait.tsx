import { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';

interface Crop {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Layered 2.5D portrait: glow, ring, the cut-out photo and a rim light, each at a
 *  different depth. Used while the 3D scene loads, and as the no-WebGL /
 *  reduced-motion view. The photo itself is never warped or recoloured. */
export function StaticPortrait({ src, alt, crop, interactive = false }: { src: string; alt: string; crop: Crop; interactive?: boolean }) {
  const [ratio, setRatio] = useState(0.75); // image width / height until it loads
  const [failed, setFailed] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const frameAspect = (crop.width * ratio) / crop.height;

  useEffect(() => {
    const el = root.current;
    if (!el || !interactive) return;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    const move = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth) * 2 - 1;
      ty = (e.clientY / window.innerHeight) * 2 - 1;
    };
    const leave = () => {
      tx = 0;
      ty = 0;
    };
    const loop = () => {
      cx += (tx - cx) * 0.06;
      cy += (ty - cy) * 0.06;
      el.style.setProperty('--px', cx.toFixed(4));
      el.style.setProperty('--py', cy.toFixed(4));
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [interactive]);

  if (!src || failed) {
    return (
      <div className="avatar2d" style={{ aspectRatio: '0.82' }}>
        <PortraitPlaceholder file="public/images/portrait.webp" />
      </div>
    );
  }

  const imgStyle = {
    width: `${100 / crop.width}%`,
    left: `${(-crop.x / crop.width) * 100}%`,
    top: `${(-crop.y / crop.height) * 100}%`,
  };

  return (
    <div className={`avatar2d ${interactive ? 'is-interactive' : ''}`} ref={root} style={{ aspectRatio: String(frameAspect) }}>
      <div className="avatar2d__glow" aria-hidden="true" />
      <div className="avatar2d__ring" aria-hidden="true" />
      <div className="avatar2d__figure">
        <img
          className="avatar2d__img"
          src={src}
          alt={alt}
          fetchPriority="high"
          decoding="async"
          onLoad={(e) => {
            const im = e.currentTarget;
            if (im.naturalWidth && im.naturalHeight) setRatio(im.naturalWidth / im.naturalHeight);
          }}
          onError={() => setFailed(true)}
          style={imgStyle}
        />
      </div>
    </div>
  );
}

export function PortraitPlaceholder({ file }: { file: string }) {
  return (
    <div className="portrait-placeholder" role="img" aria-label="Portrait placeholder — no photo supplied yet">
      <ImagePlus aria-hidden="true" size={28} strokeWidth={1.5} />
      <span className="portrait-placeholder__label">Portrait placeholder</span>
      <span className="portrait-placeholder__hint">
        Add your photo at <code>{file}</code>
      </span>
    </div>
  );
}

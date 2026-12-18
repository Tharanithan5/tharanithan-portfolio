import {
  siAndroid, siAngular, siArduino, siBlender, siBootstrap, siC, siCisco, siCplusplus, siCss, siDart, siDiagramsdotnet,
  siDjango, siDocker, siDotnet, siElectron, siExpress, siFastapi, siFigma, siFirebase, siFlask, siFlutter, siGit,
  siGithub, siGo, siGsap, siHtml5, siJavascript, siJquery, siKotlin, siLaravel, siLinux, siMongodb, siMysql,
  siNextdotjs, siNodedotjs, siNumpy, siOpenjdk, siPandas, siPhp, siPostgresql, siPython, siReact, siRust, siSass,
  siSqlite, siSupabase, siSwift, siTailwindcss, siThreedotjs, siTypescript, siUnity, siVite, siVuedotjs,
  siWordpress, siClaude, siTensorflow, siPytorch, siOpencv, siWebgl, siGodotengine, siUnrealengine, siVercel,
  siNetlify, siFramer, siRedux, siGraphql, siPrisma, siXampp, siApache,
  type SimpleIcon,
} from 'simple-icons';

/* A curated set keeps the bundle small. Names are matched loosely
   ("Node.js", "nodejs", "Node JS" → Node.js). Anything unknown gets a
   clean monogram tile instead of a wrong logo. */
const ICONS: Record<string, SimpleIcon> = {
  android: siAndroid, angular: siAngular, arduino: siArduino, blender: siBlender, bootstrap: siBootstrap,
  c: siC, cisco: siCisco, ciscopackettracer: siCisco, cisconetworking: siCisco, 'c++': siCplusplus, cpp: siCplusplus,
  css: siCss, css3: siCss, dart: siDart, drawio: siDiagramsdotnet, diagramsnet: siDiagramsdotnet, django: siDjango,
  docker: siDocker, dotnet: siDotnet, '.net': siDotnet, aspnet: siDotnet, 'asp.net': siDotnet, electron: siElectron, express: siExpress,
  expressjs: siExpress, fastapi: siFastapi, figma: siFigma, firebase: siFirebase, flask: siFlask, flutter: siFlutter,
  git: siGit, github: siGithub, go: siGo, golang: siGo, gsap: siGsap, html: siHtml5, html5: siHtml5,
  javascript: siJavascript, js: siJavascript, jquery: siJquery, kotlin: siKotlin, laravel: siLaravel, linux: siLinux,
  mongodb: siMongodb, mysql: siMysql, nextjs: siNextdotjs, next: siNextdotjs, nodejs: siNodedotjs, node: siNodedotjs,
  numpy: siNumpy, java: siOpenjdk, pandas: siPandas, php: siPhp, postgresql: siPostgresql, postgres: siPostgresql,
  python: siPython, react: siReact, reactjs: siReact, rust: siRust, sass: siSass, scss: siSass, sqlite: siSqlite,
  supabase: siSupabase, swift: siSwift, tailwind: siTailwindcss, tailwindcss: siTailwindcss, threejs: siThreedotjs,
  three: siThreedotjs, typescript: siTypescript, ts: siTypescript, unity: siUnity, vite: siVite, vue: siVuedotjs,
  vuejs: siVuedotjs, wordpress: siWordpress, claude: siClaude, claudecode: siClaude, tensorflow: siTensorflow,
  pytorch: siPytorch, opencv: siOpencv, webgl: siWebgl, godot: siGodotengine, unrealengine: siUnrealengine,
  vercel: siVercel, netlify: siNetlify, framermotion: siFramer, framer: siFramer, redux: siRedux, graphql: siGraphql,
  prisma: siPrisma, xampp: siXampp, xamppserver: siXampp, apache: siApache,
};

const norm = (s: string) => s.toLowerCase().replace(/[\s_-]+/g, '').replace(/\.(?!net)/g, '');

export function findTechIcon(name: string): SimpleIcon | undefined {
  return ICONS[norm(name)] ?? ICONS[name.toLowerCase().trim()];
}

function monogram(name: string) {
  const clean = name.replace(/[^\p{L}\p{N}#+ ]/gu, ' ').trim();
  if (/^c#$/i.test(clean)) return 'C#';
  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length > 1) return (words[0][0] + words[1][0]).toUpperCase();
  return clean.slice(0, 2).toUpperCase() || '•';
}

/** Monochrome brand glyph (or monogram) that inherits `currentColor`. */
export function TechIcon({ name, size = 16 }: { name: string; size?: number }) {
  const icon = findTechIcon(name);
  if (!icon) {
    return (
      <span className="tech-mono" style={{ width: size, height: size, fontSize: size * 0.48 }} aria-hidden="true">
        {monogram(name)}
      </span>
    );
  }
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false">
      <path d={icon.path} />
    </svg>
  );
}

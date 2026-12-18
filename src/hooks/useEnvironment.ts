import { useEffect, useState } from 'react';

function query(q: string) {
  return typeof window !== 'undefined' && window.matchMedia ? window.matchMedia(q).matches : false;
}

/** Live media-query hook. */
export function useMediaQuery(q: string) {
  const [matches, setMatches] = useState(() => query(q));
  useEffect(() => {
    const mql = window.matchMedia(q);
    const on = () => setMatches(mql.matches);
    on();
    mql.addEventListener('change', on);
    return () => mql.removeEventListener('change', on);
  }, [q]);
  return matches;
}

export const usePrefersReducedMotion = () => useMediaQuery('(prefers-reduced-motion: reduce)');

/** True when the browser can create a WebGL context. Checked once. */
let webglCache: boolean | null = null;
export function hasWebGL(): boolean {
  if (webglCache !== null) return webglCache;
  try {
    const c = document.createElement('canvas');
    const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
    webglCache = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    webglCache = false;
  }
  return webglCache;
}

/** Visitors on data-saver connections get the static portrait. */
export function prefersSaveData(): boolean {
  const n = navigator as Navigator & { connection?: { saveData?: boolean } };
  return !!n.connection?.saveData;
}

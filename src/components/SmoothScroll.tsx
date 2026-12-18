import { useEffect, useRef } from 'react';
import Lenis from 'lenis';
import { gsap, motionState, reducedMotion, ScrollTrigger, scrollToTarget } from '../lib/motion';

/** Lenis smooth scrolling synced with GSAP ScrollTrigger, smooth in-page anchors,
 *  and the scroll progress bar. Native scrolling is kept for reduced motion and touch. */
export function SmoothScroll() {
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let lenis: Lenis | null = null;
    let tick: ((time: number) => void) | null = null;

    if (!reducedMotion()) {
      lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 0.95, smoothWheel: true });
      motionState.lenis = lenis;
      lenis.on('scroll', ScrollTrigger.update);
      tick = (time: number) => lenis!.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }

    // Progress bar: transform-only, updated by ScrollTrigger.
    const st = ScrollTrigger.create({
      start: 0,
      end: 'max',
      onUpdate: (self) => {
        if (barRef.current) barRef.current.style.transform = `scaleX(${self.progress.toFixed(4)})`;
      },
    });

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute('href')!;
      if (id === '#') return;
      const target = id === '#top' ? 0 : document.querySelector<HTMLElement>(id);
      if (target === null) return;
      e.preventDefault();
      scrollToTarget(target);
      history.replaceState(null, '', id);
      if (target !== 0) window.setTimeout(() => (target as HTMLElement).focus?.({ preventScroll: true }), 900);
    };
    document.addEventListener('click', onClick);

    // Fonts/images change layout after first paint.
    const refresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', refresh);
    document.fonts?.ready.then(refresh).catch(() => {});

    return () => {
      document.removeEventListener('click', onClick);
      window.removeEventListener('load', refresh);
      st.kill();
      if (tick) gsap.ticker.remove(tick);
      lenis?.destroy();
      motionState.lenis = null;
    };
  }, []);

  return (
    <div className="scroll-progress" aria-hidden="true">
      <div ref={barRef} className="scroll-progress__bar" />
    </div>
  );
}

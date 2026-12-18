import { useEffect, useRef } from 'react';
import { gsap, reducedMotion } from '../lib/motion';

/** Fixed, decorative backdrop: drifting gradient glow, a faint grid,
 *  and a few geometric outlines that drift with the scroll. */
export function Background() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = root.current;
    if (!el || reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.utils.toArray<HTMLElement>('[data-depth]').forEach((shape) => {
        const depth = Number(shape.dataset.depth);
        gsap.to(shape, {
          yPercent: -120 * depth,
          rotate: 90 * depth,
          ease: 'none',
          scrollTrigger: { start: 0, end: 'max', scrub: 1.2 },
        });
      });
      gsap.to('.bg__grid', { backgroundPositionY: '+=240px', ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div className="bg" ref={root} aria-hidden="true">
      <div className="bg__glow bg__glow--a" />
      <div className="bg__glow bg__glow--b" />
      <div className="bg__glow bg__glow--c" />
      <div className="bg__grid" />
      <svg className="bg__shape bg__shape--1" data-depth="0.6" viewBox="0 0 100 100">
        <polygon points="50,6 94,82 6,82" />
      </svg>
      <svg className="bg__shape bg__shape--2" data-depth="1" viewBox="0 0 100 100">
        <rect x="14" y="14" width="72" height="72" rx="4" />
      </svg>
      <svg className="bg__shape bg__shape--3" data-depth="0.35" viewBox="0 0 100 100">
        <circle cx="50" cy="50" r="40" />
        <circle cx="50" cy="50" r="26" />
      </svg>
      <svg className="bg__shape bg__shape--4" data-depth="0.8" viewBox="0 0 100 100">
        <path d="M10 50 H90 M50 10 V90" />
      </svg>
      <div className="bg__noise" />
    </div>
  );
}

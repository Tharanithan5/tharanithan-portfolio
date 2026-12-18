import { useEffect, useRef, useState } from 'react';
import { gsap, isTouch, reducedMotion } from '../lib/motion';

const INTERACTIVE = 'a, button, [role="button"], input, textarea, select, label, [data-cursor]';

/** Dot + trailing ring, hover states, "View Project" label, magnetic elements
 *  ([data-magnetic]) and a soft spotlight. Off on touch screens and for reduced motion. */
export function Cursor() {
  const [enabled] = useState(() => !isTouch() && !reducedMotion());
  const dot = useRef<HTMLDivElement>(null);
  const ring = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const spot = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!enabled) return;
    const root = document.documentElement;
    root.classList.add('has-cursor');

    const dx = gsap.quickTo(dot.current, 'x', { duration: 0.12, ease: 'power3.out' });
    const dy = gsap.quickTo(dot.current, 'y', { duration: 0.12, ease: 'power3.out' });
    const rx = gsap.quickTo(ring.current, 'x', { duration: 0.5, ease: 'power3.out' });
    const ry = gsap.quickTo(ring.current, 'y', { duration: 0.5, ease: 'power3.out' });
    const sx = gsap.quickTo(spot.current, 'x', { duration: 1.1, ease: 'power2.out' });
    const sy = gsap.quickTo(spot.current, 'y', { duration: 1.1, ease: 'power2.out' });

    let magnet: HTMLElement | null = null;
    let shown = false;

    const setMode = (target: Element | null) => {
      const el = target?.closest<HTMLElement>(INTERACTIVE) ?? null;
      const mode = el?.dataset.cursor ?? (el ? 'hover' : '');
      ring.current!.dataset.mode = mode;
      if (label.current) label.current.textContent = mode === 'view' ? (el?.dataset.cursorLabel ?? 'View Project') : '';
    };

    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch') return;
      if (!shown) {
        shown = true;
        gsap.set([dot.current, ring.current, spot.current], { x: e.clientX, y: e.clientY });
        gsap.to([dot.current, ring.current], { opacity: 1, duration: 0.3 });
      }
      dx(e.clientX);
      dy(e.clientY);
      rx(e.clientX);
      ry(e.clientY);
      sx(e.clientX);
      sy(e.clientY);

      const m = (e.target as Element).closest<HTMLElement>('[data-magnetic]');
      if (m !== magnet) {
        if (magnet) gsap.to(magnet, { x: 0, y: 0, duration: 0.7, ease: 'elastic.out(1, 0.4)', overwrite: true });
        magnet = m;
      }
      if (magnet) {
        const r = magnet.getBoundingClientRect();
        const strength = Number(magnet.dataset.magnetic) || 0.35;
        gsap.to(magnet, {
          x: (e.clientX - (r.left + r.width / 2)) * strength,
          y: (e.clientY - (r.top + r.height / 2)) * strength,
          duration: 0.4,
          ease: 'power3.out',
          overwrite: true,
        });
      }
    };
    const over = (e: PointerEvent) => setMode(e.target as Element);
    const down = () => ring.current?.classList.add('is-down');
    const up = () => ring.current?.classList.remove('is-down');
    const leave = () => {
      shown = false;
      gsap.to([dot.current, ring.current], { opacity: 0, duration: 0.3 });
      if (magnet) gsap.to(magnet, { x: 0, y: 0, duration: 0.6 });
      magnet = null;
    };

    window.addEventListener('pointermove', move, { passive: true });
    document.addEventListener('pointerover', over, { passive: true });
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      root.classList.remove('has-cursor');
      window.removeEventListener('pointermove', move);
      document.removeEventListener('pointerover', over);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, [enabled]);

  if (!enabled) return null;
  return (
    <>
      <div className="cursor-spot" ref={spot} aria-hidden="true" />
      <div className="cursor-ring" ref={ring} aria-hidden="true">
        <span ref={label} className="cursor-ring__label" />
      </div>
      <div className="cursor-dot" ref={dot} aria-hidden="true" />
    </>
  );
}

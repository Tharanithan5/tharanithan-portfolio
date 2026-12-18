import { Fragment, useEffect, useRef, type ElementType, type ReactNode } from 'react';
import { gsap, reducedMotion, ScrollTrigger } from '../lib/motion';

/* Small, reusable motion primitives built on GSAP + ScrollTrigger.
   Every one renders its final state first, so content is never hidden
   if JavaScript or animation is unavailable. */

/** Splits text into masked words that rise into place when scrolled into view. */
export function SplitText({
  text,
  as: Tag = 'span',
  className,
  id,
  delay = 0,
  immediate = false,
  stagger = 0.045,
}: {
  text: string;
  as?: ElementType;
  className?: string;
  id?: string;
  delay?: number;
  /** Play on mount instead of on scroll (used in the hero). */
  immediate?: boolean;
  stagger?: number;
}) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const words = el.querySelectorAll('.split__word');
    const ctx = gsap.context(() => {
      gsap.fromTo(
        words,
        { yPercent: 115, rotate: 4 },
        {
          yPercent: 0,
          rotate: 0,
          duration: 1.1,
          ease: 'expo.out',
          stagger,
          delay,
          scrollTrigger: immediate ? undefined : { trigger: el, start: 'top 88%', once: true },
        },
      );
    }, el);
    return () => ctx.revert();
  }, [text, delay, immediate, stagger]);

  return (
    <Tag ref={ref} className={`split ${className ?? ''}`} id={id} aria-label={text}>
      {text.split(' ').map((w, i, arr) => (
        <Fragment key={`${w}-${i}`}>
          <span className="split__mask" aria-hidden="true">
            <span className="split__word">{w}</span>
          </span>
          {i < arr.length - 1 ? ' ' : null}
        </Fragment>
      ))}
    </Tag>
  );
}

/** Fade + lift children marked [data-stagger] as the container enters the viewport. */
export function Stagger({
  children,
  className,
  as: Tag = 'div',
  y = 36,
  watch,
}: {
  children: ReactNode;
  className?: string;
  as?: ElementType;
  y?: number;
  /** Re-run when this value changes (e.g. after data loads). */
  watch?: unknown;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const ctx = gsap.context(() => {
      const items = el.querySelectorAll('[data-stagger]');
      if (!items.length) return;
      gsap.fromTo(
        items,
        { y, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          duration: 1,
          ease: 'expo.out',
          stagger: 0.08,
          scrollTrigger: { trigger: el, start: 'top 85%', once: true },
          clearProps: 'transform,opacity',
        },
      );
    }, el);
    return () => ctx.revert();
  }, [watch, y]);
  return (
    <Tag ref={ref} className={className}>
      {children}
    </Tag>
  );
}

/** Moves an element vertically at a different speed from the scroll (scrubbed). */
export function useParallax<T extends HTMLElement>(amount = 80) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const tween = gsap.fromTo(
      el,
      { y: -amount / 2 },
      { y: amount / 2, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true } },
    );
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, [amount]);
  return ref;
}

/** Counts up from 0 to `value` once visible. */
export function Counter({ value, suffix = '', duration = 1.8 }: { value: number; suffix?: string; duration?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reducedMotion()) {
      el.textContent = `${value}${suffix}`;
      return;
    }
    const obj = { v: 0 };
    el.textContent = `0${suffix}`;
    const tween = gsap.to(obj, {
      v: value,
      duration,
      ease: 'power3.out',
      onUpdate: () => {
        el.textContent = `${Math.round(obj.v)}${suffix}`;
      },
      scrollTrigger: { trigger: el, start: 'top 92%', once: true },
    });
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
      el.textContent = `${value}${suffix}`;
    };
  }, [value, suffix, duration]);
  return (
    <span ref={ref} className="counter">
      {value}
      {suffix}
    </span>
  );
}

/** A thin glowing line that draws across between sections. */
export function SectionRule() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const tween = gsap.fromTo(
      el,
      { scaleX: 0 },
      { scaleX: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 95%', end: 'top 45%', scrub: 0.6 } },
    );
    return () => {
      tween.scrollTrigger?.kill();
      tween.kill();
    };
  }, []);
  return <div className="section-rule" ref={ref} aria-hidden="true" />;
}

export function refreshScroll() {
  requestAnimationFrame(() => ScrollTrigger.refresh());
}

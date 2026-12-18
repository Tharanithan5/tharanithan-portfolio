import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

export { gsap, ScrollTrigger };

export const EASE = 'expo.out';

/** True when the visitor asked for less motion. */
export const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** True on touch-first devices (no hover, coarse pointer). */
export const isTouch = () => typeof window !== 'undefined' && window.matchMedia('(hover: none), (pointer: coarse)').matches;

/* Shared, mutable values read inside render loops (no React re-renders). */
export const motionState = {
  /** 0 at the top of the page → 1 once the hero has scrolled away. */
  heroProgress: 0,
  lenis: null as Lenis | null,
};

/** Scroll to an element or y position, smoothly when Lenis is running. */
export function scrollToTarget(target: string | HTMLElement | number) {
  const navH = 76;
  if (motionState.lenis) {
    motionState.lenis.scrollTo(target, { offset: typeof target === 'number' ? 0 : -navH, duration: 1.4 });
    return;
  }
  if (typeof target === 'number') return window.scrollTo({ top: target, behavior: reducedMotion() ? 'auto' : 'smooth' });
  const el = typeof target === 'string' ? document.querySelector<HTMLElement>(target) : target;
  el?.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
}

export function lockScroll(locked: boolean) {
  if (motionState.lenis) {
    if (locked) motionState.lenis.stop();
    else motionState.lenis.start();
  }
  document.documentElement.classList.toggle('is-locked', locked);
}

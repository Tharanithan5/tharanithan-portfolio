import { useEffect, useRef, useState } from 'react';
import { portfolio } from '../content/portfolio';
import { gsap, reducedMotion } from '../lib/motion';

/** Intro: the initials draw themselves, a counter runs, then the curtain lifts. */
export function Loader({ onDone }: { onDone: () => void }) {
  const root = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    const el = root.current;
    if (!el) return;
    document.documentElement.classList.add('is-loading');
    const finish = () => {
      document.documentElement.classList.remove('is-loading');
      setGone(true);
      onDone();
    };

    if (reducedMotion()) {
      const t = window.setTimeout(() => {
        gsap.to(el, { opacity: 0, duration: 0.3, onComplete: finish });
      }, 250);
      return () => window.clearTimeout(t);
    }

    const counter = { v: 0 };
    const num = el.querySelector<HTMLElement>('.loader__count');
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo('.loader__stroke', { strokeDashoffset: 600 }, { strokeDashoffset: 0, duration: 1.3, ease: 'power2.inOut', stagger: 0.12 })
        .to('.loader__fill', { opacity: 1, duration: 0.5 }, '-=0.35')
        .to(counter, {
          v: 100,
          duration: 1.5,
          ease: 'power2.inOut',
          onUpdate: () => {
            if (num) num.textContent = String(Math.round(counter.v)).padStart(3, '0');
          },
        }, 0)
        .to('.loader__mark', { y: -24, opacity: 0, duration: 0.55, ease: 'power3.in' }, '+=0.05')
        .to('.loader__meta', { opacity: 0, duration: 0.3 }, '<')
        .to('.loader__panel', { yPercent: -100, duration: 0.9, ease: 'expo.inOut', stagger: 0.06 }, '-=0.15')
        .add(finish, '-=0.45');
    }, el);
    // Never block the page for long, even if something stalls.
    const safety = window.setTimeout(finish, 6000);
    return () => {
      window.clearTimeout(safety);
      ctx.revert();
      document.documentElement.classList.remove('is-loading');
    };
  }, [onDone]);

  if (gone) return null;

  return (
    <div className="loader" ref={root} role="status" aria-live="polite" aria-label="Loading portfolio">
      <div className="loader__panel" />
      <div className="loader__panel loader__panel--2" />
      <div className="loader__mark" aria-hidden="true">
        <svg viewBox="0 0 220 120" className="loader__svg">
          <defs>
            <linearGradient id="loader-grad" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#FFB3C6" />
              <stop offset="0.55" stopColor="#DB547C" />
              <stop offset="1" stopColor="#800021" />
            </linearGradient>
          </defs>
          <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" className="loader__stroke">
            {portfolio.initials}
          </text>
          <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" className="loader__fill" fill="url(#loader-grad)">
            {portfolio.initials}
          </text>
        </svg>
      </div>
      <div className="loader__meta" aria-hidden="true">
        <span>{portfolio.fullName}</span>
        <span className="loader__count">000</span>
      </div>
    </div>
  );
}

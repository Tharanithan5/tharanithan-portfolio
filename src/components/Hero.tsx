import { Component, Suspense, lazy, useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowRight, Download, Github, Linkedin, Mail, MapPin } from 'lucide-react';
import { portfolio } from '../content/portfolio';
import { StaticPortrait } from './Portrait';
import { hasWebGL, prefersSaveData, useMediaQuery, usePrefersReducedMotion } from '../hooks/useEnvironment';
import { gsap, motionState, reducedMotion } from '../lib/motion';

// Three.js + R3F load in their own chunk, after the text has rendered.
const HeroScene = lazy(() => import('../three/HeroScene'));

class SceneBoundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch() {
    this.props.onError();
  }
  render() {
    return this.state.failed ? null : this.props.children;
  }
}

export function Socials({ className = '' }: { className?: string }) {
  const { contact } = portfolio;
  const items = [
    contact.linkedin && { href: contact.linkedin, label: 'LinkedIn', icon: Linkedin, external: true },
    contact.github && { href: contact.github, label: 'GitHub', icon: Github, external: true },
    contact.email && { href: `mailto:${contact.email}`, label: 'Email', icon: Mail, external: false },
  ].filter(Boolean) as { href: string; label: string; icon: typeof Mail; external: boolean }[];
  return (
    <ul className={`socials ${className}`}>
      {items.map(({ href, label, icon: Icon, external }) => (
        <li key={label}>
          <a
            href={href}
            className="social"
            data-magnetic="0.45"
            aria-label={external ? `${label} (opens in a new tab)` : label}
            {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
          >
            <Icon size={18} aria-hidden="true" />
          </a>
        </li>
      ))}
    </ul>
  );
}

function RotatingRoles({ roles, play }: { roles: string[]; play: boolean }) {
  const [i, setI] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (!play || roles.length < 2 || reducedMotion()) return;
    const id = window.setInterval(() => {
      const el = ref.current;
      if (!el) return;
      gsap.to(el, {
        yPercent: -100,
        opacity: 0,
        duration: 0.45,
        ease: 'power3.in',
        onComplete: () => {
          setI((n) => (n + 1) % roles.length);
          gsap.fromTo(el, { yPercent: 100, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.7, ease: 'expo.out' });
        },
      });
    }, 2800);
    return () => window.clearInterval(id);
  }, [play, roles.length]);
  return (
    <span className="roles" aria-live="off">
      <span className="roles__mask">
        <span ref={ref} className="roles__item">
          {roles[i]}
        </span>
      </span>
      <span className="sr-only">{roles.join(', ')}</span>
    </span>
  );
}

export function Hero({ introReady }: { introReady: boolean }) {
  const { portrait } = portfolio;
  const reduced = usePrefersReducedMotion();
  const lite = useMediaQuery('(max-width: 900px), (pointer: coarse)');
  const sectionRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [want3D, setWant3D] = useState(false);
  const [ready, setReady] = useState(false);
  const [inView, setInView] = useState(true);
  const [failed, setFailed] = useState(false);

  // Decide on 3D after first paint so the text and static portrait show immediately.
  useEffect(() => {
    if (reduced || !portrait.src || prefersSaveData() || !hasWebGL()) {
      setWant3D(false);
      return;
    }
    const idle = (window as Window & { requestIdleCallback?: (cb: () => void) => number }).requestIdleCallback;
    const id = idle ? idle(() => setWant3D(true)) : window.setTimeout(() => setWant3D(true), 200);
    return () => {
      if (!idle) window.clearTimeout(id);
    };
  }, [reduced, portrait.src]);

  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0 });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Intro timeline (after the loader) + scroll-out parallax.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !introReady) return;
    if (reducedMotion()) {
      el.classList.remove('hero--pre');
      return;
    }
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ defaults: { ease: 'expo.out' } });
      tl.fromTo('.hero__eyebrow', { y: 20, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9 })
        .fromTo('.hero__title .split__word', { y: 0, yPercent: 115, rotate: 5 }, { y: 0, yPercent: 0, rotate: 0, duration: 1.3, stagger: 0.1 }, '<0.05')
        .fromTo('.hero__role', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1 }, '-=0.9')
        .fromTo('.hero__actions > *', { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 0.9, stagger: 0.08 }, '-=0.8')
        .fromTo('.hero__foot > *', { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.8, stagger: 0.06 }, '-=0.7')
        .fromTo('.hero__stage', { opacity: 0, scale: 0.94 }, { opacity: 1, scale: 1, duration: 1.6 }, 0.1)
        .fromTo('.hero__scroll', { opacity: 0 }, { opacity: 1, duration: 0.8 }, '-=0.6');
      const intro = el.querySelector('.hero__intro');
      if (intro) tl.fromTo(intro, { y: 24, opacity: 0 }, { y: 0, opacity: 1, duration: 1 }, 1.0);
      el.classList.remove('hero--pre');

      gsap.to('.hero__text', {
        yPercent: -18,
        opacity: 0.2,
        ease: 'none',
        scrollTrigger: { trigger: el, start: 'top top', end: 'bottom top', scrub: true },
      });
      gsap.to('.hero__stage', {
        yPercent: 12,
        scale: 0.92,
        ease: 'none',
        scrollTrigger: {
          trigger: el,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
          onUpdate: (self) => {
            motionState.heroProgress = self.progress;
          },
        },
      });
    }, el);
    return () => ctx.revert();
  }, [introReady]);

  const onReady = useCallback(() => setReady(true), []);
  const show3D = want3D && !failed;

  return (
    <section id="top" className="hero hero--pre" ref={sectionRef} aria-labelledby="hero-title">
      <div className="container hero__grid">
        <div className="hero__text">
          <p className="eyebrow hero__eyebrow">
            <span className="hero__dot" aria-hidden="true" /> Hi, I’m
          </p>
          <h1 id="hero-title" className="hero__title split" aria-label={portfolio.fullName}>
            {portfolio.fullName.split(' ').map((word, i) => (
              <span key={word} className={`split__mask hero__title-line ${i === 1 ? 'hero__title-line--accent' : ''}`} aria-hidden="true">
                <span className="split__word">{word}</span>
              </span>
            ))}
          </h1>
          <p className="hero__role">
            <RotatingRoles roles={portfolio.roles} play={introReady} />
          </p>
          {portfolio.intro && <p className="hero__intro">{portfolio.intro}</p>}
          <div className="hero__actions">
            <a className="btn btn--primary" href="#contact" data-magnetic="0.3">
              Contact Me <ArrowRight aria-hidden="true" size={18} />
            </a>
            {portfolio.contact.resume && (
              <a className="btn btn--ghost" href={portfolio.contact.resume} download data-magnetic="0.3">
                <Download aria-hidden="true" size={18} /> Download CV
              </a>
            )}
            <a className="text-link hero__work-link" href="#work">
              Explore my work
            </a>
          </div>
          <div className="hero__foot">
            <Socials />
            <p className="hero__meta">
              <MapPin aria-hidden="true" size={15} /> {portfolio.location}
            </p>
          </div>
        </div>

        <div className="hero__stage" ref={stageRef}>
          <div className={`stage__fallback ${show3D && ready ? 'is-hidden' : ''}`}>
            <StaticPortrait src={portrait.src} alt={portrait.alt} crop={portrait.crop} interactive={!reduced && !lite} />
          </div>

          {show3D && (
            <div className={`stage__canvas ${ready ? 'is-ready' : ''}`}>
              <SceneBoundary onError={() => setFailed(true)}>
                <Suspense fallback={null}>
                  <HeroScene src={portrait.src} crop={portrait.crop} head={portrait.head} eyes={portrait.eyes} lite={lite} active={inView} onReady={onReady} />
                </Suspense>
              </SceneBoundary>
              {/* The 3D view is decorative; the accessible portrait is the <img> in the fallback. */}
            </div>
          )}
        </div>
      </div>

      <a href="#about" className="hero__scroll" aria-label="Scroll to About">
        <span className="hero__scroll-track" aria-hidden="true">
          <span className="hero__scroll-thumb" />
        </span>
        <span className="hero__scroll-label" aria-hidden="true">
          Scroll <ArrowDown size={14} />
        </span>
      </a>
    </section>
  );
}

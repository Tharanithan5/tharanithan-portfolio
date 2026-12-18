import { useEffect, useRef, useState } from 'react';
import {
  ArrowUp,
  Briefcase,
  Code2,
  Database,
  GitBranch,
  GraduationCap,
  Network,
  Palette,
  Sparkles,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react';
import { portfolio, type SkillIcon, type TimelineEntry } from '../content/portfolio';
import { PortraitPlaceholder } from './Portrait';
import { Counter, SplitText, Stagger, useParallax } from './Motion';
import { TechIcon } from '../lib/techIcons';
import { gsap, reducedMotion } from '../lib/motion';

const isPlaceholder = (s: string) => /^\[.*\]$/.test(s.trim());

export function SectionHeading({ eyebrow, title, id, lead, index }: { eyebrow: string; title: string; id: string; lead?: string; index: string }) {
  return (
    <div className="section-heading">
      <p className="eyebrow">
        <span className="eyebrow__num">{index}</span>
        <span className="eyebrow__line" aria-hidden="true" />
        {eyebrow}
      </p>
      <SplitText as="h2" id={id} text={title} />
      {lead && (
        <Stagger>
          <p className="lead" data-stagger>
            {lead}
          </p>
        </Stagger>
      )}
    </div>
  );
}

/** Pointer-driven 3D tilt for any card (CSS variables; no React renders). */
export function useTilt<T extends HTMLElement>(max = 8) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || window.matchMedia('(hover: none)').matches) return;
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.6, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.6, ease: 'power3.out' });
    gsap.set(el, { transformPerspective: 900 });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      ry((x - 0.5) * max * 2);
      rx(-(y - 0.5) * max * 2);
      el.style.setProperty('--mx', `${(x * 100).toFixed(1)}%`);
      el.style.setProperty('--my', `${(y * 100).toFixed(1)}%`);
    };
    const leave = () => {
      rx(0);
      ry(0);
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [max]);
  return ref;
}

/* ================================ ABOUT ================================ */

export function About({ projectCount }: { projectCount: number }) {
  const { about, aboutPortrait } = portfolio;
  const [imgFailed, setImgFailed] = useState(false);
  const interests = about.interests;
  const interestsArePlaceholders = interests.length > 0 && interests.every(isPlaceholder);
  const card = useTilt<HTMLDivElement>(6);
  const imgWrap = useRef<HTMLDivElement>(null);
  const parallax = useParallax<HTMLDivElement>(70);
  const skillCount = portfolio.skills.reduce((n, g) => n + g.items.length, 0);

  // Scroll-based image scaling.
  useEffect(() => {
    const el = imgWrap.current;
    if (!el || reducedMotion()) return;
    const tw = gsap.fromTo(el, { scale: 1.18 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'center center', scrub: true } });
    return () => {
      tw.scrollTrigger?.kill();
      tw.kill();
    };
  }, []);

  return (
    <section id="about" className="section" aria-labelledby="about-title">
      <div className="container about">
        <div className="about__portrait" ref={parallax}>
          <div className="portrait-card" ref={card}>
            <div className="portrait-card__inner" ref={imgWrap}>
              {aboutPortrait.src && !imgFailed ? (
                <img
                  src={aboutPortrait.src}
                  alt={aboutPortrait.alt}
                  loading="lazy"
                  decoding="async"
                  onError={() => setImgFailed(true)}
                  style={{ width: aboutPortrait.framing.width, left: aboutPortrait.framing.left, top: aboutPortrait.framing.top }}
                />
              ) : (
                <PortraitPlaceholder file="public/images/portrait-about.webp" />
              )}
            </div>
            <div className="portrait-card__glare" aria-hidden="true" />
            <span className="portrait-card__tag" aria-hidden="true">
              {portfolio.location.split(',').pop()?.trim()}
            </span>
          </div>
        </div>

        <div className="about__text">
          <SectionHeading index="01" eyebrow="About" id="about-title" title="Building strong foundations in software." />
          <Stagger className="prose">
            {about.bio.map((p) => (
              <p key={p.slice(0, 24)} data-stagger>
                {p}
              </p>
            ))}
          </Stagger>

          <Stagger className="stats">
            <div className="stat" data-stagger>
              <span className="stat__value">
                <Counter value={projectCount} />
              </span>
              <span className="stat__label">Projects</span>
            </div>
            <div className="stat" data-stagger>
              <span className="stat__value">
                <Counter value={skillCount} suffix="+" />
              </span>
              <span className="stat__label">Skills &amp; tools</span>
            </div>
            <div className="stat" data-stagger>
              <span className="stat__value">
                <Counter value={about.languages.length} />
              </span>
              <span className="stat__label">Languages spoken</span>
            </div>
          </Stagger>

          <Stagger className="about__more">
            <div className="focus-card" data-stagger>
              <p className="label">Career focus</p>
              <p>{about.careerFocus}</p>
            </div>

            <div className="about__facts" data-stagger>
              {interests.length > 0 && (
                <div>
                  <p className="label">
                    Interests {interestsArePlaceholders && <span className="tag tag--placeholder">Placeholder</span>}
                  </p>
                  <ul className="chips">
                    {interests.map((i) => (
                      <li key={i} className={`chip ${isPlaceholder(i) ? 'chip--placeholder' : ''}`}>
                        {i}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <p className="label">Languages</p>
                <ul className="lang-list">
                  {about.languages.map((l) => (
                    <li key={l.name}>
                      <span>{l.name}</span>
                      <span className="muted">{l.level}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Stagger>
        </div>
      </div>
    </section>
  );
}

/* ================================ SKILLS ================================ */

const ICONS: Record<SkillIcon, LucideIcon> = {
  code: Code2,
  database: Database,
  tools: Wrench,
  process: GitBranch,
  network: Network,
  design: Palette,
  ai: Sparkles,
  people: Users,
};

/* Floating, rotating 3D icon coins — only technologies listed in your skills. */
const ORBIT: { name: string; label: string }[] = [
  { name: 'Python', label: 'Python' },
  { name: 'C#', label: 'C#' },
  { name: 'HTML5', label: 'HTML' },
  { name: 'CSS', label: 'CSS' },
  { name: 'JavaScript', label: 'JavaScript' },
  { name: 'PHP', label: 'PHP' },
  { name: 'SQL Server', label: 'SQL Server' },
  { name: 'Cisco', label: 'Cisco' },
  { name: 'XAMPP', label: 'XAMPP' },
  { name: 'Draw.io', label: 'Draw.io' },
  { name: 'VS Code', label: 'VS Code' },
  { name: 'Claude', label: 'Claude Code' },
];

function SkillCard({ group, index }: { group: (typeof portfolio.skills)[number]; index: number }) {
  const ref = useTilt<HTMLDivElement>(7);
  const Icon = ICONS[group.icon];
  return (
    <div className="skill-card" ref={ref} data-stagger>
      <div className="skill-card__glare" aria-hidden="true" />
      <div className="skill-card__top">
        <div className="skill-card__icon" aria-hidden="true">
          <Icon size={22} strokeWidth={1.6} />
        </div>
        <span className="skill-card__index" aria-hidden="true">
          {String(index + 1).padStart(2, '0')}
        </span>
      </div>
      <h3>{group.title}</h3>
      <div className="skill-card__meter" aria-hidden="true">
        <span style={{ ['--fill' as string]: Math.min(1, group.items.length / 5) }} />
      </div>
      <ul className="chips">
        {group.items.map((s) => (
          <li key={s} className="chip">
            {s}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function Skills() {
  return (
    <section id="skills" className="section section--tint" aria-labelledby="skills-title">
      <div className="container">
        <SectionHeading
          index="02"
          eyebrow="Skills"
          id="skills-title"
          title="What I work with"
          lead="The languages, databases, tools and practices I have studied and used."
        />
        <ul className="orbit" aria-label="Core technologies">
          {ORBIT.map((t, i) => (
            <li key={t.name} className="orbit__item" style={{ ['--i' as string]: i }}>
              <span className="coin" aria-hidden="true">
                <span className="coin__face coin__face--front">
                  <TechIcon name={t.name} size={30} />
                </span>
                <span className="coin__face coin__face--back">
                  <TechIcon name={t.name} size={30} />
                </span>
              </span>
              <span className="orbit__label">{t.label}</span>
            </li>
          ))}
        </ul>
        <Stagger className="skills-grid">
          {portfolio.skills.map((g, i) => (
            <SkillCard key={g.title} group={g} index={i} />
          ))}
        </Stagger>
      </div>
    </section>
  );
}

/* ============================ EXPERIENCE & EDUCATION ============================ */

function Timeline({ entries, icon: Icon, title }: { entries: TimelineEntry[]; icon: LucideIcon; title: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion()) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.timeline__progress',
        { scaleY: 0 },
        { scaleY: 1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 75%', end: 'bottom 55%', scrub: 0.5 } },
      );
      gsap.utils.toArray<HTMLElement>('.timeline li').forEach((li) => {
        gsap.fromTo(
          li,
          { x: 40, opacity: 0 },
          {
            x: 0,
            opacity: 1,
            duration: 1,
            ease: 'expo.out',
            scrollTrigger: { trigger: li, start: 'top 85%', once: true },
            clearProps: 'transform,opacity',
          },
        );
        gsap.to(li, { scrollTrigger: { trigger: li, start: 'top 62%', toggleClass: 'is-lit' } });
      });
    }, el);
    return () => ctx.revert();
  }, []);

  return (
    <div className="timeline" ref={ref}>
      <h3 className="timeline__title">
        <Icon size={20} strokeWidth={1.6} aria-hidden="true" /> {title}
      </h3>
      <div className="timeline__list">
      <span className="timeline__track" aria-hidden="true">
        <span className="timeline__progress" />
      </span>
      <ol>
        {entries.map((e) => (
          <li key={`${e.title}-${e.period}`} className={e.current ? 'is-current' : ''}>
            <p className="timeline__period">
              {e.period}
              {e.current && <span className="tag">Current</span>}
            </p>
            <p className="timeline__role">{e.title}</p>
            <p className="timeline__org">{e.org}</p>
            {e.detail && <p className="muted">{e.detail}</p>}
          </li>
        ))}
      </ol>
      </div>
    </div>
  );
}

export function Journey() {
  const { experience, education } = portfolio;
  return (
    <section id="journey" className="section section--tint" aria-labelledby="journey-title">
      <div className="container">
        <SectionHeading index="04" eyebrow="Experience & education" id="journey-title" title="Journey so far" />
        <div className={`journey ${experience.length ? 'journey--two' : ''}`}>
          {experience.length > 0 && <Timeline entries={experience} icon={Briefcase} title="Experience" />}
          <Timeline entries={education} icon={GraduationCap} title="Education" />
        </div>
      </div>
    </section>
  );
}

/* ================================ FOOTER ================================ */

export function Footer() {
  return (
    <footer className="footer">
      <div className="container footer__inner">
        <p>
          © {new Date().getFullYear()} {portfolio.fullName}
        </p>
        <a href="#top" className="text-link" data-magnetic="0.3">
          Back to top <ArrowUp size={15} aria-hidden="true" />
        </a>
      </div>
    </footer>
  );
}

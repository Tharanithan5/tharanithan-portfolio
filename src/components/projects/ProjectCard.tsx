import { useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { ImagePlus, Star } from 'lucide-react';
import { STATUS_LABEL, dateRange, type PublicProject } from '../../lib/projects';
import { TechIcon } from '../../lib/techIcons';
import { gsap, reducedMotion } from '../../lib/motion';
import { ProjectActions } from './ProjectActions';

const isBracketed = (s: string) => /^\[.*\]$/.test(s.trim());

export function StatusBadge({ status }: { status?: PublicProject['status'] }) {
  if (!status) return null;
  return (
    <span className={`status status--${status}`}>
      <span className="status__dot" aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function TechList({ items, max = 8 }: { items: string[]; max?: number }) {
  const unique = Array.from(new Set(items.filter(Boolean)));
  const shown = unique.slice(0, max);
  return (
    <ul className="techs" aria-label="Technologies">
      {shown.map((t) => (
        <li key={t} className={`tech ${isBracketed(t) ? 'chip--placeholder' : ''}`} title={t}>
          <TechIcon name={t} size={14} />
          <span>{t}</span>
        </li>
      ))}
      {unique.length > max && <li className="tech tech--more">+{unique.length - max}</li>}
    </ul>
  );
}

export function ProjectThumb({ project }: { project: PublicProject }) {
  if (project.thumbnail) {
    return <img src={project.thumbnail} alt="" loading="lazy" decoding="async" />;
  }
  return (
    <div className="pthumb-empty">
      <div className="media__grid" aria-hidden="true" />
      <ImagePlus aria-hidden="true" size={26} strokeWidth={1.4} />
      <span>{project.placeholder ? 'Preview placeholder' : project.title}</span>
    </div>
  );
}

/** 3D card: tilts toward the cursor, with a light reflection and layered depth. */
export function ProjectCard({ project, onOpen }: { project: PublicProject; onOpen: (p: PublicProject, mode?: 'video') => void }) {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion() || window.matchMedia('(hover: none)').matches) return;
    const rx = gsap.quickTo(el, 'rotationX', { duration: 0.7, ease: 'power3.out' });
    const ry = gsap.quickTo(el, 'rotationY', { duration: 0.7, ease: 'power3.out' });
    gsap.set(el, { transformPerspective: 1000 });
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width;
      const y = (e.clientY - r.top) / r.height;
      ry((x - 0.5) * 14);
      rx(-(y - 0.5) * 12);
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
  }, []);

  const range = dateRange(project);
  const meta = project.meta ?? [project.category, range].filter(Boolean).join(' · ');

  return (
    <article
      ref={ref}
      className={`pcard ${project.placeholder ? 'pcard--placeholder' : ''} ${project.featured ? 'pcard--featured' : ''}`}
      data-cursor={project.placeholder ? undefined : 'view'}
      onClick={() => !project.placeholder && onOpen(project)}
    >
      <div className="pcard__media">
        <motion.div className="pcard__media-inner" layoutId={`pmedia-${project.id}`}>
          <ProjectThumb project={project} />
        </motion.div>
        <div className="pcard__badges">
          <StatusBadge status={project.status} />
          {project.featured && (
            <span className="status status--featured">
              <Star size={12} aria-hidden="true" /> Featured
            </span>
          )}
          {project.placeholder && <span className="tag tag--placeholder">Placeholder</span>}
        </div>
      </div>
      <div className="pcard__body">
        <p className="pcard__meta">{meta}</p>
        <h3 className="pcard__title">{project.title}</h3>
        <p className="pcard__desc">{project.shortDescription}</p>
        {project.contribution && (
          <div className="project__contribution">
            <p className="label">My contribution</p>
            <p className={isBracketed(project.contribution) ? 'is-placeholder' : ''}>{project.contribution}</p>
          </div>
        )}
        <TechList items={[...project.languages, ...project.technologies]} max={6} />
        <ProjectActions
          project={project}
          compact
          onView={project.placeholder ? undefined : () => onOpen(project)}
          onWatch={() => onOpen(project, 'video')}
        />
      </div>
      <div className="pcard__glare" aria-hidden="true" />
      <div className="pcard__border" aria-hidden="true" />
    </article>
  );
}

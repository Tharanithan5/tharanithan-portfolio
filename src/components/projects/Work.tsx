import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, LayoutGroup, motion } from 'framer-motion';
import type { PublicProject } from '../../lib/projects';
import { SectionHeading } from '../Sections';
import { refreshScroll } from '../Motion';
import { ProjectCard } from './ProjectCard';
import { ProjectModal } from './ProjectModal';

export function Work({ projects, source }: { projects: PublicProject[]; source: 'fallback' | 'database' }) {
  const [filter, setFilter] = useState('All');
  const [open, setOpen] = useState<{ project: PublicProject; mode?: 'video' } | null>(null);

  const categories = useMemo(() => {
    const set = new Set(projects.filter((p) => !p.placeholder).map((p) => p.category).filter(Boolean));
    return ['All', ...Array.from(set)];
  }, [projects]);

  useEffect(() => {
    if (!categories.includes(filter)) setFilter('All');
  }, [categories, filter]);

  const shown = useMemo(() => {
    const list = filter === 'All' ? projects : projects.filter((p) => p.category === filter);
    // Featured first, otherwise keep the order set in the dashboard.
    return [...list].sort((a, b) => Number(b.featured) - Number(a.featured));
  }, [projects, filter]);

  useEffect(() => {
    // Card heights change the page length: let ScrollTrigger re-measure.
    const t = window.setTimeout(refreshScroll, 650);
    return () => window.clearTimeout(t);
  }, [shown]);

  const onOpen = useCallback((project: PublicProject, mode?: 'video') => setOpen({ project, mode }), []);
  const onClose = useCallback(() => setOpen(null), []);
  const hasPlaceholders = source === 'fallback' && projects.some((p) => p.placeholder);

  return (
    <section id="work" className="section" aria-labelledby="work-title">
      <div className="container">
        <SectionHeading
          index="03"
          eyebrow="Selected work"
          id="work-title"
          title="Projects"
          lead={hasPlaceholders ? 'Cards tagged “Placeholder” are sample slots, ready for your own projects, renders and animation reels.' : 'Things I have designed and built. Open a project to see screenshots, demos and source.'}
        />

        {categories.length > 2 && (
          <LayoutGroup id="filters">
            <div className="filters" role="group" aria-label="Filter projects by category">
              {categories.map((c) => (
                <button key={c} type="button" className={`filter ${filter === c ? 'is-active' : ''}`} aria-pressed={filter === c} onClick={() => setFilter(c)}>
                  {filter === c && <motion.span layoutId="filter-pill" className="filter__pill" transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
                  <span className="filter__label">{c}</span>
                </button>
              ))}
            </div>
          </LayoutGroup>
        )}

        <motion.div layout className="work-grid">
          <AnimatePresence mode="popLayout" initial={false}>
            {shown.map((p, i) => (
              <motion.div
                key={p.id}
                layout
                className="work-grid__item"
                initial={{ opacity: 0, y: 50 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.15 }}
                exit={{ opacity: 0, scale: 0.94, transition: { duration: 0.25 } }}
                transition={{ duration: 0.9, delay: (i % 2) * 0.08, ease: [0.16, 1, 0.3, 1] }}
              >
                <ProjectCard project={p} onOpen={onOpen} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>
      <ProjectModal project={open?.project ?? null} mode={open?.mode} onClose={onClose} />
    </section>
  );
}

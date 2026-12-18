import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarDays, ChevronLeft, ChevronRight, Tag, X } from 'lucide-react';
import { dateRange, type PublicProject } from '../../lib/projects';
import { lockScroll } from '../../lib/motion';
import { ProjectActions } from './ProjectActions';
import { ProjectThumb, StatusBadge, TechList } from './ProjectCard';

/** Very small text renderer: blank-line paragraphs, "# " headings and "- " bullets. */
function RichText({ text }: { text: string }) {
  const blocks = text.split(/\n{2,}/).map((b) => b.trim()).filter(Boolean);
  return (
    <div className="rich">
      {blocks.map((b, i) => {
        const lines = b.split('\n');
        if (lines.every((l) => /^\s*[-*•]\s+/.test(l))) {
          return (
            <ul key={i}>
              {lines.map((l, j) => (
                <li key={j}>{l.replace(/^\s*[-*•]\s+/, '')}</li>
              ))}
            </ul>
          );
        }
        const h = b.match(/^#{1,6}\s+(.*)$/);
        if (h && lines.length === 1) return <h4 key={i}>{h[1]}</h4>;
        return <p key={i}>{b}</p>;
      })}
    </div>
  );
}

function Video({ project }: { project: PublicProject }) {
  const v = project.video;
  if (!v) return null;
  if (v.kind === 'file') {
    return (
      <video className="pmodal__video" controls preload="metadata" playsInline poster={project.thumbnail}>
        <source src={v.url} />
        Your browser can’t play this video. <a href={v.url}>Download it instead</a>.
      </video>
    );
  }
  if (v.kind === 'embed') {
    return (
      <div className="pmodal__embed">
        <iframe
          src={v.url}
          title={`${project.title} demo video`}
          loading="lazy"
          allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  }
  return null;
}

export function ProjectModal({ project, mode, onClose }: { project: PublicProject | null; mode?: 'video'; onClose: () => void }) {
  const [index, setIndex] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const lastFocus = useRef<HTMLElement | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  const images = useMemo(() => {
    if (!project) return [];
    return Array.from(new Set([project.thumbnail, ...project.screenshots].filter(Boolean) as string[]));
  }, [project]);

  const go = useCallback((d: number) => setIndex((i) => (images.length ? (i + d + images.length) % images.length : 0)), [images.length]);

  useEffect(() => {
    if (!project) return;
    setIndex(0);
    setShowVideo(mode === 'video' && !!project.video && project.video.kind !== 'link');
    lastFocus.current = document.activeElement as HTMLElement;
    lockScroll(true);
    const t = window.setTimeout(() => closeRef.current?.focus(), 50);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
      if (e.key === 'Tab' && dialogRef.current) {
        // Keep focus inside the dialog.
        const f = dialogRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), iframe, video, [tabindex]:not([tabindex="-1"])');
        if (!f.length) return;
        const first = f[0];
        const last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener('keydown', onKey);
      lockScroll(false);
      lastFocus.current?.focus?.({ preventScroll: true });
    };
  }, [project, mode, onClose, go]);

  return (
    <AnimatePresence>
      {project && (
        <motion.div className="pmodal" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
          <div className="pmodal__backdrop" onClick={onClose} aria-hidden="true" />
          <motion.div
            ref={dialogRef}
            className="pmodal__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pmodal-title"
            data-lenis-prevent
            initial={{ y: 60, opacity: 0, scale: 0.97 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 40, opacity: 0, scale: 0.98 }}
            transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
          >
            <button ref={closeRef} type="button" className="pmodal__close" onClick={onClose} aria-label="Close project details">
              <X size={20} aria-hidden="true" />
            </button>

            <div className="pmodal__gallery">
              {showVideo ? (
                <Video project={project} />
              ) : (
                <motion.div className="pmodal__stage" layoutId={`pmedia-${project.id}`}>
                  {images.length ? (
                    <AnimatePresence mode="wait" initial={false}>
                      <motion.img
                        key={images[index]}
                        src={images[index]}
                        alt={`${project.title} — screenshot ${index + 1} of ${images.length}`}
                        initial={{ opacity: 0, scale: 1.03 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.35 }}
                      />
                    </AnimatePresence>
                  ) : (
                    <ProjectThumb project={project} />
                  )}
                  {images.length > 1 && (
                    <>
                      <button type="button" className="pmodal__nav pmodal__nav--prev" onClick={() => go(-1)} aria-label="Previous screenshot">
                        <ChevronLeft size={22} aria-hidden="true" />
                      </button>
                      <button type="button" className="pmodal__nav pmodal__nav--next" onClick={() => go(1)} aria-label="Next screenshot">
                        <ChevronRight size={22} aria-hidden="true" />
                      </button>
                      <span className="pmodal__count" aria-hidden="true">
                        {index + 1} / {images.length}
                      </span>
                    </>
                  )}
                </motion.div>
              )}
              {(images.length > 1 || (project.video && project.video.kind !== 'link')) && (
                <div className="pmodal__thumbs" role="group" aria-label="Media">
                  {project.video && project.video.kind !== 'link' && (
                    <button type="button" className={`pmodal__thumb pmodal__thumb--video ${showVideo ? 'is-active' : ''}`} onClick={() => setShowVideo(true)}>
                      ▶ Demo video
                    </button>
                  )}
                  {images.map((src, i) => (
                    <button
                      type="button"
                      key={src}
                      className={`pmodal__thumb ${!showVideo && i === index ? 'is-active' : ''}`}
                      onClick={() => {
                        setShowVideo(false);
                        setIndex(i);
                      }}
                      aria-label={`Show screenshot ${i + 1}`}
                    >
                      <img src={src} alt="" loading="lazy" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="pmodal__body">
              <div className="pmodal__badges">
                <StatusBadge status={project.status} />
                {project.category && (
                  <span className="pmodal__meta">
                    <Tag size={14} aria-hidden="true" /> {project.category}
                  </span>
                )}
                {dateRange(project) && (
                  <span className="pmodal__meta">
                    <CalendarDays size={14} aria-hidden="true" /> {dateRange(project)}
                  </span>
                )}
              </div>
              <h3 id="pmodal-title" className="pmodal__title">
                {project.title}
              </h3>
              <p className="lead">{project.shortDescription}</p>
              {project.fullDescription && <RichText text={project.fullDescription} />}
              {project.languages.length > 0 && (
                <div>
                  <p className="label">Languages</p>
                  <TechList items={project.languages} max={20} />
                </div>
              )}
              {project.technologies.length > 0 && (
                <div>
                  <p className="label">Technologies</p>
                  <TechList items={project.technologies} max={30} />
                </div>
              )}
              <ProjectActions project={project} onWatch={() => setShowVideo(true)} />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

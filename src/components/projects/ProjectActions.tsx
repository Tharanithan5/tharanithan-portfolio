import { useState } from 'react';
import { ArrowUpRight, Download, Eye, FileText, Github, PlayCircle } from 'lucide-react';
import type { PublicProject } from '../../lib/projects';
import { zipDownloadUrl } from '../../lib/projects';

/** The buttons a project can show. Each appears only when its link or file exists. */
export function ProjectActions({
  project,
  onView,
  onWatch,
  compact = false,
}: {
  project: PublicProject;
  onView?: () => void;
  onWatch?: () => void;
  compact?: boolean;
}) {
  const [zipState, setZipState] = useState<'idle' | 'busy' | 'error'>('idle');
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const downloadZip = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!project.zipPath) return;
    setZipState('busy');
    const url = await zipDownloadUrl(project.zipPath);
    if (!url) {
      setZipState('error');
      return;
    }
    setZipState('idle');
    window.location.assign(url);
  };

  const ext = { target: '_blank', rel: 'noopener noreferrer', onClick: stop } as const;
  const hasVideo = !!project.video;

  return (
    <div className={`pactions ${compact ? 'pactions--compact' : ''}`}>
      {onView && (
        <button type="button" className="pbtn pbtn--primary" onClick={(e) => (stop(e), onView())} data-magnetic="0.2">
          <Eye size={16} aria-hidden="true" /> View Project
        </button>
      )}
      {project.liveUrl && (
        <a className="pbtn" href={project.liveUrl} {...ext}>
          <ArrowUpRight size={16} aria-hidden="true" /> Live Demo<span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      {project.githubUrl && (
        <a className="pbtn" href={project.githubUrl} {...ext}>
          <Github size={16} aria-hidden="true" /> View GitHub<span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      {hasVideo &&
        (project.video!.kind === 'link' || !onWatch ? (
          project.video!.kind === 'link' ? (
            <a className="pbtn" href={project.video!.url} {...ext}>
              <PlayCircle size={16} aria-hidden="true" /> Watch Demo<span className="sr-only"> (opens in a new tab)</span>
            </a>
          ) : null
        ) : (
          <button type="button" className="pbtn" onClick={(e) => (stop(e), onWatch())}>
            <PlayCircle size={16} aria-hidden="true" /> Watch Demo
          </button>
        ))}
      {project.docUrl && (
        <a className="pbtn" href={project.docUrl} {...ext}>
          <FileText size={16} aria-hidden="true" /> View Documentation<span className="sr-only"> (opens in a new tab)</span>
        </a>
      )}
      {project.zipPath && (
        <button type="button" className="pbtn" onClick={downloadZip} disabled={zipState === 'busy'}>
          <Download size={16} aria-hidden="true" /> {zipState === 'busy' ? 'Preparing…' : zipState === 'error' ? 'Download unavailable' : 'Download ZIP'}
        </button>
      )}
    </div>
  );
}

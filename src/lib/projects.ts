import { portfolio } from '../content/portfolio';
import { getSupabase, mediaUrl, ZIP_BUCKET } from './supabase';

export type ProjectStatus = 'completed' | 'in_progress' | 'upcoming';

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  completed: 'Completed',
  in_progress: 'In Progress',
  upcoming: 'Upcoming',
};

/** A row of public.projects exactly as stored. */
export interface ProjectRow {
  id: string;
  title: string;
  short_description: string;
  full_description: string;
  category: string;
  languages: string[];
  technologies: string[];
  thumbnail_path: string | null;
  screenshot_paths: string[];
  video_path: string | null;
  doc_path: string | null;
  zip_path: string | null;
  zip_public: boolean;
  github_url: string | null;
  live_url: string | null;
  video_url: string | null;
  start_date: string | null;
  end_date: string | null;
  status: ProjectStatus;
  featured: boolean;
  hidden: boolean;
  published: boolean;
  sort_order: number;
  github_meta: Record<string, unknown> | null;
  created_at: string;
  updated_at: string;
}

export type VideoSource =
  | { kind: 'file'; url: string }
  | { kind: 'embed'; url: string; original: string }
  | { kind: 'link'; url: string };

/** What the public site renders: one shape for database and fallback projects. */
export interface PublicProject {
  id: string;
  title: string;
  shortDescription: string;
  fullDescription: string;
  category: string;
  languages: string[];
  technologies: string[];
  thumbnail?: string;
  screenshots: string[];
  githubUrl?: string;
  liveUrl?: string;
  video?: VideoSource;
  docUrl?: string;
  zipPath?: string;
  startDate?: string;
  endDate?: string;
  status?: ProjectStatus;
  featured: boolean;
  /** Fallback-only fields from portfolio.ts */
  meta?: string;
  contribution?: string;
  placeholder?: boolean;
}

export function toVideoSource(url: string): VideoSource {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    let id = '';
    if (host === 'youtu.be') id = u.pathname.slice(1);
    else if (host.endsWith('youtube.com')) id = u.searchParams.get('v') ?? u.pathname.match(/\/(embed|shorts)\/([^/?]+)/)?.[2] ?? '';
    if (id && /^[\w-]{6,}$/.test(id)) {
      return { kind: 'embed', url: `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1`, original: url };
    }
    if (host === 'vimeo.com') {
      const vid = u.pathname.match(/^\/(\d+)/)?.[1];
      if (vid) return { kind: 'embed', url: `https://player.vimeo.com/video/${vid}?dnt=1`, original: url };
    }
    if (/\.(mp4|webm)$/i.test(u.pathname)) return { kind: 'file', url };
  } catch {
    /* fall through */
  }
  return { kind: 'link', url };
}

export function rowToPublic(r: ProjectRow): PublicProject {
  const videoFile = mediaUrl(r.video_path);
  return {
    id: r.id,
    title: r.title,
    shortDescription: r.short_description,
    fullDescription: r.full_description,
    category: r.category?.trim() || 'Other',
    languages: r.languages ?? [],
    technologies: r.technologies ?? [],
    thumbnail: mediaUrl(r.thumbnail_path),
    screenshots: (r.screenshot_paths ?? []).map((p) => mediaUrl(p)).filter(Boolean) as string[],
    githubUrl: r.github_url ?? undefined,
    liveUrl: r.live_url ?? undefined,
    video: videoFile ? { kind: 'file', url: videoFile } : r.video_url ? toVideoSource(r.video_url) : undefined,
    docUrl: mediaUrl(r.doc_path),
    zipPath: r.zip_public && r.zip_path ? r.zip_path : undefined,
    startDate: r.start_date ?? undefined,
    endDate: r.end_date ?? undefined,
    status: r.status,
    featured: r.featured,
  };
}

const isBracketed = (s: string) => /^\[.*\]$/.test(s.trim());

/** Projects from src/content/portfolio.ts, used when the database is not available. */
export function fallbackProjects(): PublicProject[] {
  return portfolio.projects.map((p, i) => {
    const project = p as (typeof portfolio.projects)[number] & {
      links?: { label: string; href: string }[];
      media?: { type: 'image' | 'video'; src: string; poster?: string; alt: string };
      placeholder?: boolean;
    };
    const firstMeta = project.meta.split('·')[0].trim();
    const links = project.links ?? [];
    const gh = links.find((l) => /github\.com/i.test(l.href));
    const other = links.find((l) => l !== gh);
    return {
      id: `static-${i}`,
      title: project.title,
      shortDescription: project.description,
      fullDescription: '',
      category: isBracketed(firstMeta) ? 'Other' : firstMeta || 'Other',
      languages: [],
      technologies: project.tools,
      thumbnail: project.media?.type === 'image' ? project.media.src : project.media?.poster,
      screenshots: project.media?.type === 'image' ? [project.media.src] : [],
      githubUrl: gh?.href,
      liveUrl: other?.href,
      video: project.media?.type === 'video' ? { kind: 'file', url: project.media.src } : undefined,
      featured: i === 0 && !project.placeholder,
      meta: project.meta,
      contribution: project.contribution,
      placeholder: project.placeholder,
    } satisfies PublicProject;
  });
}

export async function fetchPublishedProjects(): Promise<PublicProject[] | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const { data, error } = await sb
    .from('projects')
    .select('*')
    .eq('published', true)
    .eq('hidden', false)
    .order('sort_order', { ascending: true })
    .order('created_at', { ascending: false });
  if (error) {
    console.warn('[projects] could not load from Supabase, using fallback list:', error.message);
    return null;
  }
  return (data as ProjectRow[]).map(rowToPublic);
}

/** Short-lived signed link for a ZIP the owner chose to make downloadable. */
export async function zipDownloadUrl(path: string): Promise<string | null> {
  const sb = getSupabase();
  if (!sb) return null;
  const name = path.split('/').pop() || 'project.zip';
  const { data, error } = await sb.storage.from(ZIP_BUCKET).createSignedUrl(path, 60, { download: name });
  if (error) return null;
  return data.signedUrl;
}

export function formatMonth(d?: string) {
  if (!d) return '';
  const date = new Date(`${d}T00:00:00`);
  return Number.isNaN(date.getTime()) ? d : date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export function dateRange(p: Pick<PublicProject, 'startDate' | 'endDate' | 'status'>) {
  const s = formatMonth(p.startDate);
  const e = formatMonth(p.endDate);
  if (s && e) return `${s} – ${e}`;
  if (s) return p.status === 'completed' ? s : `${s} – Present`;
  return e;
}

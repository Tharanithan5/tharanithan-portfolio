import { useEffect, useMemo, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowLeft, ArrowRight, Download, FileText, Film, Github, Image as ImageIcon, Loader2, Package, Trash2, X } from 'lucide-react';
import { getSupabase, mediaUrl } from '../lib/supabase';
import { STATUS_LABEL, type ProjectRow, type ProjectStatus } from '../lib/projects';
import { TechIcon } from '../lib/techIcons';
import { FileDrop, Progress, type AcceptedFile } from './FileDrop';
import { buildPath, removeFiles, uploadWithProgress, type FileKind } from './upload';
import { importFromGithub } from './github';
import { useToast } from './Toast';

/* ------------------------------------------------------------------ types */

interface Slot {
  /** What the database had when the editor opened. */
  original: string | null;
  /** Current stored path or external URL (null = none). */
  current: string | null;
  /** A newly chosen file, uploaded on save. */
  file: File | null;
  contentType?: string;
  preview?: string;
}

interface Shot {
  key: string;
  path: string | null;
  file: File | null;
  contentType?: string;
  preview: string;
}

const emptySlot = (v: string | null = null): Slot => ({ original: v, current: v, file: null });

const DEFAULT_CATEGORIES = ['Web App', 'Desktop App', 'Mobile App', 'Database', 'Networking', 'Coursework', 'Design', 'AI / ML', 'Game', 'Other'];
const LANG_SUGGEST = ['Python', 'C#', 'HTML', 'CSS', 'JavaScript', 'TypeScript', 'SQL', 'Java', 'C', 'C++', 'PHP', 'Kotlin', 'Dart', 'Go'];
const TECH_SUGGEST = ['Microsoft SQL Server', 'Tkinter', 'React', 'Node.js', 'Supabase', 'MySQL', 'Bootstrap', 'Tailwind CSS', '.NET', 'Visual Studio', 'Figma', 'Git', 'Cisco Packet Tracer', 'Three.js'];

const isUrl = (s: string) => {
  try {
    const u = new URL(s);
    return u.protocol === 'https:' || u.protocol === 'http:';
  } catch {
    return false;
  }
};

/* ------------------------------------------------------------- TagInput */

function TagInput({ id, value, onChange, suggestions, placeholder }: { id: string; value: string[]; onChange: (v: string[]) => void; suggestions: string[]; placeholder: string }) {
  const [text, setText] = useState('');
  const add = (raw: string) => {
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (!parts.length) return;
    const next = [...value];
    for (const p of parts) if (!next.some((v) => v.toLowerCase() === p.toLowerCase()) && p.length <= 40) next.push(p);
    onChange(next.slice(0, 30));
    setText('');
  };
  const onKey = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      add(text);
    } else if (e.key === 'Backspace' && !text && value.length) {
      onChange(value.slice(0, -1));
    }
  };
  return (
    <div className="tags">
      {value.map((t) => (
        <span key={t} className="tagchip">
          <TechIcon name={t} size={13} /> {t}
          <button type="button" aria-label={`Remove ${t}`} onClick={() => onChange(value.filter((v) => v !== t))}>
            <X size={12} aria-hidden="true" />
          </button>
        </span>
      ))}
      <input id={id} list={`${id}-list`} value={text} placeholder={value.length ? '' : placeholder} onChange={(e) => setText(e.target.value)} onKeyDown={onKey} onBlur={() => add(text)} />
      <datalist id={`${id}-list`}>
        {suggestions
          .filter((s) => !value.includes(s))
          .map((s) => (
            <option key={s} value={s} />
          ))}
      </datalist>
    </div>
  );
}

/* --------------------------------------------------------------- editor */

export function ProjectEditor({
  project,
  nextTopOrder,
  categories,
  onClose,
  onSaved,
}: {
  project: ProjectRow | null;
  nextTopOrder: number;
  categories: string[];
  onClose: () => void;
  onSaved: (row: ProjectRow) => void;
}) {
  const toast = useToast();
  const isNew = !project;
  const id = useMemo(() => project?.id ?? crypto.randomUUID(), [project]);

  const [title, setTitle] = useState(project?.title ?? '');
  const [shortDesc, setShortDesc] = useState(project?.short_description ?? '');
  const [fullDesc, setFullDesc] = useState(project?.full_description ?? '');
  const [category, setCategory] = useState(project?.category ?? '');
  const [languages, setLanguages] = useState<string[]>(project?.languages ?? []);
  const [technologies, setTechnologies] = useState<string[]>(project?.technologies ?? []);
  const [githubUrl, setGithubUrl] = useState(project?.github_url ?? '');
  const [liveUrl, setLiveUrl] = useState(project?.live_url ?? '');
  const [videoUrl, setVideoUrl] = useState(project?.video_url ?? '');
  const [startDate, setStartDate] = useState(project?.start_date ?? '');
  const [endDate, setEndDate] = useState(project?.end_date ?? '');
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? 'in_progress');
  const [featured, setFeatured] = useState(project?.featured ?? false);
  const [hidden, setHidden] = useState(project?.hidden ?? false);
  const [zipPublic, setZipPublic] = useState(project?.zip_public ?? false);
  const [githubMeta, setGithubMeta] = useState<Record<string, unknown> | null>(project?.github_meta ?? null);

  const [thumb, setThumb] = useState<Slot>(() => emptySlot(project?.thumbnail_path ?? null));
  const [video, setVideo] = useState<Slot>(() => emptySlot(project?.video_path ?? null));
  const [doc, setDoc] = useState<Slot>(() => emptySlot(project?.doc_path ?? null));
  const [zip, setZip] = useState<Slot>(() => emptySlot(project?.zip_path ?? null));
  const [shots, setShots] = useState<Shot[]>(() =>
    (project?.screenshot_paths ?? []).map((p) => ({ key: p, path: p, file: null, preview: mediaUrl(p) ?? '' })),
  );

  const [repoInput, setRepoInput] = useState(project?.github_url ?? '');
  const [overwrite, setOverwrite] = useState(false);
  const [importing, setImporting] = useState(false);
  const [ghPreview, setGhPreview] = useState('');

  const [progress, setProgress] = useState<Record<string, number>>({});
  const [saving, setSaving] = useState<false | 'draft' | 'publish'>(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [dirty, setDirty] = useState(false);
  const firstRender = useRef(true);
  const titleRef = useRef<HTMLInputElement>(null);

  // Track unsaved changes.
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    setDirty(true);
  }, [title, shortDesc, fullDesc, category, languages, technologies, githubUrl, liveUrl, videoUrl, startDate, endDate, status, featured, hidden, zipPublic, thumb, video, doc, zip, shots]);

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // Free preview object URLs.
  const urls = useRef<string[]>([]);
  const preview = (f: File) => {
    const u = URL.createObjectURL(f);
    urls.current.push(u);
    return u;
  };
  useEffect(() => () => urls.current.forEach((u) => URL.revokeObjectURL(u)), []);

  useEffect(() => titleRef.current?.focus(), []);

  const allCategories = useMemo(() => Array.from(new Set([...categories, ...DEFAULT_CATEGORIES])).filter(Boolean), [categories]);

  /* ----------------------------------------------------------- GitHub */
  const runImport = async () => {
    setImporting(true);
    try {
      const r = await importFromGithub(repoInput);
      const put = <T,>(cur: T, next: T, set: (v: T) => void, empty: (v: T) => boolean) => {
        if (next && (overwrite || empty(cur))) set(next);
      };
      const blank = (s: string) => !s.trim();
      const none = (a: string[]) => a.length === 0;
      put(title, r.title, setTitle, blank);
      put(shortDesc, r.shortDescription, setShortDesc, blank);
      put(fullDesc, r.fullDescription, setFullDesc, blank);
      put(languages, r.languages, setLanguages, none);
      put(technologies, r.technologies, setTechnologies, none);
      put(liveUrl, r.liveUrl, setLiveUrl, blank);
      put(startDate, r.startDate, setStartDate, blank);
      put(endDate, r.endDate, setEndDate, blank);
      setGithubUrl(r.githubUrl);
      setGithubMeta(r.meta);
      setGhPreview(r.previewImage);
      toast(`Imported “${r.title}” from GitHub. Review and edit anything below.`);
    } catch (e) {
      toast((e as Error).message, 'error');
    } finally {
      setImporting(false);
    }
  };

  /* ------------------------------------------------------- validation */
  const validate = () => {
    const e: Record<string, string> = {};
    if (!title.trim()) e.title = 'Give the project a title.';
    if (title.length > 160) e.title = 'Keep the title under 160 characters.';
    if (!shortDesc.trim()) e.shortDesc = 'Add a one or two sentence summary.';
    if (shortDesc.length > 400) e.shortDesc = 'Keep the summary under 400 characters.';
    if (githubUrl && !/^https:\/\/(www\.)?github\.com\/.+/i.test(githubUrl)) e.githubUrl = 'Use a full https://github.com/… link.';
    if (liveUrl && !isUrl(liveUrl)) e.liveUrl = 'Use a full link starting with https://';
    if (videoUrl && !/^https:\/\//i.test(videoUrl)) e.videoUrl = 'Use a full link starting with https://';
    if (startDate && endDate && endDate < startDate) e.endDate = 'Completion date is before the start date.';
    setErrors(e);
    return e;
  };

  /* ------------------------------------------------------------- save */
  const save = async (publish: boolean) => {
    const e = validate();
    if (Object.keys(e).length) {
      toast('Please fix the highlighted fields.', 'error');
      document.getElementById(`f-${Object.keys(e)[0]}`)?.focus();
      return;
    }
    const sb = getSupabase()!;
    setSaving(publish ? 'publish' : 'draft');
    const uploaded: { kind: FileKind; path: string }[] = [];
    const toDelete: { kind: FileKind; path: string | null }[] = [];

    const up = async (key: string, kind: FileKind, file: File, contentType: string, slot: string) => {
      const path = buildPath(id, slot, file);
      setProgress((p) => ({ ...p, [key]: 0 }));
      await uploadWithProgress({ file, kind, path, contentType, onProgress: (v) => setProgress((p) => ({ ...p, [key]: v })) });
      uploaded.push({ kind, path });
      return path;
    };
    const resolveSlot = async (s: Slot, key: string, kind: FileKind, name: string) => {
      const final = s.file ? await up(key, kind, s.file, s.contentType!, name) : s.current;
      if (s.original && s.original !== final) toDelete.push({ kind, path: s.original });
      return final;
    };

    try {
      const thumbnail_path = await resolveSlot(thumb, 'thumb', 'image', 'thumbnail');
      const screenshot_paths: string[] = [];
      for (const s of shots) screenshot_paths.push(s.file ? await up(s.key, 'image', s.file, s.contentType!, 'screenshot') : s.path!);
      for (const p of project?.screenshot_paths ?? []) if (!screenshot_paths.includes(p)) toDelete.push({ kind: 'image', path: p });
      const video_path = await resolveSlot(video, 'video', 'video', 'video');
      const doc_path = await resolveSlot(doc, 'doc', 'pdf', 'docs');
      const zip_path = await resolveSlot(zip, 'zip', 'zip', 'source');

      const payload = {
        title: title.trim(),
        short_description: shortDesc.trim(),
        full_description: fullDesc.trim(),
        category: category.trim(),
        languages,
        technologies,
        thumbnail_path,
        screenshot_paths,
        video_path,
        doc_path,
        zip_path,
        zip_public: !!zip_path && zipPublic,
        github_url: githubUrl.trim() || null,
        live_url: liveUrl.trim() || null,
        video_url: videoUrl.trim() || null,
        start_date: startDate || null,
        end_date: endDate || null,
        status,
        featured,
        hidden,
        published: publish,
        github_meta: githubMeta,
      };

      const res = isNew
        ? await sb.from('projects').insert({ id, ...payload, sort_order: nextTopOrder }).select().single()
        : await sb.from('projects').update(payload).eq('id', id).select().single();
      if (res.error) throw new Error(res.error.message);

      await removeFiles(toDelete).catch(() => {});
      setDirty(false);
      toast(publish ? 'Published. It’s live on your portfolio.' : 'Saved as a draft.');
      onSaved(res.data as ProjectRow);
    } catch (err) {
      // Roll back files uploaded during this failed save.
      await removeFiles(uploaded).catch(() => {});
      toast(`Couldn’t save: ${(err as Error).message}`, 'error');
    } finally {
      setSaving(false);
      setProgress({});
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    save(true);
  };

  const cancel = () => {
    if (dirty && !window.confirm('Discard your unsaved changes?')) return;
    onClose();
  };

  const err = (k: string) =>
    errors[k] ? (
      <p className="ferr" role="alert">
        {errors[k]}
      </p>
    ) : null;

  const setSingle = (set: (s: Slot) => void, slot: Slot) => (files: AcceptedFile[]) => {
    const f = files[0];
    set({ ...slot, file: f.file, contentType: f.contentType, preview: f.file.type.startsWith('image/') ? preview(f.file) : undefined });
  };

  const moveShot = (i: number, d: number) =>
    setShots((s) => {
      const j = i + d;
      if (j < 0 || j >= s.length) return s;
      const n = [...s];
      [n[i], n[j]] = [n[j], n[i]];
      return n;
    });

  const thumbSrc = thumb.preview ?? mediaUrl(thumb.current);
  const busy = !!saving;
  const fmtSize = (b: number) => (b > 1024 * 1024 ? `${(b / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(b / 1024)} KB`);
  const fileName = (s: Slot) => (s.file ? `${s.file.name} · ${fmtSize(s.file.size)}` : s.current ? s.current.split('/').pop()!.replace(/^[a-z]+-[a-z0-9]+-/, '') : '');

  return (
    <form className="editor" onSubmit={onSubmit} noValidate>
      <header className="editor__head">
        <button type="button" className="abtn abtn--ghost abtn--sm" onClick={cancel}>
          <ArrowLeft size={16} aria-hidden="true" /> Back
        </button>
        <div>
          <p className="eyebrow">{isNew ? 'New project' : project.published ? 'Editing · Published' : 'Editing · Draft'}</p>
          <h1>{title.trim() || (isNew ? 'Add a project' : 'Untitled project')}</h1>
        </div>
      </header>

      {/* ---------------- GitHub import ---------------- */}
      <section className="panel panel--accent">
        <h2>
          <Github size={18} aria-hidden="true" /> Quick start from GitHub <span className="optional">optional</span>
        </h2>
        <p className="muted">Paste a public repository link. The title, description, README, languages, topics, website and dates are filled in for you. You can edit everything afterwards.</p>
        <div className="import">
          <input aria-label="GitHub repository URL" placeholder="https://github.com/username/repository" value={repoInput} onChange={(e) => setRepoInput(e.target.value)} />
          <button type="button" className="abtn abtn--primary" onClick={runImport} disabled={importing || !repoInput.trim()}>
            {importing ? <Loader2 size={16} className="spin" aria-hidden="true" /> : <Download size={16} aria-hidden="true" />} Import
          </button>
        </div>
        <label className="check">
          <input type="checkbox" checked={overwrite} onChange={(e) => setOverwrite(e.target.checked)} /> Replace fields I’ve already filled in
        </label>
      </section>

      <div className="editor__grid">
        <div className="editor__main">
          {/* ---------------- Basics ---------------- */}
          <section className="panel">
            <h2>Basics</h2>
            <label className="afield">
              <span>
                Project title <b aria-hidden="true">*</b>
              </span>
              <input id="f-title" ref={titleRef} value={title} maxLength={160} required onChange={(e) => setTitle(e.target.value)} aria-invalid={!!errors.title} />
              {err('title')}
            </label>
            <label className="afield">
              <span>
                Short description <b aria-hidden="true">*</b> <em className="count">{shortDesc.length}/400</em>
              </span>
              <textarea id="f-shortDesc" rows={2} maxLength={400} value={shortDesc} onChange={(e) => setShortDesc(e.target.value)} aria-invalid={!!errors.shortDesc} />
              {err('shortDesc')}
            </label>
            <label className="afield">
              <span>
                Full description <span className="optional">optional</span>
              </span>
              <textarea rows={8} value={fullDesc} maxLength={20000} onChange={(e) => setFullDesc(e.target.value)} placeholder={'What it does, how you built it, what you learned.\n\nBlank lines start new paragraphs. Lines starting with "- " become bullet points.'} />
            </label>
            <label className="afield">
              <span>
                Project category <span className="optional">optional</span>
              </span>
              <input list="cat-list" value={category} maxLength={60} onChange={(e) => setCategory(e.target.value)} placeholder="e.g. Web App" />
              <datalist id="cat-list">
                {allCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </label>
            <div className="afield">
              <label htmlFor="f-langs">
                Programming languages <span className="optional">optional · Enter or comma to add</span>
              </label>
              <TagInput id="f-langs" value={languages} onChange={setLanguages} suggestions={LANG_SUGGEST} placeholder="Python, C#, SQL…" />
            </div>
            <div className="afield">
              <label htmlFor="f-techs">
                Technologies used <span className="optional">optional</span>
              </label>
              <TagInput id="f-techs" value={technologies} onChange={setTechnologies} suggestions={TECH_SUGGEST} placeholder="Tkinter, SQL Server…" />
            </div>
          </section>

          {/* ---------------- Media ---------------- */}
          <section className="panel">
            <h2>
              <ImageIcon size={18} aria-hidden="true" /> Images
            </h2>
            <div className="afield">
              <span className="afield__label">
                Project thumbnail <span className="optional">optional</span>
              </span>
              <FileDrop id="drop-thumb" kind="image" label={thumbSrc ? 'Replace thumbnail' : 'Add a thumbnail'} onAccept={setSingle(setThumb, thumb)} onError={(m) => toast(m, 'error')} disabled={busy}>
                {thumbSrc && (
                  <div className="preview">
                    <img src={thumbSrc} alt="Thumbnail preview" />
                    <div className="preview__bar">
                      <span>{thumb.file ? 'New · uploads when you save' : 'Current thumbnail'}</span>
                      <button type="button" className="iconbtn" onClick={() => setThumb({ ...thumb, file: null, preview: undefined, current: null })} aria-label="Remove thumbnail" disabled={busy}>
                        <Trash2 size={16} aria-hidden="true" />
                      </button>
                    </div>
                    <Progress value={progress.thumb} />
                  </div>
                )}
              </FileDrop>
              {ghPreview && thumb.current !== ghPreview && (
                <button type="button" className="linkish" onClick={() => setThumb({ ...thumb, file: null, preview: undefined, current: ghPreview })}>
                  Use the GitHub preview image instead
                </button>
              )}
            </div>

            <div className="afield">
              <span className="afield__label">
                Screenshots <span className="optional">optional · up to 12</span>
              </span>
              <FileDrop
                id="drop-shots"
                kind="image"
                multiple
                label="Add screenshots"
                disabled={busy || shots.length >= 12}
                onError={(m) => toast(m, 'error')}
                onAccept={(files) =>
                  setShots((s) =>
                    [...s, ...files.map((f) => ({ key: `n-${crypto.randomUUID()}`, path: null, file: f.file, contentType: f.contentType, preview: preview(f.file) }))].slice(0, 12),
                  )
                }
              >
                {shots.length > 0 && (
                  <ul className="shots">
                    {shots.map((s, i) => (
                      <li key={s.key} className="shot">
                        <img src={s.preview} alt={`Screenshot ${i + 1}`} />
                        {s.file && <span className="shot__new">New</span>}
                        <div className="shot__tools">
                          <button type="button" className="iconbtn" onClick={() => moveShot(i, -1)} disabled={i === 0 || busy} aria-label="Move earlier">
                            <ArrowLeft size={14} aria-hidden="true" />
                          </button>
                          <button type="button" className="iconbtn" onClick={() => moveShot(i, 1)} disabled={i === shots.length - 1 || busy} aria-label="Move later">
                            <ArrowRight size={14} aria-hidden="true" />
                          </button>
                          <button type="button" className="iconbtn" onClick={() => setShots((x) => x.filter((y) => y.key !== s.key))} disabled={busy} aria-label={`Remove screenshot ${i + 1}`}>
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                        <Progress value={progress[s.key]} />
                      </li>
                    ))}
                  </ul>
                )}
              </FileDrop>
            </div>
          </section>

          {/* ---------------- Files ---------------- */}
          <section className="panel">
            <h2>
              <Package size={18} aria-hidden="true" /> Files &amp; demo
            </h2>

            <div className="afield">
              <span className="afield__label">
                Project ZIP file <span className="optional">optional · stored privately</span>
              </span>
              <FileDrop id="drop-zip" kind="zip" compact label={zip.current || zip.file ? 'Replace ZIP' : 'Add a ZIP of the source'} onAccept={setSingle(setZip, zip)} onError={(m) => toast(m, 'error')} disabled={busy}>
                {(zip.file || zip.current) && (
                  <div className="filerow">
                    <Package size={16} aria-hidden="true" />
                    <span>{fileName(zip)}</span>
                    <button type="button" className="iconbtn" onClick={() => setZip({ ...zip, file: null, current: null })} aria-label="Remove ZIP" disabled={busy}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                    <Progress value={progress.zip} />
                  </div>
                )}
              </FileDrop>
              <label className="check">
                <input type="checkbox" checked={zipPublic} disabled={!zip.current && !zip.file} onChange={(e) => setZipPublic(e.target.checked)} />
                Let visitors download this ZIP (off by default; ZIPs are never opened or run on the site)
              </label>
            </div>

            <div className="afield">
              <span className="afield__label">
                Project demo video <span className="optional">optional · upload a file or paste a link</span>
              </span>
              <FileDrop id="drop-video" kind="video" compact label={video.current || video.file ? 'Replace video' : 'Upload a demo video'} onAccept={setSingle(setVideo, video)} onError={(m) => toast(m, 'error')} disabled={busy}>
                {(video.file || video.current) && (
                  <div className="filerow">
                    <Film size={16} aria-hidden="true" />
                    <span>{fileName(video)}</span>
                    <button type="button" className="iconbtn" onClick={() => setVideo({ ...video, file: null, current: null })} aria-label="Remove video" disabled={busy}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                    <Progress value={progress.video} />
                  </div>
                )}
              </FileDrop>
              <input id="f-videoUrl" className="ainput" placeholder="…or a YouTube / Vimeo link" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} aria-label="Demo video link" aria-invalid={!!errors.videoUrl} />
              {err('videoUrl')}
            </div>

            <div className="afield">
              <span className="afield__label">
                Project documentation PDF <span className="optional">optional</span>
              </span>
              <FileDrop id="drop-doc" kind="pdf" compact label={doc.current || doc.file ? 'Replace PDF' : 'Add documentation (PDF)'} onAccept={setSingle(setDoc, doc)} onError={(m) => toast(m, 'error')} disabled={busy}>
                {(doc.file || doc.current) && (
                  <div className="filerow">
                    <FileText size={16} aria-hidden="true" />
                    <span>{fileName(doc)}</span>
                    <button type="button" className="iconbtn" onClick={() => setDoc({ ...doc, file: null, current: null })} aria-label="Remove PDF" disabled={busy}>
                      <Trash2 size={16} aria-hidden="true" />
                    </button>
                    <Progress value={progress.doc} />
                  </div>
                )}
              </FileDrop>
            </div>
          </section>
        </div>

        <aside className="editor__side">
          {/* ---------------- Status ---------------- */}
          <section className="panel">
            <h2>Status</h2>
            <div className="segmented" role="radiogroup" aria-label="Project status">
              {(Object.keys(STATUS_LABEL) as ProjectStatus[]).map((s) => (
                <label key={s} className={`seg ${status === s ? 'is-on' : ''}`}>
                  <input type="radio" name="status" value={s} checked={status === s} onChange={() => setStatus(s)} />
                  {STATUS_LABEL[s]}
                </label>
              ))}
            </div>
            <div className="two">
              <label className="afield">
                <span>
                  Start date <span className="optional">optional</span>
                </span>
                <input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
              </label>
              <label className="afield">
                <span>
                  Completion date <span className="optional">optional</span>
                </span>
                <input id="f-endDate" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} aria-invalid={!!errors.endDate} />
                {err('endDate')}
              </label>
            </div>
          </section>

          {/* ---------------- Links ---------------- */}
          <section className="panel">
            <h2>Links</h2>
            <label className="afield">
              <span>
                GitHub repository URL <span className="optional">optional</span>
              </span>
              <input id="f-githubUrl" type="url" value={githubUrl} placeholder="https://github.com/…" onChange={(e) => setGithubUrl(e.target.value)} aria-invalid={!!errors.githubUrl} />
              {err('githubUrl')}
            </label>
            <label className="afield">
              <span>
                Live demo URL <span className="optional">optional</span>
              </span>
              <input id="f-liveUrl" type="url" value={liveUrl} placeholder="https://…" onChange={(e) => setLiveUrl(e.target.value)} aria-invalid={!!errors.liveUrl} />
              {err('liveUrl')}
            </label>
          </section>

          {/* ---------------- Visibility ---------------- */}
          <section className="panel">
            <h2>Visibility</h2>
            <label className="switch">
              <input type="checkbox" checked={featured} onChange={(e) => setFeatured(e.target.checked)} />
              <span className="switch__track" aria-hidden="true" />
              <span>
                <strong>Featured project</strong>
                <small>Shown first, with a highlight.</small>
              </span>
            </label>
            <label className="switch">
              <input type="checkbox" checked={hidden} onChange={(e) => setHidden(e.target.checked)} />
              <span className="switch__track" aria-hidden="true" />
              <span>
                <strong>Hide from the portfolio</strong>
                <small>Keeps it published but out of sight.</small>
              </span>
            </label>
          </section>
        </aside>
      </div>

      <footer className="editor__foot">
        <button type="button" className="abtn abtn--ghost" onClick={cancel} disabled={busy}>
          Cancel
        </button>
        <span className="editor__spacer" />
        {busy && <span className="muted saving">Uploading &amp; saving…</span>}
        <button type="button" className="abtn abtn--ghost" onClick={() => save(false)} disabled={busy}>
          {saving === 'draft' && <Loader2 size={16} className="spin" aria-hidden="true" />} Save as draft
        </button>
        <button type="submit" className="abtn abtn--primary" disabled={busy}>
          {saving === 'publish' && <Loader2 size={16} className="spin" aria-hidden="true" />} Publish
        </button>
      </footer>
    </form>
  );
}

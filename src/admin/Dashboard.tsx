import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  EyeOff,
  FolderKanban,
  GripVertical,
  Inbox,
  LogOut,
  Pencil,
  Plus,
  Rocket,
  Search,
  Star,
  Trash2,
} from 'lucide-react';
import { getSupabase, mediaUrl } from '../lib/supabase';
import { STATUS_LABEL, type ProjectRow, type ProjectStatus } from '../lib/projects';
import { ProjectEditor } from './ProjectEditor';
import { Messages } from './Messages';
import { removeProjectFolder } from './upload';
import { useToast } from './Toast';

type SortKey = 'manual' | 'newest' | 'oldest' | 'title' | 'start';
type Visibility = 'all' | 'published' | 'draft' | 'hidden' | 'featured';

function StatCard({ label, value, icon: Icon, tone }: { label: string; value: number; icon: typeof Clock; tone?: string }) {
  return (
    <div className={`stat-card ${tone ? `stat-card--${tone}` : ''}`}>
      <Icon size={20} aria-hidden="true" />
      <span className="stat-card__value">{value}</span>
      <span className="stat-card__label">{label}</span>
    </div>
  );
}

export function Dashboard({ email }: { email: string }) {
  const toast = useToast();
  const sb = getSupabase()!;
  const [tab, setTab] = useState<'projects' | 'messages'>('projects');
  const [rows, setRows] = useState<ProjectRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ProjectRow | 'new' | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'all' | ProjectStatus>('all');
  const [vis, setVis] = useState<Visibility>('all');
  const [cat, setCat] = useState('all');
  const [sort, setSort] = useState<SortKey>('manual');
  const [dragId, setDragId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<ProjectRow | null>(null);
  const [unread, setUnread] = useState(0);

  const load = useCallback(async () => {
    setLoading(true);
    const { data, error } = await sb.from('projects').select('*').order('sort_order').order('created_at', { ascending: false });
    setLoading(false);
    if (error) return toast(`Couldn’t load projects: ${error.message}`, 'error');
    setRows(data as ProjectRow[]);
  }, [sb, toast]);

  useEffect(() => {
    load();
    sb.from('messages')
      .select('id', { count: 'exact', head: true })
      .eq('is_read', false)
      .then(({ count }) => setUnread(count ?? 0));
  }, [load, sb]);

  const stats = useMemo(
    () => ({
      total: rows.length,
      completed: rows.filter((r) => r.status === 'completed').length,
      progress: rows.filter((r) => r.status === 'in_progress').length,
      upcoming: rows.filter((r) => r.status === 'upcoming').length,
      published: rows.filter((r) => r.published && !r.hidden).length,
      drafts: rows.filter((r) => !r.published).length,
    }),
    [rows],
  );

  const categories = useMemo(() => Array.from(new Set(rows.map((r) => r.category).filter(Boolean))).sort(), [rows]);

  const filtering = q.trim() !== '' || status !== 'all' || vis !== 'all' || cat !== 'all';
  const canReorder = sort === 'manual' && !filtering;

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let list = rows.filter((r) => {
      if (status !== 'all' && r.status !== status) return false;
      if (cat !== 'all' && r.category !== cat) return false;
      if (vis === 'published' && !(r.published && !r.hidden)) return false;
      if (vis === 'draft' && r.published) return false;
      if (vis === 'hidden' && !r.hidden) return false;
      if (vis === 'featured' && !r.featured) return false;
      if (!needle) return true;
      return [r.title, r.short_description, r.category, ...r.languages, ...r.technologies].join(' ').toLowerCase().includes(needle);
    });
    const by: Record<SortKey, (a: ProjectRow, b: ProjectRow) => number> = {
      manual: (a, b) => a.sort_order - b.sort_order,
      newest: (a, b) => b.created_at.localeCompare(a.created_at),
      oldest: (a, b) => a.created_at.localeCompare(b.created_at),
      title: (a, b) => a.title.localeCompare(b.title),
      start: (a, b) => (b.start_date ?? '').localeCompare(a.start_date ?? ''),
    };
    list = [...list].sort(by[sort]);
    return list;
  }, [rows, q, status, vis, cat, sort]);

  /* ---------------------------------------------------------- mutations */
  const patch = async (row: ProjectRow, changes: Partial<ProjectRow>, msg: string) => {
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, ...changes } : r)));
    const { error } = await sb.from('projects').update(changes).eq('id', row.id);
    if (error) {
      setRows((rs) => rs.map((r) => (r.id === row.id ? row : r)));
      toast(`Couldn’t update: ${error.message}`, 'error');
    } else toast(msg);
  };

  const saveOrder = async (ordered: ProjectRow[]) => {
    const withOrder = ordered.map((r, i) => ({ ...r, sort_order: i + 1 }));
    const before = rows;
    setRows(withOrder);
    const { error } = await sb.rpc('reorder_projects', { ids: withOrder.map((r) => r.id) });
    if (error) {
      setRows(before);
      toast(`Couldn’t save the new order: ${error.message}`, 'error');
    } else toast('Order saved.');
  };

  const move = (id: string, delta: number) => {
    const list = [...rows].sort((a, b) => a.sort_order - b.sort_order);
    const i = list.findIndex((r) => r.id === id);
    const j = i + delta;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    saveOrder(list);
  };

  const dropOn = (targetId: string) => {
    if (!dragId || dragId === targetId) return;
    const list = [...rows].sort((a, b) => a.sort_order - b.sort_order);
    const from = list.findIndex((r) => r.id === dragId);
    const to = list.findIndex((r) => r.id === targetId);
    const [item] = list.splice(from, 1);
    list.splice(to, 0, item);
    setDragId(null);
    saveOrder(list);
  };

  const doDelete = async (row: ProjectRow) => {
    setConfirmDelete(null);
    const { error } = await sb.from('projects').delete().eq('id', row.id);
    if (error) return toast(`Couldn’t delete: ${error.message}`, 'error');
    await removeProjectFolder(row.id).catch(() => {});
    setRows((rs) => rs.filter((r) => r.id !== row.id));
    toast(`Deleted “${row.title}”.`);
  };

  const nextTopOrder = rows.length ? Math.min(...rows.map((r) => r.sort_order)) - 1 : 1;

  if (editing) {
    return (
      <div className="admin">
        <main className="admin__main admin__main--full">
          <ProjectEditor
            project={editing === 'new' ? null : editing}
            nextTopOrder={nextTopOrder}
            categories={categories}
            onClose={() => setEditing(null)}
            onSaved={(row) => {
              setRows((rs) => (rs.some((r) => r.id === row.id) ? rs.map((r) => (r.id === row.id ? row : r)) : [row, ...rs]));
              setEditing(null);
            }}
          />
        </main>
      </div>
    );
  }

  return (
    <div className="admin">
      <aside className="admin__side">
        <div className="admin__brand">
          <span className="brand-mark">TT</span>
          <span>Portfolio Admin</span>
        </div>
        <nav className="admin__nav" aria-label="Dashboard">
          <button type="button" className={tab === 'projects' ? 'is-active' : ''} onClick={() => setTab('projects')}>
            <FolderKanban size={18} aria-hidden="true" /> Projects
          </button>
          <button type="button" className={tab === 'messages' ? 'is-active' : ''} onClick={() => setTab('messages')}>
            <Inbox size={18} aria-hidden="true" /> Messages {unread > 0 && <span className="badge">{unread}</span>}
          </button>
          <a href="./" target="_blank" rel="noopener noreferrer">
            <ExternalLink size={18} aria-hidden="true" /> View portfolio
          </a>
        </nav>
        <div className="admin__user">
          <span className="muted" title={email}>
            {email}
          </span>
          <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => sb.auth.signOut()}>
            <LogOut size={16} aria-hidden="true" /> Sign out
          </button>
        </div>
      </aside>

      <main className="admin__main">
        {tab === 'messages' ? (
          <Messages onUnreadChange={setUnread} />
        ) : (
          <>
            <header className="admin__head">
              <div>
                <p className="eyebrow">Dashboard</p>
                <h1>Projects</h1>
              </div>
              <button type="button" className="abtn abtn--primary" onClick={() => setEditing('new')}>
                <Plus size={18} aria-hidden="true" /> Add project
              </button>
            </header>

            <section className="stats-row" aria-label="Project statistics">
              <StatCard label="Total projects" value={stats.total} icon={FolderKanban} tone="main" />
              <StatCard label="Completed" value={stats.completed} icon={CheckCircle2} />
              <StatCard label="In progress" value={stats.progress} icon={Clock} />
              <StatCard label="Upcoming" value={stats.upcoming} icon={Rocket} />
              <StatCard label="Live on site" value={stats.published} icon={Eye} />
              <StatCard label="Drafts" value={stats.drafts} icon={Pencil} />
            </section>

            <section className="toolbar" aria-label="Search and filter">
              <label className="search">
                <Search size={16} aria-hidden="true" />
                <input type="search" placeholder="Search title, tech, category…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search projects" />
              </label>
              <select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Filter by status">
                <option value="all">All statuses</option>
                {(Object.keys(STATUS_LABEL) as ProjectStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {STATUS_LABEL[s]}
                  </option>
                ))}
              </select>
              <select value={vis} onChange={(e) => setVis(e.target.value as Visibility)} aria-label="Filter by visibility">
                <option value="all">All visibility</option>
                <option value="published">Live on site</option>
                <option value="draft">Drafts</option>
                <option value="hidden">Hidden</option>
                <option value="featured">Featured</option>
              </select>
              <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Filter by category">
                <option value="all">All categories</option>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <select value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort projects">
                <option value="manual">Sort: Portfolio order</option>
                <option value="newest">Sort: Newest first</option>
                <option value="oldest">Sort: Oldest first</option>
                <option value="title">Sort: Title A–Z</option>
                <option value="start">Sort: Start date</option>
              </select>
            </section>
            <p className="hint">
              {canReorder
                ? 'Drag rows (or use the arrows) to set the order visitors see. Featured projects always appear first.'
                : 'Reordering is available in “Portfolio order” with no search or filters.'}
            </p>

            {loading ? (
              <div className="spinner" role="status" aria-label="Loading projects" />
            ) : shown.length === 0 ? (
              <div className="empty">
                <FolderKanban size={30} aria-hidden="true" />
                <p>{rows.length ? 'No projects match these filters.' : 'No projects yet. Add your first one.'}</p>
                {!rows.length && (
                  <button type="button" className="abtn abtn--primary" onClick={() => setEditing('new')}>
                    <Plus size={18} aria-hidden="true" /> Add project
                  </button>
                )}
              </div>
            ) : (
              <ul className="plist">
                {shown.map((r, i) => {
                  const thumb = mediaUrl(r.thumbnail_path);
                  return (
                    <li
                      key={r.id}
                      className={`prow ${dragId === r.id ? 'is-dragging' : ''} ${!r.published ? 'is-draft' : ''}`}
                      draggable={canReorder}
                      onDragStart={() => setDragId(r.id)}
                      onDragEnd={() => setDragId(null)}
                      onDragOver={(e) => canReorder && e.preventDefault()}
                      onDrop={() => dropOn(r.id)}
                    >
                      {canReorder && (
                        <span className="prow__grip" aria-hidden="true">
                          <GripVertical size={18} />
                        </span>
                      )}
                      <div className="prow__thumb">{thumb ? <img src={thumb} alt="" loading="lazy" /> : <span>{r.title.slice(0, 2).toUpperCase()}</span>}</div>
                      <div className="prow__info">
                        <p className="prow__title">
                          {r.title}
                          {r.featured && <Star size={14} className="accent" aria-label="Featured" />}
                        </p>
                        <p className="prow__meta">
                          <span className={`pill pill--${r.status}`}>{STATUS_LABEL[r.status]}</span>
                          <span className={`pill ${r.published ? (r.hidden ? 'pill--hidden' : 'pill--live') : 'pill--draft'}`}>
                            {r.published ? (r.hidden ? 'Hidden' : 'Live') : 'Draft'}
                          </span>
                          {r.category && <span>{r.category}</span>}
                          {r.zip_path && <span>{r.zip_public ? 'ZIP public' : 'ZIP private'}</span>}
                        </p>
                      </div>
                      <div className="prow__actions">
                        {canReorder && (
                          <>
                            <button type="button" className="iconbtn" onClick={() => move(r.id, -1)} disabled={i === 0} aria-label={`Move ${r.title} up`}>
                              <ArrowUp size={16} aria-hidden="true" />
                            </button>
                            <button type="button" className="iconbtn" onClick={() => move(r.id, 1)} disabled={i === shown.length - 1} aria-label={`Move ${r.title} down`}>
                              <ArrowDown size={16} aria-hidden="true" />
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          className={`iconbtn ${r.featured ? 'is-on' : ''}`}
                          onClick={() => patch(r, { featured: !r.featured }, r.featured ? 'No longer featured.' : 'Marked as featured.')}
                          aria-pressed={r.featured}
                          aria-label={r.featured ? `Unfeature ${r.title}` : `Feature ${r.title}`}
                          title={r.featured ? 'Unfeature' : 'Feature'}
                        >
                          <Star size={16} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className={`iconbtn ${r.hidden ? 'is-on' : ''}`}
                          onClick={() => patch(r, { hidden: !r.hidden }, r.hidden ? 'Visible on the portfolio.' : 'Hidden from the portfolio.')}
                          aria-pressed={r.hidden}
                          aria-label={r.hidden ? `Show ${r.title}` : `Hide ${r.title}`}
                          title={r.hidden ? 'Show' : 'Hide'}
                        >
                          {r.hidden ? <EyeOff size={16} aria-hidden="true" /> : <Eye size={16} aria-hidden="true" />}
                        </button>
                        <button
                          type="button"
                          className="abtn abtn--ghost abtn--sm"
                          onClick={() => patch(r, { published: !r.published }, r.published ? 'Moved to drafts.' : 'Published.')}
                        >
                          {r.published ? 'Unpublish' : 'Publish'}
                        </button>
                        <button type="button" className="iconbtn" onClick={() => setEditing(r)} aria-label={`Edit ${r.title}`} title="Edit">
                          <Pencil size={16} aria-hidden="true" />
                        </button>
                        <button type="button" className="iconbtn iconbtn--danger" onClick={() => setConfirmDelete(r)} aria-label={`Delete ${r.title}`} title="Delete">
                          <Trash2 size={16} aria-hidden="true" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </>
        )}
      </main>

      {confirmDelete && (
        <div className="confirm" role="alertdialog" aria-modal="true" aria-labelledby="confirm-title">
          <div className="confirm__card">
            <h2 id="confirm-title">Delete “{confirmDelete.title}”?</h2>
            <p className="muted">This removes the project and all of its uploaded files. It can’t be undone. To take it off the site temporarily, hide it or unpublish it instead.</p>
            <div className="confirm__actions">
              <button type="button" className="abtn abtn--ghost" autoFocus onClick={() => setConfirmDelete(null)}>
                Keep it
              </button>
              <button type="button" className="abtn abtn--danger" onClick={() => doDelete(confirmDelete)}>
                <Trash2 size={16} aria-hidden="true" /> Delete permanently
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

import { useEffect, useState } from 'react';
import { fallbackProjects, fetchPublishedProjects, type PublicProject } from '../lib/projects';

/** Published projects from Supabase, or the portfolio.ts list as a fallback. */
export function useProjects() {
  const [projects, setProjects] = useState<PublicProject[]>(() => fallbackProjects());
  const [source, setSource] = useState<'fallback' | 'database'>('fallback');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;
    fetchPublishedProjects()
      .then((rows) => {
        if (!alive) return;
        if (rows && rows.length) {
          setProjects(rows);
          setSource('database');
        }
      })
      .catch(() => {})
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, []);

  return { projects, source, loading };
}

import { createClient, type SupabaseClient } from '@supabase/supabase-js';

/* Supabase is optional: without the two env vars the public site falls back
   to the projects in src/content/portfolio.ts and the admin page explains how
   to connect. Only the public anon/publishable key is ever used in the browser. */

export const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL ?? '').replace(/\/+$/, '');
export const SUPABASE_ANON_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY ?? '';

export const isSupabaseConfigured = /^https:\/\/.+/.test(SUPABASE_URL) && SUPABASE_ANON_KEY.length > 20;

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  if (!client) {
    client = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: 'tt-portfolio-auth' },
    });
  }
  return client;
}

export const MEDIA_BUCKET = 'project-media';
export const ZIP_BUCKET = 'project-zips';

/** Public URL for a file in the media bucket, or the value itself if it is already a URL. */
export function mediaUrl(pathOrUrl: string | null | undefined): string | undefined {
  if (!pathOrUrl) return undefined;
  if (/^https?:\/\//i.test(pathOrUrl)) return pathOrUrl;
  if (!isSupabaseConfigured) return undefined;
  const encoded = pathOrUrl.split('/').map(encodeURIComponent).join('/');
  return `${SUPABASE_URL}/storage/v1/object/public/${MEDIA_BUCKET}/${encoded}`;
}

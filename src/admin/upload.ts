import { getSupabase, MEDIA_BUCKET, SUPABASE_ANON_KEY, SUPABASE_URL, ZIP_BUCKET } from '../lib/supabase';

/* File validation and uploads for the dashboard.
   Every file is checked by extension, browser MIME type AND its first bytes
   ("magic number"), so a renamed file can't slip through. ZIPs are stored in
   a private bucket and are never opened, extracted or executed. */

export type FileKind = 'image' | 'video' | 'pdf' | 'zip';

const MB = 1024 * 1024;

export const RULES: Record<FileKind, { label: string; maxBytes: number; exts: string[]; accept: string }> = {
  image: { label: 'JPG, PNG, WebP, GIF or AVIF up to 5 MB', maxBytes: 5 * MB, exts: ['jpg', 'jpeg', 'png', 'webp', 'gif', 'avif'], accept: 'image/jpeg,image/png,image/webp,image/gif,image/avif' },
  video: { label: 'MP4 or WebM up to 50 MB', maxBytes: 50 * MB, exts: ['mp4', 'webm'], accept: 'video/mp4,video/webm' },
  pdf: { label: 'PDF up to 20 MB', maxBytes: 20 * MB, exts: ['pdf'], accept: 'application/pdf,.pdf' },
  zip: { label: 'ZIP up to 50 MB', maxBytes: 50 * MB, exts: ['zip'], accept: '.zip,application/zip,application/x-zip-compressed' },
};

const ext = (name: string) => name.split('.').pop()?.toLowerCase() ?? '';

async function head(file: File, n = 16) {
  return new Uint8Array(await file.slice(0, n).arrayBuffer());
}

function startsWith(b: Uint8Array, sig: number[], offset = 0) {
  return sig.every((v, i) => b[offset + i] === v);
}

function sniff(b: Uint8Array): string | null {
  if (startsWith(b, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47])) return 'image/png';
  if (startsWith(b, [0x47, 0x49, 0x46, 0x38])) return 'image/gif';
  if (startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)) return 'image/webp';
  if (startsWith(b, [0x66, 0x74, 0x79, 0x70], 4)) {
    const brand = String.fromCharCode(...b.slice(8, 12));
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
    return 'video/mp4';
  }
  if (startsWith(b, [0x1a, 0x45, 0xdf, 0xa3])) return 'video/webm';
  if (startsWith(b, [0x25, 0x50, 0x44, 0x46])) return 'application/pdf';
  if (startsWith(b, [0x50, 0x4b, 0x03, 0x04]) || startsWith(b, [0x50, 0x4b, 0x05, 0x06])) return 'application/zip';
  return null;
}

/** Returns the safe content type to store the file as, or throws a readable error. */
export async function validateFile(file: File, kind: FileKind): Promise<string> {
  const rule = RULES[kind];
  if (!rule.exts.includes(ext(file.name))) throw new Error(`“${file.name}” isn’t an accepted file. Use ${rule.label}.`);
  if (file.size === 0) throw new Error(`“${file.name}” is empty.`);
  if (file.size > rule.maxBytes) throw new Error(`“${file.name}” is ${(file.size / MB).toFixed(1)} MB. The limit is ${rule.maxBytes / MB} MB.`);
  const type = sniff(await head(file));
  const ok =
    (kind === 'image' && type?.startsWith('image/')) ||
    (kind === 'video' && (type === 'video/mp4' || type === 'video/webm')) ||
    (kind === 'pdf' && type === 'application/pdf') ||
    (kind === 'zip' && type === 'application/zip');
  if (!ok || !type) throw new Error(`“${file.name}” doesn’t look like a real ${kind.toUpperCase()} file.`);
  return type;
}

export function safeName(name: string) {
  const e = ext(name);
  const base = name
    .slice(0, name.length - e.length - 1)
    .normalize('NFKD')
    .replace(/[^\w-]+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60)
    .toLowerCase();
  return `${base || 'file'}.${e}`;
}

export function bucketFor(kind: FileKind) {
  return kind === 'zip' ? ZIP_BUCKET : MEDIA_BUCKET;
}

export function buildPath(projectId: string, slot: string, file: File) {
  const stamp = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  return `projects/${projectId}/${slot}-${stamp}-${safeName(file.name)}`;
}

/** Upload with real progress events (XHR), straight to Supabase Storage. */
export async function uploadWithProgress(opts: {
  file: File;
  kind: FileKind;
  path: string;
  contentType: string;
  onProgress: (fraction: number) => void;
  signal?: AbortSignal;
}): Promise<string> {
  const sb = getSupabase();
  if (!sb) throw new Error('Supabase is not configured.');
  const { data } = await sb.auth.getSession();
  const token = data.session?.access_token;
  if (!token) throw new Error('Your session has expired. Please sign in again.');

  const bucket = bucketFor(opts.kind);
  const encoded = opts.path.split('/').map(encodeURIComponent).join('/');
  const url = `${SUPABASE_URL}/storage/v1/object/${bucket}/${encoded}`;

  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    xhr.setRequestHeader('Authorization', `Bearer ${token}`);
    xhr.setRequestHeader('apikey', SUPABASE_ANON_KEY);
    xhr.setRequestHeader('Content-Type', opts.contentType);
    xhr.setRequestHeader('x-upsert', 'false');
    xhr.setRequestHeader('cache-control', 'max-age=31536000');
    xhr.upload.onprogress = (e) => e.lengthComputable && opts.onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        opts.onProgress(1);
        resolve();
      } else {
        let msg = `Upload failed (${xhr.status}).`;
        try {
          const body = JSON.parse(xhr.responseText);
          msg = body.message || body.error || msg;
        } catch {
          /* keep default */
        }
        reject(new Error(msg));
      }
    };
    xhr.onerror = () => reject(new Error('Network error while uploading.'));
    xhr.onabort = () => reject(new Error('Upload cancelled.'));
    opts.signal?.addEventListener('abort', () => xhr.abort());
    xhr.send(opts.file);
  });
  return opts.path;
}

const isStoragePath = (p: string | null | undefined): p is string => !!p && !/^https?:\/\//i.test(p);

/** Best-effort removal of stored files (ignores external URLs). */
export async function removeFiles(paths: { kind: FileKind; path: string | null | undefined }[]) {
  const sb = getSupabase();
  if (!sb) return;
  const byBucket = new Map<string, string[]>();
  for (const { kind, path } of paths) {
    if (!isStoragePath(path)) continue;
    const b = bucketFor(kind);
    byBucket.set(b, [...(byBucket.get(b) ?? []), path]);
  }
  await Promise.all(Array.from(byBucket, ([bucket, list]) => sb.storage.from(bucket).remove(list)));
}

/** Remove every file stored for a project (both buckets). */
export async function removeProjectFolder(projectId: string) {
  const sb = getSupabase();
  if (!sb) return;
  for (const bucket of [MEDIA_BUCKET, ZIP_BUCKET]) {
    const { data } = await sb.storage.from(bucket).list(`projects/${projectId}`, { limit: 1000 });
    if (data?.length) await sb.storage.from(bucket).remove(data.map((f) => `projects/${projectId}/${f.name}`));
  }
}

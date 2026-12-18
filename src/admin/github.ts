/* Read public information about a GitHub repository (no token needed).
   Unauthenticated GitHub API calls are limited to 60 an hour per visitor IP. */

export interface GithubImport {
  title: string;
  shortDescription: string;
  fullDescription: string;
  languages: string[];
  technologies: string[];
  githubUrl: string;
  liveUrl: string;
  startDate: string;
  endDate: string;
  previewImage: string;
  meta: Record<string, unknown>;
}

export function parseRepo(input: string): { owner: string; repo: string } | null {
  const s = input.trim();
  const short = s.match(/^([\w.-]+)\/([\w.-]+)$/);
  if (short) return { owner: short[1], repo: short[2].replace(/\.git$/, '') };
  try {
    const u = new URL(s.startsWith('http') ? s : `https://${s}`);
    if (!/^(www\.)?github\.com$/i.test(u.hostname)) return null;
    const [owner, repo] = u.pathname.split('/').filter(Boolean);
    if (!owner || !repo) return null;
    return { owner, repo: repo.replace(/\.git$/, '') };
  } catch {
    return null;
  }
}

// GitHub topics are lowercase-hyphenated; map common ones to their real names.
const TOPIC_NAMES: Record<string, string> = {
  csharp: 'C#', 'c-sharp': 'C#', cpp: 'C++', dotnet: '.NET', 'dotnet-core': '.NET', 'asp-net': 'ASP.NET', aspnet: 'ASP.NET',
  'sql-server': 'SQL Server', sqlserver: 'SQL Server', mssql: 'SQL Server', mysql: 'MySQL', postgresql: 'PostgreSQL',
  sqlite: 'SQLite', mongodb: 'MongoDB', javascript: 'JavaScript', typescript: 'TypeScript', nodejs: 'Node.js',
  'node-js': 'Node.js', reactjs: 'React', react: 'React', nextjs: 'Next.js', vuejs: 'Vue', threejs: 'Three.js',
  html: 'HTML', html5: 'HTML', css: 'CSS', css3: 'CSS', php: 'PHP', winforms: 'WinForms', wpf: 'WPF', tkinter: 'Tkinter',
  'tailwindcss': 'Tailwind CSS', supabase: 'Supabase', firebase: 'Firebase', api: 'API', 'rest-api': 'REST API',
  ai: 'AI', ml: 'ML', 'machine-learning': 'Machine Learning', iot: 'IoT', ui: 'UI', ux: 'UX', gsap: 'GSAP', webgl: 'WebGL',
};

const prettify = (s: string) =>
  s
    .replace(/[-_]+/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

/** Turn a README into readable plain text for the full description. */
export function cleanReadme(md: string) {
  return md
    .replace(/\r\n/g, '\n')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '') // linked badges
    .replace(/!\[[^\]]*\]\([^)]*\)/g, '') // images
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // links → text
    .replace(/^\s*#{1,6}\s+/gm, '# ')
    .replace(/^\s*[*+]\s+/gm, '- ')
    .replace(/(\*\*|__)(.*?)\1/g, '$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/^\s*[-=]{3,}\s*$/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, 8000);
}

async function gh<T>(path: string, accept = 'application/vnd.github+json'): Promise<T> {
  const res = await fetch(`https://api.github.com${path}`, { headers: { Accept: accept } });
  if (res.status === 404) throw new Error('Repository not found. Is it public?');
  if (res.status === 403 || res.status === 429) throw new Error('GitHub’s hourly limit was reached. Try again later, or fill the fields in by hand.');
  if (!res.ok) throw new Error(`GitHub returned ${res.status}.`);
  return (accept.includes('raw') ? res.text() : res.json()) as Promise<T>;
}

export async function importFromGithub(input: string): Promise<GithubImport> {
  const parsed = parseRepo(input);
  if (!parsed) throw new Error('Paste a repository link like https://github.com/user/repo');
  const { owner, repo } = parsed;
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  const info = await gh<{
    name: string;
    description: string | null;
    homepage: string | null;
    html_url: string;
    topics?: string[];
    language: string | null;
    created_at: string;
    pushed_at: string;
    archived: boolean;
    stargazers_count: number;
    forks_count: number;
    default_branch: string;
    license: { spdx_id?: string } | null;
  }>(base);

  const [langs, readme] = await Promise.all([
    gh<Record<string, number>>(`${base}/languages`).catch(() => ({}) as Record<string, number>),
    gh<string>(`${base}/readme`, 'application/vnd.github.raw+json').catch(() => ''),
  ]);

  const languages = Object.entries(langs)
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name)
    .slice(0, 8);
  if (!languages.length && info.language) languages.push(info.language);

  return {
    title: prettify(info.name),
    shortDescription: (info.description ?? '').slice(0, 400),
    fullDescription: readme ? cleanReadme(readme) : '',
    languages,
    technologies: (info.topics ?? []).map((t) => TOPIC_NAMES[t.toLowerCase()] ?? prettify(t)).slice(0, 15),
    githubUrl: info.html_url,
    liveUrl: info.homepage && /^https?:\/\//.test(info.homepage) ? info.homepage : '',
    startDate: info.created_at?.slice(0, 10) ?? '',
    endDate: info.archived ? info.pushed_at?.slice(0, 10) ?? '' : '',
    previewImage: `https://opengraph.githubassets.com/1/${owner}/${repo}`,
    meta: {
      stars: info.stargazers_count,
      forks: info.forks_count,
      license: info.license?.spdx_id ?? null,
      default_branch: info.default_branch,
      pushed_at: info.pushed_at,
      imported_at: new Date().toISOString(),
    },
  };
}

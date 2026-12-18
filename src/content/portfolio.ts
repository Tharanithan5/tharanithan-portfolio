/* ==========================================================================
   PORTFOLIO CONTENT — edit this one file to change everything on the site.
   --------------------------------------------------------------------------
   Source of the real details below: your CV (Tharmaraththinam_Tharanithan_CV).
   Anything in [square brackets] or marked `placeholder: true` is sample
   content waiting for you. The site labels placeholders on screen so nothing
   is mistaken for a real achievement.

   Images & files live in /public. Paths here are relative (no leading "/"),
   so the site works from any folder or sub-path when deployed.
   ========================================================================== */

export type SkillIcon =
  | 'code'
  | 'database'
  | 'tools'
  | 'process'
  | 'network'
  | 'design'
  | 'ai'
  | 'people';

export interface SkillGroup {
  title: string;
  icon: SkillIcon;
  items: string[];
}

export interface ProjectMedia {
  type: 'image' | 'video';
  src: string;
  /** Poster frame shown before a video is played (recommended for videos). */
  poster?: string;
  /** Describe the image/video for screen-reader users. */
  alt: string;
}

export interface ProjectLink {
  label: string;
  href: string;
}

export interface Project {
  title: string;
  /** Short context line, e.g. "Coursework · 2026" */
  meta: string;
  description: string;
  contribution: string;
  tools: string[];
  links?: ProjectLink[];
  /** Leave out to show a designed "add a preview" panel instead. */
  media?: ProjectMedia;
  /** true = sample entry; shows a visible "Placeholder" tag. */
  placeholder?: boolean;
}

export interface TimelineEntry {
  title: string;
  org: string;
  period: string;
  detail?: string;
  current?: boolean;
}

export const portfolio = {
  /* ---------- Identity ---------- */
  fullName: 'Tharmaraththinam Tharanithan',
  shortName: 'Tharanithan', // used in the hero greeting and nav logo
  title: 'Software Engineering Student',
  initials: 'TT', // shown in the loading animation
  // Rotating titles in the hero. Keep them true to your CV.
  roles: ['Software Engineering Student', 'Aspiring Software Developer', 'Python · C# · SQL Server', 'Web Development & Design'],
  location: 'Trincomalee District, Sri Lanka',
  // Short line under your name in the hero. Leave '' to hide it.
  intro: '',

  /* ---------- Portrait ----------
     Replace public/images/portrait.webp with your own photo (a transparent
     cut-out PNG/WebP looks best). Set `src: ''` to show a labelled placeholder.
     `crop` chooses which part of the photo fills the hero frame, as fractions
     of the image (0–1). It only crops — your photo is never stretched. */
  portrait: {
    src: 'images/portrait.webp',
    alt: 'Portrait of Tharmaraththinam Tharanithan in a black suit and white shirt',
    crop: { x: 0.2, y: 0.0, width: 0.6, height: 0.56 },
    // Head area of the photo (same fractions). The 3D avatar turns this layer a
    // few degrees toward the cursor. Remove it to keep the photo as one layer.
    head: { x: 0.385, y: 0.015, width: 0.2, height: 0.165 },
    // Pupil centres and eye size (fractions of the photo). Used by the 3D
    // avatar for cursor-following eyes and natural blinking. Remove to turn off.
    eyes: { left: { x: 0.4591, y: 0.0993 }, right: { x: 0.508, y: 0.0972 }, radius: { x: 0.0105, y: 0.0036 } },
  },
  aboutPortrait: {
    src: 'images/portrait-about.webp',
    alt: 'Tharmaraththinam Tharanithan standing in a black suit, hand in pocket',
    // Zoom/position inside the About card. For a photo that is already a
    // head-and-shoulders crop, use { width: '100%', left: '0%', top: '0%' }.
    framing: { width: '160%', left: '-49%', top: '5%' },
  },

  /* ---------- About ---------- */
  about: {
    bio: [
      'I’m a software engineering student at ESOFT Metro Campus, where I also completed a Diploma in Information Technology in 2026.',
      'My foundations are in Python, C#, HTML, database management with Microsoft SQL Server, and Cisco networking. I plan work using the Software Development Life Cycle and map ideas out in Draw.io before I write code.',
    ],
    careerFocus:
      'Seeking an internship or entry-level opportunity in software development or IT, where I can apply what I’ve learned and keep building practical skills.',
    // Not in your CV yet — replace with your own, or set to [] to hide.
    interests: ['[Interest 1]', '[Interest 2]', '[Interest 3]'],
    languages: [
      { name: 'Tamil', level: 'Native or bilingual' },
      { name: 'English', level: 'Limited working' },
    ],
  },

  /* ---------- Skills (from CV, no ratings) ---------- */
  skills: [
    { title: 'Programming & Web', icon: 'code', items: ['Python', 'C#', 'HTML', 'CSS', 'JavaScript', 'PHP', 'Web development', 'Web design'] },
    {
      title: 'Databases',
      icon: 'database',
      items: ['Microsoft SQL Server', 'SQL Server Management Studio (SSMS)', 'Database management systems (DBMS)'],
    },
    { title: 'Development Tools', icon: 'tools', items: ['Visual Studio', 'Visual Studio Code', 'XAMPP Server', 'Draw.io'] },
    {
      title: 'Software Process',
      icon: 'process',
      items: ['Software Development Life Cycle (SDLC)', 'Computing project planning'],
    },
    {
      title: 'IT & Networking',
      icon: 'network',
      items: ['Cisco networking', 'Network security', 'Information security', 'Computer hardware', 'Sustainable IT'],
    },
    {
      title: 'Productivity & Design',
      icon: 'design',
      items: ['Microsoft Word', 'Excel', 'PowerPoint', 'Outlook', 'Canva'],
    },
    { title: 'AI Tools', icon: 'ai', items: ['Claude Code', 'ChatGPT for web development', 'Google Antigravity'] },
    {
      title: 'Professional',
      icon: 'people',
      items: ['Communication', 'Time management', 'Leadership', 'Team leadership'],
    },
  ] satisfies SkillGroup[],

  /* ---------- Selected work (fallback) ----------
     Once Supabase is connected (see README → "Admin dashboard"), the Projects
     section shows the projects you publish from /admin.html instead, and this
     list is only used if the database is unreachable or has no published projects.
     Images: put files in public/projects/ and use e.g. 'projects/my-shot.jpg'.
     Videos: { type: 'video', src: 'projects/reel.mp4', poster: 'projects/reel.jpg', alt: '…' }
     Videos never autoplay — visitors press play themselves. */
  projects: [
    {
      title: 'FoodieExpress Order Management System',
      meta: 'Coursework · Unit 1: Programming · 2026',
      description:
        'A desktop order management application for a food-ordering scenario, built with a Tkinter interface on top of a Microsoft SQL Server database.',
      contribution: '[Describe what you built — e.g. which screens, database tables and features were yours.]',
      tools: ['Python', 'Tkinter', 'Microsoft SQL Server'],
      // links: [{ label: 'View on GitHub', href: 'https://github.com/…' }],
      // media: { type: 'image', src: 'projects/foodieexpress.png', alt: 'FoodieExpress order screen' },
    },
    {
      title: '[Project title — e.g. a 3D animation short]',
      meta: '[Type · Year]',
      description: '[What the project is, who it was for, and what problem or idea it explores. Two or three sentences.]',
      contribution: '[What you personally did — modelling, rigging, lighting, code, design…]',
      tools: ['[Tool]', '[Tool]'],
      // links: [{ label: 'Watch on YouTube', href: 'https://…' }],
      // media: { type: 'video', src: 'projects/reel.mp4', poster: 'projects/reel.jpg', alt: '…' },
      placeholder: true,
    },
    {
      title: '[Project title]',
      meta: '[Type · Year]',
      description: '[Short description of the project.]',
      contribution: '[Your role and contribution.]',
      tools: ['[Tool]', '[Tool]', '[Tool]'],
      placeholder: true,
    },
    {
      title: '[Project title]',
      meta: '[Type · Year]',
      description: '[Short description of the project.]',
      contribution: '[Your role and contribution.]',
      tools: ['[Tool]', '[Tool]'],
      placeholder: true,
    },
  ] satisfies Project[],

  /* ---------- Experience & education (from CV) ----------
     Add work experience when you have it; the Experience column hides while empty. */
  experience: [] as TimelineEntry[],
  education: [
    {
      title: 'Computer Software Engineering',
      org: 'ESOFT Metro Campus',
      period: '2026 – Present',
      current: true,
    },
    {
      title: 'Diploma in IT, Information Technology',
      org: 'ESOFT Metro Campus',
      period: 'Apr 2026 – Sep 2026',
    },
  ] satisfies TimelineEntry[],

  /* ---------- Contact ---------- */
  contact: {
    email: 'tharanithan.co@gmail.com',
    linkedin: 'https://www.linkedin.com/in/tharmaraththinam-tharanithan-9305b8427',
    // Add your GitHub profile URL to show a GitHub icon in the hero and contact sections.
    github: 'https://github.com/Tharanithan5',
    // Shown only if you set showPhone to true.
    phone: '0761285968',
    showPhone: false,
    // Set to '' to hide the download button.
    resume: 'resume/Tharmaraththinam_Tharanithan_CV.pdf',
  },
};

export type Portfolio = typeof portfolio;

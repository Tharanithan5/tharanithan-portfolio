# Tharanithan Portfolio

A personal portfolio built with React, TypeScript, Three.js / React Three Fiber, GSAP + ScrollTrigger, Lenis and Framer Motion, plus a **project management dashboard** (`/admin.html`) backed by **Supabase** (database, login and file storage).

- `index.html` → the public portfolio
- `admin.html` → your private dashboard for adding, editing, ordering, hiding and deleting projects

---

## 1. Run it locally

You need Node.js 18 or newer (https://nodejs.org).

```bash
npm install        # install dependencies (once)
npm run dev        # http://localhost:5173  and  http://localhost:5173/admin.html
npm run build      # production build → dist/
npm run preview    # preview the production build
```

The site works without Supabase: the Projects section then shows the projects in `src/content/portfolio.ts`, and the contact form opens the visitor's email app.

---

## 2. Connect Supabase (one time, about 10 minutes)

1. **Create a project** at https://supabase.com → *New project*. Pick a region near you and save the database password somewhere safe.
2. **Create the tables, security rules and storage buckets.** Open *SQL Editor → New query*, paste the whole of [`supabase/schema.sql`](supabase/schema.sql), and press **Run**. It is safe to run again later.
3. **Create your admin login.** *Authentication → Users → Add user → Create new user*. Enter your email and a strong password and tick **Auto Confirm User**.
4. **Make that user an admin.** Back in the SQL Editor run (with your email):

   ```sql
   insert into public.admins (user_id)
   select id from auth.users where email = 'you@example.com'
   on conflict do nothing;
   ```

5. **Turn off public sign-ups.** *Authentication → Sign In / Providers → Email*: switch off **Allow new users to sign up**. (Even if someone did sign up, they could not manage anything, because only users in `admins` have write access.)
6. **Add your keys to the site.** In *Project Settings → API* (or the *Connect* button) copy the **Project URL** and the **anon / publishable key**. Copy `.env.example` to `.env` and fill them in:

   ```bash
   VITE_SUPABASE_URL=https://xxxx.supabase.co
   VITE_SUPABASE_ANON_KEY=eyJ...   # or sb_publishable_...
   ```

   Restart `npm run dev`. On your host (Netlify, Vercel, Cloudflare Pages…) add the same two variables in its *Environment variables* settings and redeploy.

7. **Optional: password reset links.** *Authentication → URL Configuration*: set *Site URL* to your live site and add `https://your-site/admin.html` to *Redirect URLs*.

> **Never** put the `service_role` / secret key in `.env` or anywhere in this project. The anon key is designed to be public: row-level security in `schema.sql` decides what it can do.

---

## 3. Adding a project through the dashboard

1. Go to `https://your-site/admin.html` and sign in.
2. Click **Add project**.
3. *(Optional, fastest)* paste a public GitHub link into **Quick start from GitHub** and press **Import**. The title, description, README, languages, topics, website and dates fill in automatically. Edit anything you like.
4. Fill in or adjust the fields. Only **Title** and **Short description** are required.
5. Drag images into **Project thumbnail** and **Screenshots** (you'll see previews straight away). Add a **ZIP**, **demo video** (file or YouTube/Vimeo link) and **documentation PDF** if you have them.
6. Pick a **Status** (Completed / In Progress / Upcoming), dates, links, and whether it's **Featured** or **Hidden**.
7. Press **Publish** to put it live, or **Save as draft** to finish later. Upload progress bars show while files upload.

From the project list you can **search**, **filter** (status, visibility, category), **sort**, **drag to reorder** (or use the arrows), toggle **featured** ★ and **hidden** 👁, **publish/unpublish**, **edit**, and **delete** (removes its files too). To replace a file, open the project and drop a new one onto it; the old file is deleted when you save.

The **Messages** tab shows what visitors send through the contact form.

### What visitors see

Only projects that are **published and not hidden** appear, featured ones first, then in your dashboard order. Buttons appear only when the matching link or file exists: *View Project, Live Demo, View GitHub, Watch Demo, View Documentation, Download ZIP*.

### File rules and safety

| File | Types | Max size | Storage |
| --- | --- | --- | --- |
| Thumbnail, screenshots | JPG, PNG, WebP, GIF, AVIF | 5 MB each (12 screenshots) | public bucket `project-media` |
| Demo video | MP4, WebM | 50 MB | public bucket `project-media` |
| Documentation | PDF | 20 MB | public bucket `project-media` |
| Source ZIP | ZIP | 50 MB | **private** bucket `project-zips` |

- Files are checked by extension **and** by their actual bytes, so a renamed `.exe` is rejected. Supabase enforces the same type and size limits on the server.
- ZIP files are never opened, extracted or run. They are private by default; visitors can only download one if you tick **Let visitors download this ZIP**, and then they get a 60-second signed link.
- 50 MB is the largest single file on Supabase's free plan. For longer videos, upload to YouTube and paste the link.

---

## 4. Editing the rest of your content

Everything else is in **`src/content/portfolio.ts`**: name, rotating hero titles (`roles`), intro, portrait and crop, `head` area used by the 3D avatar, bio, skills, education, contact links (add your GitHub URL to `contact.github` to show the icon), and résumé path. Colours are tokens at the top of `src/styles/global.css`.

## 5. Motion and performance

- **Loader** draws your initials, then lifts away. **Lenis** smooth scrolling is synced with **GSAP ScrollTrigger** (scroll progress bar, split-text headings, parallax, image scaling, timeline line drawing, counters, section rules).
- **Hero avatar** (Three.js, lazy-loaded): your cut-out photo as layered planes. The body turns toward the cursor, the head layer turns a few degrees more, the torso breathes, everything floats and returns to rest when the cursor leaves; a pink rim light moves opposite the cursor; scrolling rotates the scene. The photo is drawn unlit, so your skin tone and face are never altered.
- **Custom cursor** with magnetic buttons, hover growth and "View Project" over cards. Off on touch screens.
- **Fallbacks:** reduced-motion users get no smooth scroll, loader or 3D; phones get fewer particles and a lower pixel ratio; no WebGL or Data Saver shows a layered 2.5D portrait instead. Rendering pauses when the hero is off screen.

## Project structure

```
index.html / admin.html        two pages, one build
supabase/schema.sql            tables, policies, buckets (run once)
src/content/portfolio.ts       your content
src/components/                public site sections, cursor, loader, motion helpers
src/components/projects/       3D project cards, filters, detail modal
src/three/HeroScene.tsx        3D avatar scene (lazy-loaded)
src/admin/                     dashboard: login, list, editor, uploads, GitHub import, messages
src/lib/                       Supabase client, project mapping, tech icons, motion setup
```

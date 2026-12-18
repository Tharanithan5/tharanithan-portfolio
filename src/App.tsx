import { useCallback, useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { Nav } from './components/Nav';
import { Hero } from './components/Hero';
import { About, Footer, Journey, Skills } from './components/Sections';
import { Contact } from './components/Contact';
import { Work } from './components/projects/Work';
import { Loader } from './components/Loader';
import { Cursor } from './components/Cursor';
import { SmoothScroll } from './components/SmoothScroll';
import { Background } from './components/Background';
import { SectionRule } from './components/Motion';
import { useProjects } from './hooks/useProjects';

export default function App() {
  const [introReady, setIntroReady] = useState(false);
  const onLoaded = useCallback(() => setIntroReady(true), []);
  const { projects, source } = useProjects();
  const realCount = projects.filter((p) => !p.placeholder).length;

  return (
    <MotionConfig reducedMotion="user">
      <Loader onDone={onLoaded} />
      <SmoothScroll />
      <Background />
      <Cursor />
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Nav />
      <main id="main" tabIndex={-1}>
        <Hero introReady={introReady} />
        <SectionRule />
        <About projectCount={realCount} />
        <Skills />
        <SectionRule />
        <Work projects={projects} source={source} />
        <Journey />
        <SectionRule />
        <Contact />
      </main>
      <Footer />
    </MotionConfig>
  );
}

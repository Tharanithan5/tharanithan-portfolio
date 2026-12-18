import { useEffect, useState } from 'react';
import { Menu, X } from 'lucide-react';
import { portfolio } from '../content/portfolio';
import { useActiveSection } from '../hooks/useActiveSection';
import { lockScroll } from '../lib/motion';

const LINKS = [
  { id: 'about', label: 'About' },
  { id: 'skills', label: 'Skills' },
  { id: 'work', label: 'Work' },
  { id: 'journey', label: 'Journey' },
  { id: 'contact', label: 'Contact' },
];
const IDS = LINKS.map((l) => l.id);

export function Nav() {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [hidden, setHidden] = useState(false);
  const active = useActiveSection(IDS);

  useEffect(() => {
    let last = window.scrollY;
    const on = () => {
      const y = window.scrollY;
      setScrolled(y > 24);
      // Tuck the bar away while reading downward, bring it back on any upward scroll.
      setHidden(y > 480 && y > last + 4);
      if (Math.abs(y - last) > 4) last = y;
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);

  useEffect(() => {
    lockScroll(open);
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const onResize = () => window.innerWidth > 760 && setOpen(false);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      lockScroll(false);
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [open]);

  return (
    <header className={`nav ${scrolled || open ? 'nav--solid' : ''} ${hidden && !open ? 'nav--hidden' : ''}`}>
      <div className="container nav__inner">
        <a className="nav__logo" href="#top" aria-label={`${portfolio.fullName} — back to top`} data-magnetic="0.25">
          <span className="nav__mark" aria-hidden="true">
            {portfolio.initials}
          </span>
          <span className="nav__name">{portfolio.shortName}</span>
        </a>
        <button
          className="nav__toggle"
          aria-expanded={open}
          aria-controls="nav-menu"
          aria-label={open ? 'Close menu' : 'Open menu'}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
        </button>
        <nav id="nav-menu" className={`nav__links ${open ? 'is-open' : ''}`} aria-label="Primary">
          {LINKS.map((l, i) => (
            <a
              key={l.id}
              href={`#${l.id}`}
              aria-current={active === l.id ? 'true' : undefined}
              onClick={() => setOpen(false)}
              style={{ ['--i' as string]: i }}
            >
              <span className="nav__num" aria-hidden="true">
                0{i + 1}
              </span>
              {l.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}

import { useRef, useState, type FormEvent } from 'react';
import { Check, Copy, Download, Linkedin, Mail, Send } from 'lucide-react';
import { portfolio } from '../content/portfolio';
import { getSupabase } from '../lib/supabase';
import { gsap, reducedMotion } from '../lib/motion';
import { SectionHeading } from './Sections';
import { Socials } from './Hero';
import { Stagger } from './Motion';

type Field = 'name' | 'email' | 'message';
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

function validate(v: Record<Field, string>) {
  const e: Partial<Record<Field, string>> = {};
  if (!v.name.trim()) e.name = 'Please enter your name.';
  if (!EMAIL_RE.test(v.email.trim())) e.email = 'Please enter a valid email address.';
  if (v.message.trim().length < 10) e.message = 'A few more words, please (10+ characters).';
  if (v.message.length > 5000) e.message = 'Please keep it under 5,000 characters.';
  return e;
}

function ContactForm() {
  const { contact } = portfolio;
  const [values, setValues] = useState<Record<Field, string>>({ name: '', email: '', message: '' });
  const [touched, setTouched] = useState<Partial<Record<Field, boolean>>>({});
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [errMsg, setErrMsg] = useState('');
  const formRef = useRef<HTMLFormElement>(null);
  const honeypot = useRef<HTMLInputElement>(null);
  const errors = validate(values);

  const set = (f: Field) => (e: { target: { value: string } }) => setValues((v) => ({ ...v, [f]: e.target.value }));

  const shake = () => {
    if (reducedMotion() || !formRef.current) return;
    gsap.fromTo(formRef.current.querySelectorAll('.field.is-invalid'), { x: -8 }, { x: 0, duration: 0.6, ease: 'elastic.out(1, 0.3)' });
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched({ name: true, email: true, message: true });
    if (Object.keys(errors).length) {
      requestAnimationFrame(shake);
      formRef.current?.querySelector<HTMLElement>('.field.is-invalid input, .field.is-invalid textarea')?.focus();
      return;
    }
    if (honeypot.current?.value) {
      setState('sent'); // quietly ignore bots
      return;
    }
    const sb = getSupabase();
    if (!sb) {
      // No backend connected: hand the message to the visitor's email app.
      const body = `${values.message}\n\n— ${values.name} (${values.email})`;
      window.location.href = `mailto:${contact.email}?subject=${encodeURIComponent(`Portfolio enquiry from ${values.name}`)}&body=${encodeURIComponent(body)}`;
      setState('sent');
      return;
    }
    setState('sending');
    const { error } = await sb.from('messages').insert({ name: values.name.trim(), email: values.email.trim(), message: values.message.trim() });
    if (error) {
      setErrMsg('Sorry, that didn’t send. Please email me directly instead.');
      setState('error');
      return;
    }
    setState('sent');
  };

  if (state === 'sent') {
    return (
      <div className="form-success" role="status">
        <svg viewBox="0 0 64 64" className="form-success__icon" aria-hidden="true">
          <circle cx="32" cy="32" r="29" />
          <path d="M19 33 L28 42 L46 23" />
        </svg>
        <h3>Thank you!</h3>
        <p className="muted">Your message is on its way. I’ll get back to you soon.</p>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => {
            setValues({ name: '', email: '', message: '' });
            setTouched({});
            setState('idle');
          }}
        >
          Send another
        </button>
      </div>
    );
  }

  const fieldClass = (f: Field) => `field ${values[f] ? 'has-value' : ''} ${touched[f] && errors[f] ? 'is-invalid' : ''} ${touched[f] && !errors[f] ? 'is-valid' : ''}`;

  return (
    <form className="contact-form" ref={formRef} onSubmit={submit} noValidate>
      <div className={fieldClass('name')}>
        <input id="cf-name" name="name" autoComplete="name" value={values.name} onChange={set('name')} onBlur={() => setTouched((t) => ({ ...t, name: true }))} aria-invalid={!!(touched.name && errors.name)} aria-describedby="cf-name-err" maxLength={120} placeholder=" " />
        <label htmlFor="cf-name">Your name</label>
        <span className="field__line" aria-hidden="true" />
        <p className="field__error" id="cf-name-err">{touched.name ? errors.name : ''}</p>
      </div>
      <div className={fieldClass('email')}>
        <input id="cf-email" name="email" type="email" autoComplete="email" value={values.email} onChange={set('email')} onBlur={() => setTouched((t) => ({ ...t, email: true }))} aria-invalid={!!(touched.email && errors.email)} aria-describedby="cf-email-err" maxLength={200} placeholder=" " />
        <label htmlFor="cf-email">Email address</label>
        <span className="field__line" aria-hidden="true" />
        <p className="field__error" id="cf-email-err">{touched.email ? errors.email : ''}</p>
      </div>
      <div className={fieldClass('message')}>
        <textarea id="cf-message" name="message" rows={5} value={values.message} onChange={set('message')} onBlur={() => setTouched((t) => ({ ...t, message: true }))} aria-invalid={!!(touched.message && errors.message)} aria-describedby="cf-message-err" maxLength={5000} placeholder=" " />
        <label htmlFor="cf-message">Message</label>
        <span className="field__line" aria-hidden="true" />
        <p className="field__error" id="cf-message-err">{touched.message ? errors.message : ''}</p>
      </div>
      {/* Hidden from people; bots tend to fill it in. */}
      <input ref={honeypot} type="text" name="company" tabIndex={-1} autoComplete="off" className="hp" aria-hidden="true" />
      {state === 'error' && <p className="form-error" role="alert">{errMsg}</p>}
      <button className="btn btn--primary btn--lg contact-form__submit" type="submit" disabled={state === 'sending'} data-magnetic="0.35">
        {state === 'sending' ? 'Sending…' : 'Send message'} <Send size={18} aria-hidden="true" />
      </button>
    </form>
  );
}

export function Contact() {
  const { contact } = portfolio;
  const [copied, setCopied] = useState(false);

  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(contact.email);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      const el = document.getElementById('contact-email');
      if (el) {
        const r = document.createRange();
        r.selectNodeContents(el);
        const sel = window.getSelection();
        sel?.removeAllRanges();
        sel?.addRange(r);
      }
    }
  };

  return (
    <section id="contact" className="section contact" aria-labelledby="contact-title">
      <div className="container">
        <div className="contact__panel">
          <div className="contact__glow" aria-hidden="true" />
          <div className="contact__intro">
            <SectionHeading index="05" eyebrow="Contact" id="contact-title" title="Let’s connect." />
            <Stagger>
              <p className="lead" data-stagger>
                Open to internships and entry-level roles in software development or IT. Send a message here, or reach me on LinkedIn or email.
              </p>
              <div className="contact__actions" data-stagger>
                <a className="btn btn--ghost" href={contact.linkedin} target="_blank" rel="noopener noreferrer" data-magnetic="0.3">
                  <Linkedin size={18} aria-hidden="true" /> Connect on LinkedIn
                  <span className="sr-only"> (opens in a new tab)</span>
                </a>
                {contact.email && (
                  <a className="btn btn--ghost" href={`mailto:${contact.email}`} data-magnetic="0.3">
                    <Mail size={18} aria-hidden="true" /> Email me
                  </a>
                )}
                {contact.resume && (
                  <a className="btn btn--ghost" href={contact.resume} download data-magnetic="0.3">
                    <Download size={18} aria-hidden="true" /> Download résumé (PDF)
                  </a>
                )}
              </div>
              {contact.email && (
                <div className="contact__email" data-stagger>
                  <span id="contact-email">{contact.email}</span>
                  <button type="button" className="icon-btn" onClick={copyEmail} aria-label="Copy email address">
                    {copied ? <Check size={18} aria-hidden="true" /> : <Copy size={18} aria-hidden="true" />}
                  </button>
                  <span className="sr-only" aria-live="polite">
                    {copied ? 'Email address copied' : ''}
                  </span>
                </div>
              )}
              {contact.showPhone && contact.phone && (
                <p className="muted" data-stagger>
                  Phone: <a href={`tel:${contact.phone}`}>{contact.phone}</a>
                </p>
              )}
              <div data-stagger>
                <Socials className="socials--contact" />
              </div>
            </Stagger>
          </div>
          <ContactForm />
        </div>
      </div>
    </section>
  );
}

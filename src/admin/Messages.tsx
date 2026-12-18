import { useEffect, useState } from 'react';
import { Inbox, Mail, MailOpen, Reply, Trash2 } from 'lucide-react';
import { getSupabase } from '../lib/supabase';
import { useToast } from './Toast';

interface Msg {
  id: string;
  name: string;
  email: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

/** Contact-form submissions from the public site. */
export function Messages({ onUnreadChange }: { onUnreadChange: (n: number) => void }) {
  const sb = getSupabase()!;
  const toast = useToast();
  const [items, setItems] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    sb.from('messages')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(200)
      .then(({ data, error }) => {
        setLoading(false);
        if (error) toast(`Couldn’t load messages: ${error.message}`, 'error');
        else setItems(data as Msg[]);
      });
  }, [sb, toast]);

  useEffect(() => onUnreadChange(items.filter((m) => !m.is_read).length), [items, onUnreadChange]);

  const toggle = async (m: Msg) => {
    setItems((x) => x.map((y) => (y.id === m.id ? { ...y, is_read: !m.is_read } : y)));
    const { error } = await sb.from('messages').update({ is_read: !m.is_read }).eq('id', m.id);
    if (error) toast(error.message, 'error');
  };
  const remove = async (m: Msg) => {
    if (!window.confirm(`Delete the message from ${m.name}?`)) return;
    const { error } = await sb.from('messages').delete().eq('id', m.id);
    if (error) return toast(error.message, 'error');
    setItems((x) => x.filter((y) => y.id !== m.id));
  };

  return (
    <>
      <header className="admin__head">
        <div>
          <p className="eyebrow">Inbox</p>
          <h1>Messages</h1>
        </div>
      </header>
      {loading ? (
        <div className="spinner" role="status" aria-label="Loading messages" />
      ) : items.length === 0 ? (
        <div className="empty">
          <Inbox size={30} aria-hidden="true" />
          <p>No messages yet. Messages sent from your contact form appear here.</p>
        </div>
      ) : (
        <ul className="mlist">
          {items.map((m) => (
            <li key={m.id} className={`mrow ${m.is_read ? '' : 'is-unread'}`}>
              <div className="mrow__head">
                <strong>{m.name}</strong>
                <a href={`mailto:${encodeURIComponent(m.email)}`}>{m.email}</a>
                <time dateTime={m.created_at}>{new Date(m.created_at).toLocaleString()}</time>
              </div>
              <p className="mrow__body">{m.message}</p>
              <div className="mrow__actions">
                <a className="abtn abtn--ghost abtn--sm" href={`mailto:${encodeURIComponent(m.email)}?subject=${encodeURIComponent('Re: your message')}`}>
                  <Reply size={15} aria-hidden="true" /> Reply
                </a>
                <button type="button" className="abtn abtn--ghost abtn--sm" onClick={() => toggle(m)}>
                  {m.is_read ? <Mail size={15} aria-hidden="true" /> : <MailOpen size={15} aria-hidden="true" />} Mark {m.is_read ? 'unread' : 'read'}
                </button>
                <button type="button" className="iconbtn iconbtn--danger" onClick={() => remove(m)} aria-label={`Delete message from ${m.name}`}>
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/axios';
import { setChat } from '../store';

const CSS = `
.lib-wrap{width:100%;max-width:1000px}
.lib-tabs{display:flex;gap:8px;margin-bottom:16px}
.lib-tab{flex:1;background:#431D6499;border:1px solid var(--line);color:var(--muted);border-radius:14px;padding:11px 14px;font-weight:600;transition:.2s}
.lib-tab:hover{color:var(--pearl);border-color:var(--lavender)}
.lib-tab.active{background:var(--noir);color:var(--pearl);border-color:var(--orchid)}
.lib-tools{display:flex;flex-direction:column;gap:12px;margin-bottom:18px}
.lib-chips{display:flex;flex-wrap:wrap;gap:8px}
.lib-chip{background:#431D6499;border:1px solid var(--line);color:var(--muted);border-radius:20px;padding:6px 14px;font-size:13px;transition:.2s}
.lib-chip:hover{color:var(--pearl);border-color:var(--lavender)}
.lib-chip.active{background:var(--noir);color:var(--pearl);border-color:var(--orchid)}
.lib-group{margin-bottom:26px}
.lib-group h3{margin-bottom:10px}
.lib-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:14px}
.lib-card{background:#361856CC;border:1px solid var(--line);border-radius:18px;padding:16px;display:flex;flex-direction:column;gap:6px;animation:rise .4s}
.lib-card:hover{border-color:var(--orchid)}
.lib-title{font-weight:600}
.lib-actions{display:flex;gap:8px;margin-top:8px}
.lib-hint{background:#431D6455;border:1px dashed var(--line);border-radius:14px;padding:14px;font-size:14px;color:var(--muted);margin-bottom:18px}
`;

const msg = (e) => {
  if (e.response?.status === 401) {
    localStorage.clear();
    window.location.href = '/login';
  }
  if (!e.response) return 'Cannot reach the server. Please check that the backend is running and try again.';
  return e.response.data?.error || 'Something went wrong. Please try again.';
};

export default function Library() {
  const nav = useNavigate();
  const [textbooks, setTextbooks] = useState([]);
  const [uploads, setUploads] = useState([]);
  const [tab, setTab] = useState('textbooks');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [field, setField] = useState('All');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const { data } = await api.get('/library');
        setTextbooks(data.textbooks || []);
        setUploads(data.uploads || []);
      } catch (e) {
        setError(msg(e));
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const go = (data) => {
    setChat({ _id: data._id, content: data.content, topic: data.topic, messages: data.messages || [{ role: 'user', text: data.content }] });
    nav('/');
  };

  const openChapter = async (f, t) => {
    setBusy(`${f.name}|${t.title}`);
    setError('');
    try {
      const { data } = await api.post('/library/textbooks/open', { field: f.name, title: t.title });
      go(data);
    } catch (e) {
      setError(msg(e));
      setBusy('');
    }
  };

  const openUpload = async (m) => {
    setBusy(m._id);
    setError('');
    try {
      const { data } = await api.post(`/library/${m._id}/open`);
      go(data);
    } catch (e) {
      setError(msg(e));
      setBusy('');
    }
  };

  const removeUpload = async (m) => {
    if (!window.confirm(`Remove "${m.title}" from your library?`)) return;
    try {
      await api.delete(`/library/${m._id}`);
      setUploads((list) => list.filter((x) => x._id !== m._id));
    } catch (e) {
      setError(msg(e));
    }
  };

  const text = q.trim().toLowerCase();

  const shownBooks = useMemo(
    () =>
      textbooks
        .filter((f) => field === 'All' || f.name === field)
        .map((f) => ({ ...f, topics: f.topics.filter((t) => !text || t.title.toLowerCase().includes(text)) }))
        .filter((f) => f.topics.length),
    [textbooks, field, text]
  );
  const shownUploads = uploads.filter((m) => !text || m.title.toLowerCase().includes(text));

  return (
    <div className="page">
      <style>{CSS}</style>
      <header className="topbar">
        <button className="btn ghost" onClick={() => nav('/')}>← Chat</button>
        <h2>Library</h2>
        <span />
      </header>

      <div className="content">
        <div className="lib-wrap">
          {error && <div className="error">{error}</div>}

          <div className="lib-tabs">
            <button className={tab === 'textbooks' ? 'lib-tab active' : 'lib-tab'} onClick={() => setTab('textbooks')}>📚 Textbooks</button>
            <button className={tab === 'uploads' ? 'lib-tab active' : 'lib-tab'} onClick={() => setTab('uploads')}>📄 My uploads ({uploads.length})</button>
          </div>

          <div className="lib-tools">
            <input placeholder={tab === 'textbooks' ? 'Search chapters…' : 'Search your uploads…'} value={q} onChange={(e) => setQ(e.target.value)} />
            {tab === 'textbooks' && (
              <div className="lib-chips">
                {['All', ...textbooks.map((f) => f.name)].map((n) => (
                  <button key={n} className={field === n ? 'lib-chip active' : 'lib-chip'} onClick={() => setField(n)}>{n}</button>
                ))}
              </div>
            )}
          </div>

          {loading && <p className="muted">Loading your library…</p>}
          {busy && <div className="lib-hint">✨ Preparing your notes… the first time a chapter is opened it can take about 10 seconds.</div>}

          {!loading && tab === 'textbooks' && (
            <>
              <div className="lib-hint">📖 Pick any chapter to start studying. You can then summarize it, ask questions, take a quiz or revise with flashcards. Notes are written by AI, so double-check important facts.</div>
              {shownBooks.length === 0 && <p className="muted">No chapter matches your search.</p>}
              {shownBooks.map((f) => (
                <div className="lib-group" key={f.name}>
                  <h3>{f.icon} {f.name}</h3>
                  <div className="lib-grid">
                    {f.topics.map((t) => {
                      const key = `${f.name}|${t.title}`;
                      return (
                        <div className="lib-card" key={key}>
                          <div className="lib-title">{t.title}</div>
                          <small className="muted">{t.ready ? 'Ready to study' : 'Created when you open it'}</small>
                          <div className="lib-actions">
                            <button className="btn primary" disabled={!!busy} onClick={() => openChapter(f, t)}>{busy === key ? 'Opening…' : 'Study this'}</button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </>
          )}

          {!loading && tab === 'uploads' && (
            <>
              {uploads.length === 0 && (
                <div className="lib-hint">📄 Every PDF you upload in the chat is saved here automatically. Upload one and it will appear here.</div>
              )}
              {uploads.length > 0 && shownUploads.length === 0 && <p className="muted">Nothing matches your search.</p>}
              <div className="lib-grid">
                {shownUploads.map((m) => (
                  <div className="lib-card" key={m._id}>
                    <div className="lib-title">{m.title}</div>
                    <small className="muted">Your upload · {(m.size || 0).toLocaleString()} characters</small>
                    <div className="lib-actions">
                      <button className="btn primary" disabled={!!busy} onClick={() => openUpload(m)}>{busy === m._id ? 'Opening…' : 'Study this'}</button>
                      <button className="btn ghost" onClick={() => removeUpload(m)}>Remove</button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
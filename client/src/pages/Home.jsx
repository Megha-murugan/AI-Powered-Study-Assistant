import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Disclaimer from '../components/Disclaimer';
import { getChat, setChat, clearChat } from '../store';
import * as svc from '../api/services';

const LIMIT = 10000;
const MIN = 50;
const GREETING = /^(hi+|hello+|hey+|hola|namaste|yo|sup|good\s*(morning|afternoon|evening|night))\W*$/i;
const REQUEST = /^(?:(?:hi+|hello+|hey+)[\s,!.]*)?(?:i\s*(?:want|need|would like|wanna|'d like)|can you|could you|please|pls|explain|tell me|teach me|what|what's|whats|how|why|who|when|where|which|define|describe|give me|help me|show me|summari[sz]e)\b/i;

// keeps the original PDF files in memory for the viewer (cannot be saved in the database)
const ASK_TOPIC = 'Sure! 😊 Which topic should I make it on? For example: "quiz on photosynthesis" or "flashcards on Newton\'s laws". You can also paste your own notes or upload a PDF.';

// finds the topic in messages like "give me a quiz on photosynthesis" or "flashcards for the French Revolution"
const extractTopic = (t) => {
  const m = t.match(/\b(?:on|about|regarding|for|of)\s+(.+)$/i);
  let s = m ? m[1] : t;
  s = s.replace(/\b\d+\s*(?:questions?|cards?|flash\s?-?cards?|mcqs?)\b/gi, ' ');
  s = s.replace(/\b(give|make|create|generate|show|prepare|me|a|an|the|some|please|pls|can|could|you|i|want|need|would|like|to|have|take|do|quizzes|quiz|flash\s?-?cards?|flash|cards?|mcqs?|questions?|test|practice|my|set|on|about)\b/gi, ' ');
  s = s.replace(/[^\p{L}\p{N}\s'’&+:,-]/gu, ' ').replace(/\s+/g, ' ').trim();
  return s.length >= 2 ? s.slice(0, 100) : '';
};
const sameTopic = (a, b) => {
  const x = a.toLowerCase();
  const y = b.toLowerCase();
  return x.includes(y) || y.includes(x);
};

const fileStore = new Map();

const looksLikeRequest = (t) => t.length < 200 && (REQUEST.test(t) || /\?\s*$/.test(t));
const firstName = () => (JSON.parse(localStorage.getItem('user') || '{}').name || 'there').split(' ')[0];
const greetText = (hasChat) =>
  hasChat
    ? `Hi ${firstName()}! 👋 Ask me anything about your material, or press Summarize, Quiz or Flashcards.`
    : `Hi ${firstName()}! 👋 I'm your study buddy. Paste your notes or upload a PDF and I'll summarize them. Then you can ask questions, take a quiz or revise with flashcards.`;
const fmtSize = (b) => (b > 1048576 ? `${(b / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(b / 1024))} KB`);
const checkLen = (t) => {
  if (!t) return 'Please paste your study material or upload a PDF first.';
  if (t.length < MIN) return 'That is too short. Please enter at least 50 characters of study material.';
  if (t.length > LIMIT) return `Your text is ${t.length.toLocaleString()} characters. The limit is 10,000, please shorten it.`;
  return '';
};

export default function Home() {
  const nav = useNavigate();
  const [chat, setChatState] = useState(getChat());
  const [intro, setIntro] = useState([]);
  const [input, setInput] = useState('');
  const [attachment, setAttachment] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [refresh, setRefresh] = useState(0);
  const [viewer, setViewer] = useState(null);
  const [pending, setPending] = useState(null);
  const fileRef = useRef();
  const endRef = useRef();

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [chat, intro, loading]);

  const update = (c) => {
    setChatState(c);
    c ? setChat(c) : clearChat();
  };

  const addLocal = (userText, aiText) => {
    if (chat) {
      update({ ...chat, messages: [...chat.messages, { role: 'user', text: userText }, { role: 'ai', text: aiText, local: true }] });
    } else {
      setIntro((p) => [...p, { role: 'user', text: userText }, { role: 'ai', text: aiText, local: true }]);
    }
  };

  const replyLocal = (typed, text) => {
    setInput('');
    addLocal(typed, text);
  };

  const openViewer = (f, text) => {
    setViewer({ id: f.id, name: f.name, text, tab: fileStore.get(f.id) ? 'pdf' : 'text' });
  };

  const startChat = async (text, file) => {
    setError('');
    setIntro([]);
    const userMsg = { role: 'user', text, file };
    update({ _id: null, content: text, messages: [userMsg] });
    setLoading(true);
    let c;
    try {
      const created = await svc.createChat(text);
      c = { _id: created._id, content: text, messages: [userMsg] };
      update(c);
    } catch (e) {
      update(null);
      if (file) setAttachment({ id: file.id, name: file.name, size: file.size, text });
      else setInput(text);
      setError(e.message);
      setLoading(false);
      return;
    }
    try {
      const { summary } = await svc.summarize(c._id);
      update({ ...c, messages: [...c.messages, { role: 'ai', text: summary, kind: 'summary' }] });
      setRefresh((r) => r + 1);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const beginMaterial = () => {
    const typed = input.trim();
    const material = attachment ? [attachment.text, typed].filter(Boolean).join('\n\n') : typed;
    const problem = checkLen(material);
    if (problem) return setError(problem);
    const file = attachment ? { id: attachment.id, name: attachment.name, size: attachment.size } : null;
    setInput('');
    setAttachment(null);
    startChat(material, file);
  };

  const summarizeNow = async () => {
    if (loading || uploading) return;
    setError('');
    if (!chat || attachment) {
      const typed = input.trim();
       if (!attachment && !chat && looksLikeRequest(typed)) return askGeneral(typed);
      return beginMaterial();
    }
    setLoading(true);
    try {
      const { summary } = await svc.summarize(chat._id);
      update({ ...chat, messages: [...chat.messages, { role: 'ai', text: summary, kind: 'summary' }] });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const askQuestion = async (q) => {
    const withQ = { ...chat, messages: [...chat.messages, { role: 'user', text: q }] };
    update(withQ);
    setLoading(true);
    try {
      const { answer } = await svc.ask(chat._id, q);
      update({ ...withQ, messages: [...withQ.messages, { role: 'ai', text: answer }] });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };
    const askGeneral = async (q) => {
    setInput('');
    setIntro((p) => [...p, { role: 'user', text: q }]);
    setLoading(true);
    try {
      const { answer } = await svc.askGeneral(q);
      setIntro((p) => [...p, { role: 'ai', text: answer }]);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // no material: the AI writes short notes on the topic, then the quiz or flashcards use them
  const startTopic = async (typed, topic, target) => {
    setInput('');
    setIntro([]);
    update({ _id: null, content: '', messages: [{ role: 'user', text: typed }] });
    setLoading(true);
    try {
      const c = await svc.createTopicChat(topic);
      update({ _id: c._id, content: c.content, topic: c.topic, messages: c.messages });
      setRefresh((r) => r + 1);
      nav(target);
    } catch (e) {
      update(null);
      setInput(typed);
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const send = () => {
    const typed = input.trim();
    if ((!typed && !attachment) || loading || uploading) return;
    setError('');

    if (!attachment) {
      if (GREETING.test(typed)) return replyLocal(typed, greetText(!!chat));
      const wantsQuiz = typed.length < 100 && /\b(quiz|quizzes|mcqs?)\b/i.test(typed);
      const wantsCards = typed.length < 100 && /flash\s?-?cards?/i.test(typed);
      if (wantsQuiz || wantsCards) {
        const target = wantsQuiz ? '/quiz' : '/flashcards';
        if (chat && !chat.topic) return nav(target); // the student has their own material: use it
        const topic = extractTopic(typed);
        if (!topic) return chat ? nav(target) : replyLocal(typed, ASK_TOPIC);
        if (chat?.topic && sameTopic(chat.topic, topic)) return nav(target);
        return startTopic(typed, topic, target);
      }
      if (!chat && (looksLikeRequest(typed) || typed.length < MIN)) return askGeneral(typed);
    }

    if (!chat || attachment) return beginMaterial();

    if (typed.length > 1000) return setError('Your question is too long. Please keep it under 1,000 characters.');
    setInput('');
    askQuestion(typed);
  };

  const onFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf')) return setError('Only PDF files are supported right now.');
    if (file.size > 20 * 1024 * 1024) return setError('This file is larger than 20 MB. Please choose a smaller PDF.');
    setError('');
    const id = String(Date.now());
    fileStore.set(id, URL.createObjectURL(file));
    setUploading(true);
    setAttachment({ id, name: file.name, size: file.size, reading: true });
    try {
      const d = await svc.uploadPdf(file);
      setAttachment({ id, name: file.name, size: file.size, text: d.text, truncated: d.truncated, originalLength: d.originalLength });
    } catch (err) {
      fileStore.delete(id);
      setAttachment(null);
      setError(err.message);
    } finally {
      setUploading(false);
    }
  };

  const openChat = async (id) => {
    try {
      const c = await svc.getChat(id);
      setIntro([]);
      setAttachment(null);
      update({ _id: c._id, content: c.content, topic: c.topic, messages: c.messages?.length ? c.messages : [{ role: 'user', text: c.content }] });
      setError('');
    } catch (e) {
      setError(e.message);
    }
  };

  const newChat = () => {
    update(null);
    setIntro([]);
    setInput('');
    setAttachment(null);
    setError('');
  };

  // leaving a chat that has a quiz or flashcards in progress: ask before switching
  const guardSwitch = async (action, id) => {
    const run = () => (action === 'new' ? newChat() : openChat(id));
    if (!chat?._id || (action === 'open' && id === chat._id)) return run();
    try {
      const h = await svc.getHistory();
      const open = [
        ...h.quizzes.map((x) => ({ ...x, kind: 'quiz' })),
        ...h.flashcards.map((x) => ({ ...x, kind: 'cards' })),
      ].filter((x) => String(x.chat) === String(chat._id) && x.status === 'in_progress');
      if (open.length) return setPending({ action, id, open });
    } catch (e) { /* if this check fails, just switch */ }
    run();
  };

  const pauseAndSwitch = async () => {
    const p = pending;
    setPending(null);
    await Promise.all(p.open.map((x) => (x.kind === 'quiz' ? svc.saveQuiz(x._id, { status: 'paused' }) : svc.saveCards(x._id, { status: 'paused' })).catch(() => {})));
    setRefresh((r) => r + 1);
    p.action === 'new' ? newChat() : openChat(p.id);
  };

  const msgs = chat ? chat.messages : intro;
  const total = input.length + (attachment?.text?.length || 0);
  const viewerUrl = viewer ? fileStore.get(viewer.id) : null;

  return (
    <div className="app">
      <Sidebar refresh={refresh} onNew={() => guardSwitch('new')} onOpen={(id) => guardSwitch('open', id)} />
      <main className="main">
        <header className="topbar">
          <h2>Skimo AI</h2>
          <div className="row">
            <button data-guide="quiz" className="btn ghost" onClick={() => nav('/quiz')}>📝 Quiz</button>
            <button data-guide="flashcards" className="btn ghost" onClick={() => nav('/flashcards')}>🗂️ Flashcards</button>
          </div>
        </header>

        <div className="chat">
          {msgs.length === 0 && (
            <div className="empty">
              <div className="big">𓂃˖˳·˖ ִֶָ ⋆📖⋆ ִֶָ˖·˳˖𓂃 ִֶָ</div>
              <h1>What are we studying today?</h1>
              <p className="muted">Paste your notes below or upload a PDF. With notes, I answer only from them.</p>
            </div>
          )}
          {msgs.map((m, i) => (
            <div key={i} className={`bubble-msg ${m.role}`}>
              {m.file && (
                <div className="file-card" onClick={() => openViewer(m.file, m.text)} title="Click to open the PDF">
                  📄 <b>{m.file.name}</b>
                  <small>PDF · {fmtSize(m.file.size)} · click to open</small>
                </div>
              )}
              <div className={m.role === 'user' && m.text.length > 600 ? 'scroll-box' : ''}>
                {m.kind === 'summary' && <b className="tag">Summary</b>}
                <div style={{ whiteSpace: 'pre-wrap' }}>{m.text}</div>
              </div>
              {m.role === 'ai' && !m.local && <Disclaimer />}
            </div>
          ))}
          {loading && <div className="bubble-msg ai typing"><span /><span /><span /></div>}
          <div ref={endRef} />
        </div>

        <div className="composer">
          {error && <div className="error">{error}</div>}
          <div className="box">
            {attachment && (
              <>
                <div
                  className={attachment.reading ? 'attach' : 'attach clickable'}
                  onClick={() => !attachment.reading && openViewer(attachment, attachment.text)}
                  title={attachment.reading ? '' : 'Click to open the PDF'}
                >
                  <div className="file-ico">📄</div>
                  <div className="file-info">
                    <b>{attachment.name}</b>
                    <small className={attachment.reading ? 'reading' : ''}>
                      {attachment.reading
                        ? 'Reading PDF…'
                        : `PDF · ${fmtSize(attachment.size)} · ${attachment.text.length.toLocaleString()} characters · click to open`}
                    </small>
                  </div>
                  <button
                    className="x"
                    onClick={(e) => { e.stopPropagation(); setAttachment(null); }}
                    disabled={attachment.reading}
                    title="Remove"
                  >✕</button>
                </div>
                {attachment.truncated && (
                  <div className="warn">
                    This PDF has {attachment.originalLength.toLocaleString()} characters. Only the first 10,000 will be used.
                  </div>
                )}
              </>
            )}
            <textarea
              data-guide="prompt"
              rows={3}
              placeholder={attachment ? 'Add a note (optional), then press Send or Summarize…' : chat ? 'Ask a question about your material…' : 'Paste your study material here…'}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } }}
            />
            <div className="actions">
              <span className={total > LIMIT ? 'count bad' : 'count'}>{total.toLocaleString()}/10,000</span>
              <input ref={fileRef} type="file" accept=".pdf,application/pdf" hidden onChange={onFile} />
              <button data-guide="upload" className="btn ghost" onClick={() => fileRef.current.click()} disabled={loading || uploading}>📎 Upload PDF</button>
              <button data-guide="summarize" className="btn ghost" onClick={summarizeNow} disabled={loading || uploading}>✨ Summarize</button>
              <button className="btn primary" onClick={send} disabled={loading || uploading}>Send ➤</button>
            </div>
          </div>
        </div>
      </main>

      {pending && (
        <div className="modal-bg">
          <div className="modal">
            <h3>Quiz or flashcards in progress</h3>
            <p>The previous chat and related quiz and flashcards are paused. Do you want to continue or pause?</p>
            <div className="row">
              <button className="btn primary" onClick={() => setPending(null)}>Continue</button>
              <button className="btn ghost" onClick={pauseAndSwitch}>Pause</button>
            </div>
          </div>
        </div>
      )}

      {viewer && (
        <div className="modal-bg" onClick={() => setViewer(null)}>
          <div className="viewer" onClick={(e) => e.stopPropagation()}>
            <div className="viewer-head">
              <b>📄 {viewer.name}</b>
              <div className="tabs-sm">
                {viewerUrl && (
                  <button className={viewer.tab === 'pdf' ? 'tab active' : 'tab'} onClick={() => setViewer({ ...viewer, tab: 'pdf' })}>PDF</button>
                )}
                <button className={viewer.tab === 'text' ? 'tab active' : 'tab'} onClick={() => setViewer({ ...viewer, tab: 'text' })}>Extracted text</button>
              </div>
              <button className="x" onClick={() => setViewer(null)}>✕</button>
            </div>
            <div className="viewer-body">
              {viewer.tab === 'pdf' && viewerUrl ? (
                <iframe title={viewer.name} src={viewerUrl} />
              ) : (
                <>
                  {!viewerUrl && <p className="muted">The original PDF preview is only available in the session where it was uploaded. Showing the extracted text.</p>}
                  <pre>{viewer.text}</pre>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
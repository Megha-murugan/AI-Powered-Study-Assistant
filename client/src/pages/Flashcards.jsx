import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Disclaimer from '../components/Disclaimer';
import { getChat, LEVELS } from '../store';
import * as svc from '../api/services';

export default function Flashcards() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const chat = getChat();

  const [phase, setPhase] = useState('setup');
  const [level, setLevel] = useState('tier1');
  const [count, setCount] = useState(10);
  const [set, setSet] = useState(null);
  const [idx, setIdx] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [popup, setPopup] = useState(false);

  useEffect(() => {
    const id = params.get('id');
    if (id) {
      svc.getCards(id).then((s) => { setSet(s); setIdx(0); setPhase('study'); }).catch((e) => setError(e.message));
    } else if (!chat) setPopup(true);
    // eslint-disable-next-line
  }, []);

  const words = chat ? chat.content.trim().split(/\s+/).length : 0;
  const maxQ = Math.max(5, Math.floor(words / 10));
  const shortWarn = chat && count > maxQ ? `This content supports only up to ~${maxQ} flashcards.` : '';

  const generate = async () => {
    setError('');
    const n = Number(count);
    if (!Number.isInteger(n) || n < 10 || n > 25) return setError('Please choose between 10 and 25 flashcards.');
    if (!chat?._id) return setPopup(true);
    setLoading(true);
    try {
      const data = await svc.generateCards(chat._id, level, n);
      setSet(data.set);
      setIdx(0);
      setFlipped(false);
      setPhase('study');
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const next = () => {
    const ni = idx + 1;
    if (ni >= set.cards.length) return;
    setIdx(ni);
    setFlipped(false);
    if (ni === set.cards.length - 1) svc.saveCards(set._id, { status: 'completed' }).catch(() => {});
    else svc.saveCards(set._id, { status: 'in_progress' }).catch(() => {});
  };

  const done = set && idx === set.cards.length - 1;

  return (
    <div className="page">
      <header className="topbar">
        <button className="btn ghost" onClick={() => nav('/')}>← Chat</button>
        <h2>Flashcards</h2>
        <button className="btn ghost" onClick={() => nav('/quiz')}>📝 Quiz</button>
      </header>

      {popup && (
        <div className="modal-bg">
          <div className="modal">
            <div className="big">📄</div>
            <p>Please enter the text or upload PDF from which you want flashcards</p>
            <button className="btn primary" onClick={() => nav('/')}>Go to chat</button>
          </div>
        </div>
      )}

      <div className="content">
        {error && <div className="error">{error}</div>}

        {phase === 'setup' && chat && (
          <div className="card">
            <h3>Choose your level</h3>
            <div className="levels">
              {LEVELS.map((l) => (
                <button key={l.id} className={level === l.id ? 'level active' : 'level'} onClick={() => setLevel(l.id)}>
                  <b>{l.label}</b><small>{l.sub}</small>
                </button>
              ))}
            </div>
            <h3>Number of flashcards (10–25)</h3>
            <input type="number" min={10} max={25} value={count} onChange={(e) => setCount(e.target.value)} />
            {shortWarn && <div className="warn">{shortWarn}</div>}
            <button className="btn primary full" onClick={generate} disabled={loading}>
              {loading ? 'Creating flashcards…' : 'Generate flashcards ✨'}
            </button>
          </div>
        )}

        {phase === 'study' && set && (
          <div className="card center">
            <p className="muted">Card {idx + 1} / {set.cards.length} · click the card to flip</p>
            <div className={flipped ? 'flip flipped' : 'flip'} onClick={() => setFlipped(!flipped)}>
              <div className="face front"><span className="tag">Question</span><p>{set.cards[idx].question}</p></div>
              <div className="face back"><span className="tag">Answer</span><p>{set.cards[idx].answer}</p></div>
            </div>
            <div className="nav-row">
              {done ? (
                <span className="done">🎉 You reached the last card. Set completed!</span>
              ) : (
                <button className="btn primary" onClick={next}>Next →</button>
              )}
            </div>
            {done && (
              <div className="nav-row">
                <button className="btn ghost" onClick={() => { setPhase('setup'); setSet(null); nav('/flashcards', { replace: true }); }}>New set</button>
                <button className="btn primary" onClick={() => nav('/quiz')}>Take a quiz</button>
              </div>
            )}
            <Disclaimer />
          </div>
        )}
      </div>
    </div>
  );
}
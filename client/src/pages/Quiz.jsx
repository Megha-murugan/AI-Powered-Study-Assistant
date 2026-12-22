import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Disclaimer from '../components/Disclaimer';
import { getChat, LEVELS, fmt } from '../store';
import * as svc from '../api/services';

export default function Quiz() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const chat = getChat();

  const [phase, setPhase] = useState('setup');
  const [level, setLevel] = useState('tier1');
  const [count, setCount] = useState(10);
  const [quiz, setQuiz] = useState(null);
  const [answers, setAnswers] = useState([]);
  const [idx, setIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);
  const [paused, setPaused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [warning, setWarning] = useState('');
  const [popup, setPopup] = useState(false);

  useEffect(() => {
    const id = params.get('id');
    if (id) loadQuiz(id);
    else if (!chat) setPopup(true);
    // eslint-disable-next-line
  }, []);

  const loadQuiz = async (id) => {
    setLoading(true);
    try {
      const q = await svc.getQuiz(id);
      setQuiz(q);
      setLevel(q.level);
      setAnswers(q.answers?.length ? q.answers : Array(q.questions.length).fill(null));
      if (q.status === 'completed') setPhase('result');
      else {
        setTimeLeft(q.remainingTime ?? q.questions.length * 60);
        setPaused(true);
        setPhase('running');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const words = chat ? chat.content.trim().split(/\s+/).length : 0;
  const maxQ = Math.max(5, Math.floor(words / 10));
  const shortWarn = chat && count > maxQ ? `This content supports only up to ~${maxQ} questions. Some questions may repeat ideas.` : '';

  const persist = (patch) => {
    if (quiz?._id) svc.saveQuiz(quiz._id, patch).catch(() => {});
  };

  const generate = async () => {
    setError('');
    const n = Number(count);
    if (!Number.isInteger(n) || n < 10 || n > 25) return setError('Please choose between 10 and 25 questions.');
    if (!chat?._id) return setPopup(true);
    setLoading(true);
    try {
      const data = await svc.generateQuiz(chat._id, level, n);
      const q = data.quiz;
      setQuiz(q);
      setWarning(data.warning || '');
      setAnswers(Array(q.questions.length).fill(null));
      setIdx(0);
      setTimeLeft(q.questions.length * 60);
      setPaused(false);
      setPhase('running');
      nav(`/quiz?id=${q._id}`, { replace: true });
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  // timer
  useEffect(() => {
    if (phase !== 'running' || paused) return;
    const t = setInterval(() => setTimeLeft((s) => s - 1), 1000);
    return () => clearInterval(t);
  }, [phase, paused]);

  // save the remaining time every 5 seconds so refresh and resume work
  useEffect(() => {
    if (phase === 'running' && !paused && timeLeft > 0 && timeLeft % 5 === 0) {
      persist({ answers, remainingTime: timeLeft, status: 'in_progress' });
    }
    // eslint-disable-next-line
  }, [timeLeft]);

  // auto submit
  useEffect(() => {
    if (phase === 'running' && timeLeft <= 0) submit();
    // eslint-disable-next-line
  }, [timeLeft, phase]);

  const choose = (i) => {
    if (paused) return;
    const a = [...answers];
    a[idx] = i;
    setAnswers(a);
    persist({ answers: a, remainingTime: timeLeft, status: 'in_progress' });
  };

  const togglePause = () => {
    const next = !paused;
    setPaused(next);
    persist({ answers, remainingTime: timeLeft, status: next ? 'paused' : 'in_progress' });
  };

  const submit = () => {
    persist({ answers, remainingTime: Math.max(timeLeft, 0), status: 'completed' });
    setPaused(false);
    setPhase('result');
  };

  const retake = () => {
    setPhase('setup');
    setQuiz(null);
    setWarning('');
    if (!chat) setPopup(true);
    nav('/quiz', { replace: true });
  };

  // ---------- RENDER ----------
  const results = quiz
    ? quiz.questions.map((q, i) => ({ ...q, user: answers[i] ?? null, ok: answers[i] === q.correctIndex }))
    : [];
  const right = results.filter((r) => r.ok).length;
  const total = results.length;
  const pct = total ? Math.round((right / total) * 100) : 0;
  const weak = Object.entries(
    results.filter((r) => !r.ok).reduce((acc, r) => ({ ...acc, [r.topic || 'General']: (acc[r.topic || 'General'] || 0) + 1 }), {})
  ).sort((a, b) => b[1] - a[1]);

  return (
    <div className="page">
      <header className="topbar">
        <button className="btn ghost" onClick={() => nav('/')}>← Chat</button>
        <h2>Quiz</h2>
        <button className="btn ghost" onClick={() => nav('/flashcards')}>🗂️ Flashcards</button>
      </header>

      {popup && (
        <div className="modal-bg">
          <div className="modal">
            <div className="big">📄</div>
            <p>Please enter the text or upload PDF from which you want to have quiz</p>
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
                  <b>{l.label}</b>
                  <small>{l.sub}</small>
                </button>
              ))}
            </div>
            <h3>Number of questions (10–25)</h3>
            <input type="number" min={10} max={25} value={count} onChange={(e) => setCount(e.target.value)} />
            <p className="muted">Time limit: {Number(count) || 0} minutes (1 min per question)</p>
            {shortWarn && <div className="warn">{shortWarn}</div>}
            <button className="btn primary full" onClick={generate} disabled={loading}>
              {loading ? 'Generating your quiz…' : 'Start quiz 🚀'}
            </button>
          </div>
        )}

        {phase === 'running' && quiz && (
          <div className="card">
            {warning && <div className="warn">{warning}</div>}
            <div className="quiz-head">
              <span>Question {idx + 1} / {quiz.questions.length}</span>
              <span className={timeLeft < 30 ? 'timer bad' : 'timer'}>⏱ {fmt(timeLeft)}</span>
              <button className="btn ghost" onClick={togglePause}>{paused ? '▶ Resume' : '⏸ Pause'}</button>
            </div>
            <div className="progress"><div style={{ width: `${((idx + 1) / quiz.questions.length) * 100}%` }} /></div>

            {paused ? (
              <div className="paused">⏸ Quiz paused. Your time and answers are saved. Press Resume to continue.</div>
            ) : (
              <>
                <h3 className="q">{quiz.questions[idx].question}</h3>
                <div className="options">
                  {quiz.questions[idx].options.map((o, i) => (
                    <button key={i} className={answers[idx] === i ? 'option selected' : 'option'} onClick={() => choose(i)}>
                      <span className="letter">{'ABCD'[i]}</span>{o}
                    </button>
                  ))}
                </div>
              </>
            )}

            <div className="nav-row">
              <button className="btn ghost" disabled={idx === 0 || paused} onClick={() => setIdx(idx - 1)}>← Previous</button>
              {idx < quiz.questions.length - 1 ? (
                <button className="btn primary" disabled={paused} onClick={() => setIdx(idx + 1)}>Next →</button>
              ) : (
                <button className="btn primary" disabled={paused} onClick={submit}>Submit ✓</button>
              )}
            </div>
            <Disclaimer />
          </div>
        )}

        {phase === 'result' && quiz && (
          <div className="card">
            <div className="score">
              <div className="score-big">{right}/{total}</div>
              <div>
                <p>✅ Right: <b>{right}</b> &nbsp; ❌ Wrong: <b>{total - right}</b></p>
                <p>Overall: <b>{pct}%</b></p>
              </div>
            </div>

            <h3>Topics to improve</h3>
                        {weak.length === 0 ? (
              <p className="muted">Great job! No weak topics 🎉</p>
            ) : (() => {
              const colors = ['#ff7aa8', '#c9a8ff', '#ffc857', '#5ee0d0', '#7aa8ff', '#ff9f68'];
              const wrong = total - right;
              let start = 0;
              const slices = weak.map(([, n], i) => {
                const end = start + (n / wrong) * 100;
                const slice = `${colors[i % colors.length]} ${start}% ${end}%`;
                start = end;
                return slice;
              });
              return (
                <div>
                  <p className="muted">Where your {wrong} wrong {wrong === 1 ? 'answer' : 'answers'} came from:</p>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 32, flexWrap: 'wrap', marginBottom: 16 }}>
                    <div style={{ width: 180, height: 180, borderRadius: '50%', background: `conic-gradient(${slices.join(', ')})` }} />
                    <div>
                      {weak.map(([t, n], i) => (
                        <p key={t} style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <span style={{ width: 14, height: 14, borderRadius: 4, background: colors[i % colors.length] }} />
                          <span><b>{t}</b>: {n} {n === 1 ? 'question' : 'questions'} wrong</span>
                        </p>
                      ))}
                    </div>
                  </div>
                </div>
              );
            })()}

            <h3>Review</h3>
            {results.map((r, i) => (
              <div key={i} className={r.ok ? 'review ok' : 'review bad'}>
                <b>{i + 1}. {r.question}</b>
                <p>Your answer: {r.user === null ? 'Not answered' : r.options[r.user]}</p>
                <p>Correct answer: {r.options[r.correctIndex]}</p>
                <p className="muted">💡 {r.explanation}</p>
                <small className="chip">{r.topic}</small>
              </div>
            ))}
            <Disclaimer />
            <div className="nav-row">
              <button className="btn ghost" onClick={retake}>New quiz</button>
              <button className="btn primary" onClick={() => nav('/flashcards')}>Revise with flashcards</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
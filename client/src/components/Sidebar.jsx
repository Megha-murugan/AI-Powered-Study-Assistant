import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as svc from '../api/services';
import { STATUS } from '../store';

export default function Sidebar({ refresh, onNew, onOpen }) {
  const nav = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const [h, setH] = useState({ chats: [], quizzes: [], flashcards: [] });
  const [tab, setTab] = useState('chats');

  useEffect(() => {
    svc.getHistory().then(setH).catch(() => {});
  }, [refresh]);

  const logout = () => {
    localStorage.clear();
    nav('/login');
  };

  return (
    <aside className="sidebar">
      <div className="profile">
        <div className="avatar">{(user.name || 'S')[0].toUpperCase()}</div>
        <div>
          <b>{user.name || 'Student'}</b>
          <small>{user.email}</small>
        </div>
      </div>

      <button className="btn primary full" onClick={onNew}>＋ New chat</button>
      <button className="btn ghost full" onClick={() => nav('/library')}>📚 Library</button>

      <div className="tabs">
        {['chats', 'quizzes', 'flashcards'].map((t) => (
          <button key={t} className={tab === t ? 'tab active' : 'tab'} onClick={() => setTab(t)}>
            {t === 'chats' ? 'Chats' : t === 'quizzes' ? 'Quizzes' : 'Cards'}
          </button>
        ))}
      </div>

      <div className="history">
        {tab === 'chats' && h.chats.length === 0 && <p className="muted">No chats yet</p>}
        {tab === 'chats' && h.chats.map((c) => (
          <div key={c._id} className="item" onClick={() => onOpen(c._id)}>
            <span>{c.title || 'Untitled material'}</span>
          </div>
        ))}

        {tab === 'quizzes' && h.quizzes.length === 0 && <p className="muted">No quizzes yet</p>}
        {tab === 'quizzes' && h.quizzes.map((q) => (
          <div key={q._id} className="item" onClick={() => nav(`/quiz?id=${q._id}`)}>
            <span>{q.level} · {q.count || q.questions?.length} Qs</span>
            <em className={`badge ${q.status}`}>{STATUS[q.status] || 'Unattempted'}</em>
          </div>
        ))}

        {tab === 'flashcards' && h.flashcards.length === 0 && <p className="muted">No flashcards yet</p>}
        {tab === 'flashcards' && h.flashcards.map((f) => (
          <div key={f._id} className="item" onClick={() => nav(`/flashcards?id=${f._id}`)}>
            <span>{f.level} · {f.count || f.cards?.length} cards</span>
            <em className={`badge ${f.status}`}>{STATUS[f.status] || 'Unattempted'}</em>
          </div>
        ))}
      </div>

      <button className="btn ghost full" onClick={logout}>Log out</button>
    </aside>
  );
}
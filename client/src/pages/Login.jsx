import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as svc from '../api/services';
import { clearChat } from '../store';

export default function Login() {
  const nav = useNavigate();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e, demo) => {
    e?.preventDefault();
    setError('');
    const em = demo ? 'demo@study.com' : email.trim();
    const pw = demo ? 'demo1234' : password;
    if (!em || !pw || (mode === 'signup' && !demo && !name.trim())) {
      setError('Please fill in all the fields.');
      return;
    }
    setLoading(true);
    try {
      const data = mode === 'signup' && !demo
        ? await svc.signup(name.trim(), em, pw)
        : await svc.login(em, pw);
      localStorage.setItem('token', data.token);
      localStorage.setItem('user', JSON.stringify(data.user));
      clearChat();
      sessionStorage.setItem('greet', '1');
      nav('/');
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-wrap">
      <form className="login-card" onSubmit={submit}>
        <div className="logo">🏹</div>
        <h1>StudyBuddy AI</h1>
        <p className="muted">Turn your notes into summaries, quizzes and flashcards.</p>

        {mode === 'signup' && (
          <input placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} />
        )}
        <input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />

        {error && <div className="error">{error}</div>}

        <button className="btn primary full" disabled={loading}>
          {loading ? 'Please wait…' : mode === 'login' ? 'Log in' : 'Create account'}
        </button>
        {/*
        <button type="button" className="btn ghost full" onClick={(e) => submit(e, true)} disabled={loading}>
          ⚡ Use demo account
        </button> */}
        <p className="muted link" onClick={() => { setMode(mode === 'login' ? 'signup' : 'login'); setError(''); }}>
          {mode === 'login' ? 'New here? Sign up' : 'Already have an account? Log in'}
        </p>
      </form>
    </div>
  );
}
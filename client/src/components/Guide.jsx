import { useState } from 'react';

const TIPS = [
  'Hi! I\'m your guide 🏹 Paste your notes or upload a PDF to begin.',
  'Press Summarize to get a quick summary of your material.',
  'Quiz and Flashcards are at the top right. Pick a level and go!',
  'Click me any time if you need a tip.',
];

export default function Guide() {
  const [open, setOpen] = useState(!localStorage.getItem('guideSeen'));
  const [i, setI] = useState(0);

  const next = () => {
    if (i < TIPS.length - 1) setI(i + 1);
    else {
      setOpen(false);
      setI(0);
      localStorage.setItem('guideSeen', '1');
    }
  };

  return (
    <div className="guide">
      {open && (
        <div className="bubble" onClick={next}>
          {TIPS[i]}
          <small>{i < TIPS.length - 1 ? 'next ›' : 'got it ✓'}</small>
        </div>
      )}
      <svg className="chibi" viewBox="0 0 104 110" width="82" onClick={() => setOpen((o) => !o)}>
        <ellipse cx="50" cy="105" rx="22" ry="4" fill="#0005" />
        <rect x="36" y="62" width="28" height="34" rx="10" fill="#7c5cff" />
        <rect x="38" y="92" width="9" height="12" rx="4" fill="#3b2f8f" />
        <rect x="53" y="92" width="9" height="12" rx="4" fill="#3b2f8f" />
        <circle cx="50" cy="40" r="26" fill="#ffd9b8" />
        <path d="M24 40 Q50 6 76 40 Q64 26 50 28 Q36 26 24 40Z" fill="#2b1d5c" />
        <circle cx="41" cy="45" r="4" fill="#222" />
        <circle cx="59" cy="45" r="4" fill="#222" />
        <circle cx="42.4" cy="43.6" r="1.4" fill="#fff" />
        <circle cx="60.4" cy="43.6" r="1.4" fill="#fff" />
        <ellipse cx="34" cy="53" rx="4" ry="2.5" fill="#ff9fb0" />
        <ellipse cx="66" cy="53" rx="4" ry="2.5" fill="#ff9fb0" />
        <path d="M45 54 Q50 59 55 54" stroke="#c0505a" fill="none" strokeWidth="2" strokeLinecap="round" />
        <path d="M62 72 Q72 68 82 66" stroke="#ffd9b8" strokeWidth="6" strokeLinecap="round" fill="none" />
        <path d="M84 36 Q102 64 84 94" stroke="#c98a3b" strokeWidth="3.5" fill="none" strokeLinecap="round" />
        <line x1="84" y1="36" x2="84" y2="94" stroke="#fff" strokeWidth="1" />
        <line x1="58" y1="66" x2="98" y2="66" stroke="#ddd" strokeWidth="2" />
        <path d="M98 66 l-7 -3.5 v7z" fill="#ddd" />
      </svg>
    </div>
  );
}
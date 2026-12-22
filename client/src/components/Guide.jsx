import { useEffect, useRef, useState } from 'react';
import './Guide.css';

// Add data-guide="upload" (etc.) to your own elements. Missing ones are skipped.
const STEPS = [
  { id: 'upload', text: 'Start here. Upload a PDF and ask questions about it.' },
  { id: 'summarize', text: 'This gives you a quick summary of your material.' },
  { id: 'quiz', text: 'Test yourself with a quiz. Pick a level and go!' },
  { id: 'flashcards', text: 'Flashcards help you revise the key points.' },
];

const W = 110, H = 128, HIP = 95, FEET = 121, S = W / 120;
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(v, b));

const find = (id) => {
  const el = document.querySelector(`[data-guide="${id}"]`);
  const r = el?.getBoundingClientRect();
  return r && r.width ? { el, r } : null;
};

export default function Guide() {
  const [pos, setPos] = useState({ x: -W, y: window.innerHeight - H - 20, ms: 0 });
  const [mode, setMode] = useState('idle'); // idle | walk | run | aim | sit
  const [face, setFace] = useState(1);
  const [aim, setAim] = useState(0);
  const [loaded, setLoaded] = useState(true);
  const [bubble, setBubble] = useState(null);
  const [big, setBig] = useState(0); // 0 = normal size
  const posRef = useRef(pos);
  const run = useRef(0);        // changing this cancels the running script
  const answer = useRef(null);
  const arrow = useRef(null);

  const place = (x, y, ms = 0) => {
    posRef.current = { x, y, ms };
    setPos(posRef.current);
  };

  const go = async (x, y, gait = 'walk') => {
    const { x: x0, y: y0 } = posRef.current;
    const speed = gait === 'run' ? 260 : 150;
    const ms = calm() ? 0 : clamp((Math.hypot(x - x0, y - y0) / speed) * 1000, 300, 3000);
    if (x !== x0) setFace(x > x0 ? 1 : -1);
    setMode(gait);
    place(x, y, ms);
    await wait(ms);
  };

  const ask = (text, buttons) =>
    new Promise((resolve) => {
      answer.current = resolve;
      setBubble({ text, buttons });
    });

  const reply = (value) => {
    setBubble(null);
    answer.current?.(value);
  };

  const hideArrow = () => {
    arrow.current.getAnimations().forEach((a) => a.cancel());
  };

  const shoot = async (from, to) => {
    const mid = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 30 };
    const frames = Array.from({ length: 25 }, (_, i) => {
      const t = i / 24, u = 1 - t;
      const x = u * u * from.x + 2 * u * t * mid.x + t * t * to.x;
      const y = u * u * from.y + 2 * u * t * mid.y + t * t * to.y;
      const a = Math.atan2(u * (mid.y - from.y) + t * (to.y - mid.y),
                           u * (mid.x - from.x) + t * (to.x - mid.x));
      return { opacity: 1, transform: `translate(${x - 46}px, ${y - 6}px) rotate(${a}rad)` };
    });
    const anim = arrow.current.animate(frames, { duration: calm() ? 1 : 550, fill: 'forwards' });
    await anim.finished.catch(() => {});
  };

  const companion = async (id) => {
    let side = 1;
    const alive = () => run.current === id;
    const perch = (s, drop) => {
      const t = find('prompt');
      if (!t) return { x: window.innerWidth - W - 16, y: window.innerHeight - H - 16 };
      return { x: s > 0 ? t.r.right - W - 12 : t.r.left + 12, y: t.r.top - drop };
    };
    let p = perch(side, FEET);
    await go(p.x, p.y, 'run');
    while (alive()) {
      // sit facing the user, then stroll or jog to the other end
      setMode('sit');
      setFace(1);
      for (let i = 0; i < 30 && alive(); i++) {
        p = perch(side, HIP);
        place(p.x, p.y);
        await wait(300);
      }
      const typing = document.activeElement === find('prompt')?.el;
      if (!alive() || typing || calm() || !find('prompt')) continue;
      p = perch(side, FEET);
      place(p.x, p.y);
      side = -side;
      p = perch(side, FEET);
      await go(p.x, p.y, side > 0 ? 'run' : 'walk');
    }
  };

  const tour = async () => {
    const id = ++run.current;
    const alive = () => run.current === id;
    hideArrow();
    await go(24, window.innerHeight - H - 24);
    if (!alive()) return;
    setMode('idle');
    setFace(1);
    const start = await ask('Hi, I’m your study guide. Want me to show you around?', ['Show me', 'Skip']);
    if (!alive()) return;

    for (const step of STEPS) {
      if (start === 'Skip') break;
      const target = find(step.id);
      if (!target) continue;
      target.el.scrollIntoView({ block: 'nearest' });
      const r = target.el.getBoundingClientRect();
      const tip = { x: r.left + r.width / 2, y: r.bottom + 2 };
      const dir = tip.x > 280 ? 1 : -1; // stand left of the target when there is room
      const x = clamp(tip.x - dir * 190 - W / 2, 8, window.innerWidth - W - 8);
      const y = clamp(r.bottom + 120, 8, window.innerHeight - H - 8);
      await go(x, y, 'run');
      if (!alive()) return;

      const pivot = { x: x + (dir > 0 ? 58 : 62) * S, y: y + 88 * S };
      const angle = Math.atan2(tip.y - pivot.y, Math.abs(tip.x - pivot.x));
      setFace(dir);
      setAim((angle * 180) / Math.PI);
      setLoaded(true);
      setMode('aim');
      await wait(700);
      if (!alive()) return;
      setLoaded(false);
      await shoot({ x: pivot.x + dir * 40 * Math.cos(angle), y: pivot.y + 40 * Math.sin(angle) }, tip);
      if (!alive()) return;

      target.el.classList.add('guide-hit');
      const choice = await ask(step.text, ['Next', 'Skip']);
      target.el.classList.remove('guide-hit');
      hideArrow();
      setLoaded(true);
      if (!alive()) return;
      if (choice === 'Skip') break;
    }

    localStorage.setItem('guideSeen', '1');
    companion(id);
  };

  const greet = async () => {
  const id = ++run.current;
  const cx = window.innerWidth / 2 - W / 2;
  const cy = window.innerHeight / 2 - H / 2 - 40;

  setMode('idle');
  setFace(1);
  place(cx, cy);
  setBig(0.2);
  await wait(100);
  if (run.current !== id) return;

  sessionStorage.removeItem('greet');
  setBig(2.8); // pop up
  await wait(3000);
  if (run.current !== id) return;

  
  setBig(0); // back to normal size
  await go(24, window.innerHeight - H - 24, 'run');
  if (run.current !== id) return;
  if (localStorage.getItem('guideSeen')) companion(id);
  else tour();
};
  useEffect(() => {
    if (sessionStorage.getItem('greet')) greet();
else if (localStorage.getItem('guideSeen')) companion(++run.current);
else tour();
    return () => {
      run.current++;
      document.querySelectorAll('.guide-hit').forEach((e) => e.classList.remove('guide-hit'));
    };
  }, []);

  const poke = async () => {
    if (mode !== 'sit' || bubble) return;
    const choice = await ask('Need a hand? I can show you around again.', ['Show me', 'Close']);
    if (choice === 'Show me') tour();
  };

  const bw = 230;
  const below = mode !== 'sit' && pos.y + H + 130 < window.innerHeight;

  return (
    <>
    {big > 0 && (
  <div style={{ position: 'fixed', inset: 0, background: 'rgba(10,5,25,0.7)', zIndex: 999 }}>
    <div
      style={{
        position: 'absolute', top: 'calc(50% + 160px)', left: '50%', transform: 'translateX(-50%)',
        width: 'min(90vw, 640px)', padding: '20px 24px', borderRadius: 20,
        background: '#fff', color: '#2a1245', textAlign: 'center',
        fontSize: 32, fontWeight: 700,
      }}
    >
      HI !! Welcome to Skimo AI 😊
    </div>
  </div>
)}
      <div
        className={`guide ${mode}`}
        style={{
          transform: `translate(${pos.x}px, ${pos.y}px) scale(${big || 1})`,
          transition: `transform ${big ? 500 : pos.ms}ms ${big ? 'ease-out' : 'linear'}`,
          zIndex: 1000,
        }}
      >
        <Archer face={face} aim={mode === 'aim' ? aim : 25} loaded={mode === 'aim' && loaded} onClick={poke} />
      </div>

      <div ref={arrow} className="guide-arrow" aria-hidden="true">
        <svg width="46" height="12">
          <path d="M4 6H38" stroke="#6e3b30" strokeWidth="2.5" />
          <path d="M46 6L35 1V11Z" fill="#5b5560" />
          <path d="M0 1L11 6L0 11L4 6Z" fill="#8d76b8" />
        </svg>
      </div>

      {bubble && (
        <div
          className="guide-bubble"
          role="status"
          style={{
            zIndex: 1001,
            ...(big ? { top: window.innerHeight / 2 + 160 }
            : below ? { top: pos.y + H + 6 } : { bottom: window.innerHeight - pos.y + 6 }),
          }}
        >
          {bubble.text}
          <div>
            {bubble.buttons.map((b) => (
              <button key={b} onClick={() => reply(b)}>{b}</button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

function Archer({ face, aim, loaded, onClick }) {
  return (
    <svg className="g-svg" viewBox="0 0 120 140" width={W} height={H} onClick={onClick}
         role="button" aria-label="Study guide">
      <g transform={face < 0 ? 'translate(120 0) scale(-1 1)' : undefined}>
        <g className="g-body">
          {/* coat tail and quiver */}
          <path className="g-cape" d="M46 86Q24 108 14 124Q36 120 56 104Z" fill="#6f4f55" />
          <path d="M40 80L20 108L27 112L48 88Z" fill="#35282b" />

          <g className="g-leg g-back">
            <path d="M46 102H57L55 122H45Z" fill="#241f23" />
            <path d="M44 117H56V128Q60 132 55 133H43Z" fill="#59302a" />
          </g>
          <g className="g-leg g-front">
            <path d="M58 102H69L71 122H61Z" fill="#2f292e" />
            <path d="M60 117H72L73 127Q80 129 77 133H61Z" fill="#6b3a30" />
          </g>

          {/* shirt, vest, belt */}
          <path d="M45 78Q58 72 71 78L73 108Q58 113 43 108Z" fill="#f1ece6" />
          <path d="M45 78L55 80L54 108L43 106ZM71 78L62 80L63 109L73 106Z" fill="#7a5544" />
          <path d="M44 97H72V103H44Z" fill="#4a2a24" />
          <rect x="55" y="96" width="7" height="8" rx="1" fill="#c3a46a" />

          <g className="g-head">
            <path d="M30 46Q10 40 6 30Q18 56 33 60ZM82 46Q102 40 108 30Q96 56 80 60Z" fill="#ffd3b8" stroke="#c98f7c" />
            <ellipse cx="56" cy="50" rx="28" ry="29" fill="#ffdcc4" />
            {[45, 68].map((x) => (
              <g key={x} className="g-eye">
                <ellipse cx={x} cy="56" rx="6" ry="7.5" fill="#6b4a66" />
                <circle cx={x} cy="57" r="3" fill="#2c1c2b" />
                <circle cx={x + 2} cy="53" r="2" fill="#fff" />
                <path d={`M${x - 7} 50Q${x} 46 ${x + 7} 50`} stroke="#3b2a33" strokeWidth="2.5" fill="none" />
              </g>
            ))}
            <path d="M38 42L51 45M75 42L62 45" stroke="#6d5d66" strokeWidth="2" strokeLinecap="round" />
            <path d="M49 68Q57 77 65 68" stroke="#a9625c" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            {/* silver hair with swept fringe and flower */}
            <path d="M25 64Q14 20 50 15Q52 6 66 8Q58 11 62 16Q94 22 87 66L79 76Q84 56 77 40Q66 52 46 54Q56 46 58 36Q46 50 32 52Q30 62 34 74Z"
                  fill="#cbc1c6" stroke="#8f828b" strokeWidth="1.2" />
            <path d="M36 30Q50 18 68 22M40 38Q50 34 56 26" stroke="#eee8ea" strokeWidth="2" fill="none" />
            <g fill="#7d6aa8">
              {[[81, 30], [87, 35], [80, 39]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="5" />)}
              <circle cx="83" cy="35" r="2.5" fill="#d9cdea" />
            </g>
          </g>

          {/* bow and arm rotate together around the shoulder */}
          <g className="g-bow" style={{ transform: `rotate(${aim}deg)`, transformOrigin: '58px 88px' }}>
            <path d="M90 56Q102 64 103 76Q105 84 98 88Q105 92 103 100Q102 112 90 120"
                  stroke="#6e3b30" strokeWidth="4" fill="none" strokeLinecap="round" />
            <path d={loaded ? 'M90 56L68 88L90 120' : 'M90 56V120'} stroke="#3c3438" fill="none" />
            {loaded && <path d="M68 88H108M112 88L103 83V93Z" stroke="#6e3b30" strokeWidth="2.5" fill="#5b5560" />}
            <path d="M60 88H94" stroke="#f1ece6" strokeWidth="9" strokeLinecap="round" />
            <path d="M84 88H95" stroke="#59302a" strokeWidth="10" strokeLinecap="round" />
            <circle cx="98" cy="88" r="5" fill="#ffdcc4" />
          </g>
        </g>
      </g>
    </svg>
  );
}
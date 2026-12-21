import { useState } from 'react';
import Disclaimer from '../components/Disclaimer';

export default function Home() {
  const [input, setInput] = useState('');
  const charLimit = 10000;

  return (
    <div style={{ display: 'flex', height: '100vh' }}>
      <aside style={{ width: 220 }}>{/* Sidebar: profile, history, new chat */}</aside>
      <main style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
        <div style={{ flex: 1, overflowY: 'auto' }}>{/* chat messages */}</div>
        <div>
          <textarea
            value={input}
            maxLength={charLimit}
            onChange={(e) => setInput(e.target.value)}
          />
          <div>{input.length}/{charLimit}</div>
          <button>Upload</button>
          <button>Summarize</button>
          <button>Send</button>
          <Disclaimer />
        </div>
      </main>
    </div>
  );
}
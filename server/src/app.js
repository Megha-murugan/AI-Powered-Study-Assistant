const express = require('express');
const cors = require('cors');

const authRoutes = require('./routers/authRouter');
const chatRoutes = require('./routers/chatRouter');
const quizRoutes = require('./routers/quizRouter');
const flashcardRoutes = require('./routers/flashcardRouter');
const historyRoutes = require('./routers/historyRouter');
const libraryRoutes = require('./routers/libraryRouter');

const app = express();

app.use(cors({ origin: [process.env.CLIENT_URL || 'http://localhost:5173', 'http://127.0.0.1:5173'] }));
app.use(express.json({ limit: '2mb' }));

app.use('/api/auth', authRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/flashcards', flashcardRoutes);
app.use('/api/history', historyRoutes);
app.use('/api/library', libraryRoutes);

app.get('/api/health', (req, res) => res.json({ ok: true }));

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));

app.use((err, req, res, next) => {
  console.error(err.message);
  const status = err.status || 500;
  const message = err.friendly || status < 500 ? err.message : 'Something went wrong on our side. Please try again.';
  res.status(status).json({ error: message });
});

module.exports = app;
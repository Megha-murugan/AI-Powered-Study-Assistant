# Skimo AI 🏹

An AI-powered study assistant: your notes go in, and a summary, quiz and flashcards come out.

**Live demo:** https://skimo-ai.onrender.com
*(The free server sleeps when idle, so the first request can take about a minute.)*

Built by team **The Archers** during the INNOVI 2026 48-hour hackathon.

## Features

- Paste text or upload a PDF (up to 10,000 characters)
- AI summary and questions about your material
- Quizzes with 4 difficulty levels, a timer and explanations
- Weak topics shown as a chart after each quiz
- Flashcards for quick revision
- Chat, quiz and flashcard history, plus a study library
- An animated guide character that welcomes you

AI-generated content may contain errors.

## Screenshots

<!-- Add images to a "screenshots" folder, then uncomment these lines
![Home](screenshots/home.png)
![Quiz result](screenshots/result.png)
-->

## Tech stack

| Part | Tools |
|---|---|
| Frontend | React, Vite |
| Backend | Node.js, Express |
| Database | MongoDB (Mongoose) |
| AI | Google Gemini API |
| Auth | JWT, bcrypt |
| Hosting | Render, MongoDB Atlas |

## Run locally

You need Node.js, a MongoDB connection link and a Gemini API key.

```bash
git clone https://github.com/Megha-murugan/AI-Powered-Study-Assistant.git
cd AI-Powered-Study-Assistant
```

Create `server/.env`:

```
MONGO_URI=your_mongodb_link
JWT_SECRET=any_long_random_text
GEMINI_API_KEY=your_gemini_key
CLIENT_URL=http://localhost:5173
PORT=5000
```

Create `client/.env`:

```
VITE_API_URL=http://localhost:5000/api
```

Start the backend:

```bash
cd server
npm install
npm run dev
```

In a second terminal, start the frontend:

```bash
cd client
npm install
npm run dev
```

Open http://localhost:5173.

## Team

**Megha Murugan**: Frontend

**Mhaske Deepti**: Backend

**Worked on together:** feature planning, testing, error handling, API setup, database and deployment. We pair-programmed on one laptop.

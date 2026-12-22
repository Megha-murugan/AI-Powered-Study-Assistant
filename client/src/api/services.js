import api from './axios';

const call = async (fn) => {
  try {
    const r = await fn();
    return r.data;
  } catch (e) {
    if (!e.response) {
      throw new Error(e.code === 'ECONNABORTED'
        ? 'This is taking too long. Please try again.'
        : 'Cannot reach the server. Please check that the backend is running and try again.');
    }
    if (e.response.status === 401 && !String(e.config?.url).includes('/auth/')) {
      localStorage.clear();
      window.location.href = '/login';
    }
    if (e.response.status === 429) {
      throw new Error(e.response.data?.error || 'The AI is busy right now. Please wait a minute and try again.');
    }
    throw new Error(e.response.data?.error || 'Something went wrong. Please try again.');
  }
};

export const login = (email, password) => call(() => api.post('/auth/login', { email, password }));
export const signup = (name, email, password) => call(() => api.post('/auth/signup', { name, email, password }));

export const createChat = (content) => call(() => api.post('/chat', { content }));
export const getChat = (id) => call(() => api.get(`/chat/${id}`));
export const summarize = (id) => call(() => api.post(`/chat/${id}/summarize`));
export const ask = (id, question) => call(() => api.post(`/chat/${id}/ask`, { question }));
export const createTopicChat = (topic) => call(() => api.post('/chat/topic', { topic }));
export const askGeneral = (question) => call(() => api.post('/chat/general', { question }));
export const uploadPdf = (file) => {
  const fd = new FormData();
  fd.append('file', file);
  return call(() => api.post('/chat/upload', fd));
};

export const generateQuiz = (chatId, level, count) => call(() => api.post('/quiz/generate', { chatId, level, count }));
export const getQuiz = (id) => call(() => api.get(`/quiz/${id}`));
export const saveQuiz = (id, patch) => call(() => api.put(`/quiz/${id}`, patch));

export const generateCards = (chatId, level, count) => call(() => api.post('/flashcards/generate', { chatId, level, count }));
export const getCards = (id) => call(() => api.get(`/flashcards/${id}`));
export const saveCards = (id, patch) => call(() => api.put(`/flashcards/${id}`, patch));

export const getHistory = () => call(() => api.get('/history'));
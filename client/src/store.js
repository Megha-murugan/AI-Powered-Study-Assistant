export const getChat = () => JSON.parse(localStorage.getItem('activeChat') || 'null');
export const setChat = (c) => localStorage.setItem('activeChat', JSON.stringify(c));
export const clearChat = () => localStorage.removeItem('activeChat');

export const LEVELS = [
  { id: 'tier1', label: 'Tier 1', sub: 'Basic' },
  { id: 'tier2', label: 'Tier 2', sub: 'Medium' },
  { id: 'sss', label: 'SSS', sub: 'Hard' },
  { id: 'master', label: 'Master', sub: 'Very hard' },
];

export const STATUS = {
  unattempted: 'Unattempted',
  in_progress: 'In progress',
  paused: 'Paused',
  completed: 'Completed',
};

export const fmt = (s) => {
  s = Math.max(0, s);
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
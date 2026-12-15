// Fire-and-forget usage events -> POST /api/events (appended to profiles/{name}/usage.jsonl).
import axios from 'axios';
import { getActiveProfile } from './activeProfile';

const BASE = process.env.REACT_APP_API_URL ?? (process.env.NODE_ENV === 'production' ? '/api' : 'http://localhost:5000/api');

export function track(event, meta) {
  const profile = getActiveProfile();
  if (!profile) return;
  axios.post(`${BASE}/events`, { profile, event, meta }, { timeout: 5000 }).catch(() => {});
}

// Optional in-app feedback form (e.g. a Google Form). Set REACT_APP_FEEDBACK_URL at build time.
export const FEEDBACK_URL = process.env.REACT_APP_FEEDBACK_URL || '';

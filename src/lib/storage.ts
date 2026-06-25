import type { Analysis } from "@/lib/analyzer";

const SESSIONS_KEY = "ccx:sessions:v1";
const SETTINGS_KEY = "ccx:settings:v1";

export interface StoredSession {
  id: string;
  name: string;
  createdAt: number;
  jsonl: string;
  analysis: Analysis;
}

export interface Settings {
  apiKey?: string;
  model: string;
  baseUrl: string;
}

export const DEFAULT_SETTINGS: Settings = {
  model: "gpt-4o-mini",
  baseUrl: "https://api.openai.com/v1",
};

function isBrowser() {
  return typeof window !== "undefined";
}

export function listSessions(): StoredSession[] {
  if (!isBrowser()) return [];
  try {
    const raw = localStorage.getItem(SESSIONS_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as StoredSession[];
  } catch {
    return [];
  }
}

export function getSession(id: string): StoredSession | undefined {
  return listSessions().find((s) => s.id === id);
}

export function saveSession(s: StoredSession) {
  const all = listSessions().filter((x) => x.id !== s.id);
  all.unshift(s);
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(all.slice(0, 100)));
}

export function deleteSession(id: string) {
  const all = listSessions().filter((x) => x.id !== id);
  localStorage.setItem(SESSIONS_KEY, JSON.stringify(all));
}

export function clearAllSessions() {
  localStorage.removeItem(SESSIONS_KEY);
}

export function getSettings(): Settings {
  if (!isBrowser()) return DEFAULT_SETTINGS;
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(s: Settings) {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
}

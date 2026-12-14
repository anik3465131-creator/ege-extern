import type { AppData, Settings, Topic } from '../types'

export const STORAGE_KEY = 'ekstern:v1'

export const DEFAULT_SETTINGS: Settings = {
  apiKey: '',
  baseUrl: 'https://openrouter.ai/api/v1',
  model: 'google/gemini-2.5-flash',
}

export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function emptyData(): AppData {
  return {
    version: 1,
    settings: { ...DEFAULT_SETTINGS },
    topics: [],
    attempts: [],
    errors: {},
    activity: {},
    theme: 'light',
  }
}

function isTopic(value: unknown): value is Topic {
  if (!value || typeof value !== 'object') return false
  const t = value as Topic
  return typeof t.id === 'string' && typeof t.title === 'string' && !!t.lesson && Array.isArray(t.lesson.signs)
}

export function normalizeData(value: unknown): AppData {
  const parsed = (value && typeof value === 'object' ? value : {}) as Partial<AppData>
  const base = emptyData()
  return {
    ...base,
    ...parsed,
    version: 1,
    settings: { ...DEFAULT_SETTINGS, ...(parsed.settings ?? {}) },
    topics: Array.isArray(parsed.topics) ? parsed.topics.filter(isTopic) : [],
    attempts: Array.isArray(parsed.attempts) ? parsed.attempts : [],
    errors: parsed.errors && typeof parsed.errors === 'object' ? parsed.errors : {},
    activity: parsed.activity && typeof parsed.activity === 'object' ? parsed.activity : {},
    theme: parsed.theme === 'dark' ? 'dark' : 'light',
  }
}

export function loadData(): AppData {
  if (typeof window === 'undefined') return emptyData()
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return emptyData()
    return normalizeData(JSON.parse(raw))
  } catch {
    return emptyData()
  }
}

export function saveData(data: AppData): { ok: boolean; error?: string } {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
    return { ok: true }
  } catch (error) {
    const message =
      error instanceof Error && /quota/i.test(error.message)
        ? 'В браузере закончилось место для сохранения. Удалите старые конспекты или экспортируйте данные.'
        : 'Не удалось сохранить данные в этом браузере.'
    return { ok: false, error: message }
  }
}

export function todayKey(ts = Date.now()): string {
  const date = new Date(ts)
  const y = date.getFullYear()
  const m = String(date.getMonth() + 1).padStart(2, '0')
  const d = String(date.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AppData, Attempt, Quiz, Settings, Topic, View } from './types'
import { emptyData, loadData, normalizeData, saveData, todayKey, uid } from './lib/storage'
import { DEMO_TOPIC } from './lib/demo'

type ToastTone = 'success' | 'error' | 'info'

interface Toast {
  id: string
  message: string
  tone: ToastTone
}

interface AppContextValue {
  data: AppData
  view: View
  canBack: boolean
  navigate: (view: View, options?: { replace?: boolean }) => void
  back: () => void
  openSettings: () => void
  settingsOpen: boolean
  closeSettings: () => void
  toast: (message: string, tone?: ToastTone) => void
  toasts: Toast[]
  dismissToast: (id: string) => void
  updateSettings: (settings: Settings) => void
  toggleTheme: () => void
  requireKey: () => boolean
  addTopic: (topic: Topic) => void
  updateTopic: (topicId: string, patch: Partial<Topic>) => void
  deleteTopic: (topicId: string) => void
  saveQuiz: (topicId: string, quiz: Quiz) => void
  saveAttempt: (attempt: Attempt) => void
  markStudied: (topicId: string) => void
  startErrorQuiz: (topicId?: string) => void
  openDemo: () => void
  exportData: () => void
  importData: (text: string) => boolean
  resetData: () => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used within AppProvider')
  return ctx
}

function downloadJson(data: AppData) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  const date = new Date().toISOString().slice(0, 10)
  link.href = url
  link.download = `ekstern-backup-${date}.json`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => loadData())
  const [stack, setStack] = useState<View[]>([{ name: 'library' }])
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [toasts, setToasts] = useState<Toast[]>([])
  const firstSave = useRef(true)

  const view = stack[stack.length - 1]

  const toast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = uid('toast')
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }])
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  useEffect(() => {
    if (firstSave.current) {
      firstSave.current = false
    }
    const result = saveData(data)
    if (!result.ok && result.error) {
      setToasts((prev) => {
        if (prev.some((item) => item.message === result.error)) return prev
        return [...prev.slice(-2), { id: uid('toast'), message: result.error!, tone: 'error' }]
      })
    }
  }, [data])

  useEffect(() => {
    const root = document.documentElement
    root.classList.toggle('dark', data.theme === 'dark')
    root.style.colorScheme = data.theme
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', data.theme === 'dark' ? '#141613' : '#f3f4ef')
  }, [data.theme])

  const navigate = useCallback((next: View, options?: { replace?: boolean }) => {
    setStack((prev) => {
      const current = prev[prev.length - 1]
      if (JSON.stringify(current) === JSON.stringify(next)) return prev
      if (options?.replace) return [...prev.slice(0, -1), next]
      return [...prev, next].slice(-20)
    })
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [])

  const back = useCallback(() => {
    setStack((prev) => (prev.length > 1 ? prev.slice(0, -1) : prev))
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
  }, [])

  const updateData = useCallback((updater: (prev: AppData) => AppData) => {
    setData((prev) => updater(prev))
  }, [])

  const openSettings = useCallback(() => setSettingsOpen(true), [])
  const closeSettings = useCallback(() => setSettingsOpen(false), [])

  const updateSettings = useCallback(
    (settings: Settings) => {
      updateData((prev) => ({ ...prev, settings }))
      toast('Настройки сохранены', 'success')
    },
    [toast, updateData],
  )

  const toggleTheme = useCallback(() => {
    updateData((prev) => ({ ...prev, theme: prev.theme === 'dark' ? 'light' : 'dark' }))
  }, [updateData])

  const requireKey = useCallback(() => {
    if (data.settings.apiKey.trim() && data.settings.model.trim()) return true
    setSettingsOpen(true)
    toast('Сначала подключите ИИ — нужен ключ API', 'info')
    return false
  }, [data.settings.apiKey, data.settings.model, toast])

  const addTopic = useCallback(
    (topic: Topic) => {
      updateData((prev) => {
        const today = todayKey()
        return {
          ...prev,
          topics: [topic, ...prev.topics.filter((item) => item.id !== topic.id)],
          activity: { ...prev.activity, [today]: (prev.activity[today] ?? 0) + 1 },
        }
      })
      navigate({ name: 'lesson', topicId: topic.id })
      toast('Конспект готов — можно изучать', 'success')
    },
    [navigate, toast, updateData],
  )

  const updateTopic = useCallback(
    (topicId: string, patch: Partial<Topic>) => {
      updateData((prev) => ({
        ...prev,
        topics: prev.topics.map((topic) => (topic.id === topicId ? { ...topic, ...patch } : topic)),
      }))
    },
    [updateData],
  )

  const deleteTopic = useCallback(
    (topicId: string) => {
      updateData((prev) => {
        const errors = Object.fromEntries(
          Object.entries(prev.errors).filter(([, entry]) => entry.topicId !== topicId),
        )
        return {
          ...prev,
          topics: prev.topics.filter((topic) => topic.id !== topicId),
          attempts: prev.attempts.filter((attempt) => attempt.topicId !== topicId),
          errors,
        }
      })
      if (view.name === 'lesson' && view.topicId === topicId) {
        navigate({ name: 'library' }, { replace: true })
      }
      toast('Конспект удалён', 'info')
    },
    [navigate, toast, updateData, view],
  )

  const saveQuiz = useCallback(
    (topicId: string, quiz: Quiz) => {
      updateData((prev) => ({
        ...prev,
        topics: prev.topics.map((topic) =>
          topic.id === topicId ? { ...topic, quiz, quizAt: Date.now() } : topic,
        ),
      }))
    },
    [updateData],
  )

  const markStudied = useCallback(
    (topicId: string) => {
      updateData((prev) => ({
        ...prev,
        topics: prev.topics.map((topic) =>
          topic.id === topicId && !topic.studiedAt ? { ...topic, studiedAt: Date.now() } : topic,
        ),
      }))
    },
    [updateData],
  )

  const saveAttempt = useCallback(
    (attempt: Attempt) => {
      updateData((prev) => {
        const today = todayKey()
        const errors = { ...prev.errors }
        for (const record of attempt.records) {
          if (record.correct) {
            delete errors[record.key]
          } else {
            const previous = errors[record.key]
            errors[record.key] = {
              key: record.key,
              topicId: previous?.topicId ?? attempt.topicId,
              topicTitle: previous?.topicTitle ?? attempt.topicTitle,
              question: record.question,
              misses: (previous?.misses ?? 0) + 1,
              lastMissedAt: attempt.createdAt,
            }
          }
        }
        return {
          ...prev,
          attempts: [attempt, ...prev.attempts],
          topics: prev.topics.map((topic) =>
            topic.id === attempt.topicId
              ? {
                  ...topic,
                  lastAttemptId: attempt.id,
                  studiedAt: topic.studiedAt ?? Date.now(),
                }
              : topic,
          ),
          errors,
          activity: { ...prev.activity, [today]: (prev.activity[today] ?? 0) + 1 },
        }
      })
      navigate({ name: 'results', attemptId: attempt.id }, { replace: true })
    },
    [navigate, updateData],
  )

  const startErrorQuiz = useCallback(
    (topicId?: string) => {
      const hasErrors = Object.values(data.errors).some((entry) => !topicId || entry.topicId === topicId)
      if (!hasErrors) {
        toast('Ошибок пока нет — сначала пройдите тест', 'info')
        return
      }
      navigate({ name: 'quiz', topicId, mode: 'errors' })
    },
    [data.errors, navigate, toast],
  )

  const openDemo = useCallback(() => {
    const existing = data.topics.find((topic) => topic.id === DEMO_TOPIC.id)
    if (existing) {
      navigate({ name: 'lesson', topicId: existing.id })
      return
    }
    addTopic({
      ...DEMO_TOPIC,
      createdAt: Date.now(),
      quizAt: Date.now(),
    })
  }, [addTopic, data.topics, navigate])

  const exportData = useCallback(() => {
    downloadJson(data)
    toast('Резервная копия скачана', 'success')
  }, [data, toast])

  const importData = useCallback(
    (text: string) => {
      try {
        const parsed = JSON.parse(text)
        const next = normalizeData(parsed)
        if (!next.topics.length && !next.attempts.length) {
          toast('В файле не нашлось тем или попыток', 'error')
          return false
        }
        const theme = data.theme
        setData({ ...next, theme, settings: { ...next.settings, apiKey: data.settings.apiKey, baseUrl: data.settings.baseUrl, model: data.settings.model } })
        navigate({ name: 'library' }, { replace: true })
        toast(`Импортировано: ${next.topics.length} тем`, 'success')
        return true
      } catch {
        toast('Не удалось прочитать файл — нужен JSON из бэкапа', 'error')
        return false
      }
    },
    [data.settings.apiKey, data.settings.baseUrl, data.settings.model, data.theme, navigate, toast],
  )

  const resetData = useCallback(() => {
    setData((prev) => ({ ...emptyData(), theme: prev.theme }))
    navigate({ name: 'library' }, { replace: true })
    toast('Все данные удалены', 'info')
  }, [navigate, toast])

  const canBack = stack.length > 1

  const value = useMemo<AppContextValue>(
    () => ({
      data,
      view,
      canBack,
      navigate,
      back,
      openSettings,
      settingsOpen,
      closeSettings,
      toast,
      toasts,
      dismissToast,
      updateSettings,
      toggleTheme,
      requireKey,
      addTopic,
      updateTopic,
      deleteTopic,
      saveQuiz,
      saveAttempt,
      markStudied,
      startErrorQuiz,
      openDemo,
      exportData,
      importData,
      resetData,
    }),
    [
      addTopic,
      back,
      canBack,
      closeSettings,
      data,
      deleteTopic,
      dismissToast,
      exportData,
      importData,
      markStudied,
      navigate,
      openDemo,
      openSettings,
      requireKey,
      resetData,
      saveAttempt,
      saveQuiz,
      settingsOpen,
      startErrorQuiz,
      toast,
      toasts,
      toggleTheme,
      updateData,
      updateSettings,
      updateTopic,
      view,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

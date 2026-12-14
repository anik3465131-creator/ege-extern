import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Check,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  RotateCcw,
  Server,
  Sun,
  Trash2,
  Upload,
  Zap,
} from 'lucide-react'
import clsx from 'clsx'
import type { Settings } from '../types'
import { useApp } from '../store'
import { completionEndpoint, friendlyError, testConnection } from '../lib/ai'
import { pluralRu } from '../lib/format'
import { DEFAULT_SETTINGS } from '../lib/storage'
import { Badge, Button, Callout, Modal } from './ui'

const PRESETS: { id: string; name: string; note: string; settings: Settings }[] = [
  {
    id: 'openrouter',
    name: 'OpenRouter',
    note: 'Один ключ ко многим моделям',
    settings: { apiKey: '', baseUrl: 'https://openrouter.ai/api/v1', model: 'google/gemini-2.5-flash' },
  },
  {
    id: 'routerai',
    name: 'RouterAI',
    note: 'Российский шлюз, оплата в ₽',
    settings: { apiKey: '', baseUrl: 'https://routerai.ru/api/v1', model: 'google/gemini-3.8-flash' },
  },
  {
    id: 'proxyapi',
    name: 'ProxyAPI',
    note: 'Один ключ, оплата в ₽',
    settings: { apiKey: '', baseUrl: 'https://api.proxyapi.ru/v1', model: 'google/gemini-3.8-flash' },
  },
  {
    id: 'deepseek',
    name: 'DeepSeek',
    note: 'Прямой доступ, недорого',
    settings: { apiKey: '', baseUrl: 'https://api.deepseek.com', model: 'deepseek-chat' },
  },
  {
    id: 'openai',
    name: 'OpenAI',
    note: 'gpt-4o-mini или сильнее',
    settings: { apiKey: '', baseUrl: 'https://api.openai.com/v1', model: 'gpt-4o-mini' },
  },
]

const KEY_LINKS: { test: RegExp; label: string; url: string }[] = [
  { test: /routerai\.ru/i, label: 'routerai.ru/settings/keys', url: 'https://routerai.ru/settings/keys' },
  { test: /proxyapi\.ru/i, label: 'console.proxyapi.ru/keys', url: 'https://console.proxyapi.ru/keys' },
]

export function SettingsModal() {
  const {
    data,
    settingsOpen,
    closeSettings,
    updateSettings,
    toggleTheme,
    exportData,
    importData,
    resetData,
    toast,
  } = useApp()

  const [form, setForm] = useState<Settings>(data.settings)
  const [showKey, setShowKey] = useState(false)
  const [testing, setTesting] = useState(false)
  const [testResult, setTestResult] = useState<{ ok: boolean; text: string } | null>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [importConfirm, setImportConfirm] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (settingsOpen) {
      setForm(data.settings)
      setTestResult(null)
      setConfirmReset(false)
      setImportConfirm(null)
    }
  }, [data.settings, settingsOpen])

  const dirty =
    form.apiKey !== data.settings.apiKey ||
    form.baseUrl !== data.settings.baseUrl ||
    form.model !== data.settings.model

  const keyLink = KEY_LINKS.find((item) => item.test.test(form.baseUrl))

  const save = () => {
    updateSettings({
      apiKey: form.apiKey.trim(),
      baseUrl: form.baseUrl.trim() || DEFAULT_SETTINGS.baseUrl,
      model: form.model.trim() || DEFAULT_SETTINGS.model,
    })
    closeSettings()
  }

  const runTest = async () => {
    if (!form.apiKey.trim() || !form.model.trim()) {
      toast('Укажите ключ и модель, затем проверьте подключение', 'info')
      return
    }
    setTesting(true)
    setTestResult(null)
    try {
      const result = await testConnection(form)
      setTestResult({ ok: true, text: `Модель ответила за ${(result.ms / 1000).toFixed(1)} с` })
    } catch (error) {
      const friendly = friendlyError(error)
      setTestResult({ ok: false, text: `${friendly.message} ${friendly.hint ?? ''}`.trim() })
    } finally {
      setTesting(false)
    }
  }

  const readImport = async (file: File) => {
    try {
      const text = await file.text()
      setImportConfirm(text)
    } catch {
      toast('Не удалось прочитать файл', 'error')
    }
  }

  return (
    <Modal
      open={settingsOpen}
      onClose={closeSettings}
      title="Настройки"
      subtitle="Подключение модели и данные приложения"
      wide
      footer={
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-[11.5px] text-ink-3">
            {dirty ? 'Есть несохранённые изменения' : 'Все изменения сохранены'}
          </p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={closeSettings}>
              Закрыть
            </Button>
            <Button variant="primary" onClick={save} disabled={!dirty} icon={<Check className="size-4" />}>
              Сохранить
            </Button>
          </div>
        </div>
      }
    >
      <div className="grid gap-7">
        <section>
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <KeyRound className="size-4 text-accent" />
              <h3 className="text-[14px] font-semibold text-ink">Подключение ИИ</h3>
            </div>
            <span className="flex items-center gap-1.5 text-[11px] text-ink-3">
              <span className={clsx('size-1.5 rounded-full', data.settings.apiKey ? 'bg-ok' : 'bg-bad')} />
              {data.settings.apiKey ? 'ключ сохранён' : 'не подключено'}
            </span>
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-3">
            Подойдёт любой OpenAI-совместимый провайдер. Ключ хранится только в этом браузере и отправляется на
            выбранный Base URL.
          </p>

          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PRESETS.map((preset) => {
              const active = form.baseUrl.replace(/\/+$/, '') === preset.settings.baseUrl.replace(/\/+$/, '')
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setForm((prev) => ({
                      ...prev,
                      baseUrl: preset.settings.baseUrl,
                      model: preset.settings.model,
                    }))
                    setTestResult(null)
                  }}
                  className={clsx(
                    'rounded-[11px] border px-3 py-2.5 text-left transition-colors',
                    active
                      ? 'border-accent/40 bg-accent-soft'
                      : 'border-line bg-raised hover:border-line-strong',
                  )}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className={clsx('text-[12.5px] font-semibold', active ? 'text-accent' : 'text-ink')}>
                      {preset.name}
                    </span>
                    {active && <Check className="size-3.5 text-accent" />}
                  </span>
                  <span className="mt-0.5 block text-[11px] leading-snug text-ink-3">{preset.note}</span>
                </button>
              )
            })}
          </div>

          <div className="mt-4 grid gap-4">
            <div>
              <label htmlFor="api-key" className="label mb-1.5 block">
                API Key
              </label>
              <div className="relative">
                <input
                  id="api-key"
                  type={showKey ? 'text' : 'password'}
                  value={form.apiKey}
                  onChange={(event) => setForm((prev) => ({ ...prev, apiKey: event.target.value }))}
                  placeholder="sk-…"
                  spellCheck={false}
                  autoComplete="off"
                  className="field pr-11 font-mono text-[12.5px]"
                />
                <button
                  type="button"
                  onClick={() => setShowKey((value) => !value)}
                  aria-label={showKey ? 'Скрыть ключ' : 'Показать ключ'}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-ink-3 transition-colors hover:text-ink"
                >
                  {showKey ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                </button>
              </div>
              {keyLink && (
                <p className="mt-1.5 text-[11px] leading-relaxed text-ink-3">
                  Ключ создаётся в{' '}
                  <a
                    href={keyLink.url}
                    target="_blank"
                    rel="noreferrer"
                    className="font-medium text-accent underline-offset-2 hover:underline"
                  >
                    {keyLink.label}
                  </a>
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="base-url" className="label mb-1.5 block">
                  Base URL
                </label>
                <div className="relative">
                  <Server className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
                  <input
                    id="base-url"
                    value={form.baseUrl}
                    onChange={(event) => setForm((prev) => ({ ...prev, baseUrl: event.target.value }))}
                    placeholder="https://openrouter.ai/api/v1"
                    spellCheck={false}
                    autoComplete="off"
                    className="field pl-9 font-mono text-[12.5px]"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="model" className="label mb-1.5 block">
                  Модель
                </label>
                <input
                  id="model"
                  value={form.model}
                  onChange={(event) => setForm((prev) => ({ ...prev, model: event.target.value }))}
                  placeholder="google/gemini-2.5-flash"
                  spellCheck={false}
                  autoComplete="off"
                  className="field font-mono text-[12.5px]"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 rounded-[10px] bg-sunken px-3 py-2.5">
              <p className="min-w-0 flex-1 truncate font-mono text-[11px] text-ink-3">
                POST {completionEndpoint(form.baseUrl || DEFAULT_SETTINGS.baseUrl)}
              </p>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void runTest()}
                loading={testing}
                icon={<Zap className="size-3.5" />}
              >
                Проверить связь
              </Button>
            </div>

            {testResult && (
              <Callout
                tone={testResult.ok ? 'ok' : 'bad'}
                icon={testResult.ok ? <Check className="size-4" /> : <AlertTriangle className="size-4" />}
                title={testResult.ok ? 'Подключение работает' : 'Не удалось подключиться'}
              >
                {testResult.text}
              </Callout>
            )}

            <Callout tone="neutral" title="Если провайдер блокирует CORS">
              Запросы идут напрямую из браузера. OpenRouter, RouterAI, ProxyAPI и DeepSeek разрешают такие запросы.
              Для других провайдеров может понадобиться прокси-URL или отключение проверки CORS на стороне шлюза.
            </Callout>
          </div>
        </section>

        <section className="border-t border-line pt-6">
          <h3 className="text-[14px] font-semibold text-ink">Оформление</h3>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => data.theme === 'dark' && toggleTheme()}
              className={clsx(
                'flex items-center gap-3 rounded-[11px] border px-3.5 py-3 text-left transition-colors',
                data.theme === 'light' ? 'border-accent/40 bg-accent-soft' : 'border-line bg-raised hover:border-line-strong',
              )}
            >
              <Sun className={clsx('size-4', data.theme === 'light' ? 'text-accent' : 'text-ink-3')} />
              <span>
                <span className="block text-[13px] font-medium text-ink">Светлая</span>
                <span className="block text-[11px] text-ink-3">бумага и чернила</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => data.theme === 'light' && toggleTheme()}
              className={clsx(
                'flex items-center gap-3 rounded-[11px] border px-3.5 py-3 text-left transition-colors',
                data.theme === 'dark' ? 'border-accent/40 bg-accent-soft' : 'border-line bg-raised hover:border-line-strong',
              )}
            >
              <Moon className={clsx('size-4', data.theme === 'dark' ? 'text-accent' : 'text-ink-3')} />
              <span>
                <span className="block text-[13px] font-medium text-ink">Тёмная</span>
                <span className="block text-[11px] text-ink-3">для вечерних занятий</span>
              </span>
            </button>
          </div>
        </section>

        <section className="border-t border-line pt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-[14px] font-semibold text-ink">Данные</h3>
            <Badge tone="neutral">
              {data.topics.length} {pluralRu(data.topics.length, ['тема', 'темы', 'тем'])} · {data.attempts.length}{' '}
              {pluralRu(data.attempts.length, ['попытка', 'попытки', 'попыток'])}
            </Badge>
          </div>
          <p className="mt-1 text-[12px] leading-relaxed text-ink-3">
            Всё хранится локально. Перед сменой браузера или очисткой кэша скачайте резервную копию.
          </p>

          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <Button variant="secondary" onClick={exportData} icon={<Download className="size-4" />} full>
              Скачать резервную копию
            </Button>
            <Button
              variant="secondary"
              onClick={() => fileRef.current?.click()}
              icon={<Upload className="size-4" />}
              full
            >
              Импортировать JSON
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0]
                if (file) void readImport(file)
                event.target.value = ''
              }}
            />
          </div>

          {importConfirm && (
            <Callout
              className="mt-3"
              tone="warn"
              icon={<AlertTriangle className="size-4" />}
              title="Заменить текущие данные?"
              action={
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => setImportConfirm(null)}>
                    Отмена
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => {
                      const ok = importData(importConfirm)
                      setImportConfirm(null)
                      if (ok) closeSettings()
                    }}
                  >
                    Импортировать
                  </Button>
                </div>
              }
            >
              Темы и попытки будут заменены содержимым файла. Ключ API и тема оформления останутся прежними.
            </Callout>
          )}

          <div className="mt-4 border-t border-line pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 rounded-md text-[12px] text-ink-3 transition-colors hover:text-bad"
              >
                <Trash2 className="size-3.5" /> Удалить все данные приложения
              </button>
            ) : (
              <div className="rounded-[12px] border border-bad/25 bg-bad-soft px-4 py-3.5">
                <p className="text-[13px] font-medium text-ink">Удалить все конспекты, тесты и ошибки?</p>
                <p className="mt-0.5 text-[12px] text-ink-2">
                  Ключ API останется. Действие нельзя отменить — при необходимости сначала скачайте копию.
                </p>
                <div className="mt-2.5 flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => setConfirmReset(false)}>
                    Отмена
                  </Button>
                  <Button
                    size="sm"
                    className="bg-bad text-white hover:opacity-90 dark:text-[#241511]"
                    onClick={() => {
                      resetData()
                      setConfirmReset(false)
                      closeSettings()
                    }}
                  >
                    Удалить всё
                  </Button>
                </div>
              </div>
            )}
          </div>
        </section>

        <p className="flex items-center gap-1.5 border-t border-line pt-4 text-[11px] text-ink-3">
          <RotateCcw className="size-3" />
          Приложение не собирает аналитику и не отправляет данные на собственный сервер.
        </p>
      </div>
    </Modal>
  )
}

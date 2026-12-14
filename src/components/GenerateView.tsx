import { useEffect, useRef, useState } from 'react'
import { ArrowRight, KeyRound, Shuffle, Sparkles, WandSparkles } from 'lucide-react'
import clsx from 'clsx'
import { useApp } from '../store'
import { friendlyError, generateLesson } from '../lib/ai'
import { CODIFIER_SECTIONS, TOPIC_SUGGESTIONS } from '../lib/demo'
import { uid } from '../lib/storage'
import { Button, Callout, Spinner } from './ui'
import { GenerationPanel, LessonSkeleton } from './Loading'

export function GenerateView() {
  const { data, addTopic, requireKey, openSettings, toast } = useApp()
  const [topic, setTopic] = useState('')
  const [section, setSection] = useState('Авто')
  const [generating, setGenerating] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const stages = [
    'Проверяем тему по кодификатору',
    'Собираем определения и признаки',
    'Прогнозируем ловушки ЕГЭ',
    'Строим план №24 и примеры',
    'Оформляем слайды',
  ]
  const stageIndex = elapsed < 3 ? 0 : elapsed < 9 ? 1 : elapsed < 20 ? 2 : elapsed < 38 ? 3 : 4

  useEffect(() => {
    if (!generating) return
    const started = Date.now()
    setElapsed(0)
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [generating])

  const start = async () => {
    const value = topic.trim()
    if (value.length < 3) {
      toast('Введите тему из кодификатора — хотя бы 3 символа', 'error')
      return
    }
    if (!requireKey()) return

    setError(null)
    setGenerating(true)
    const controller = new AbortController()
    abortRef.current = controller

    try {
      const lesson = await generateLesson(
        data.settings,
        { topic: value, section: section === 'Авто' ? undefined : section },
        [],
        controller.signal,
      )
      addTopic({
        id: uid('topic'),
        title: lesson.title,
        section: lesson.section,
        createdAt: Date.now(),
        source: 'topic',
        sourceLabel: section === 'Авто' ? 'Сгенерировано по теме' : section,
        lesson,
      })
    } catch (caught) {
      if (controller.signal.aborted) {
        toast('Генерация остановлена', 'info')
      } else {
        setError(friendlyError(caught))
      }
    } finally {
      abortRef.current = null
      setGenerating(false)
    }
  }

  const randomTopic = () => {
    const next = TOPIC_SUGGESTIONS[Math.floor(Math.random() * TOPIC_SUGGESTIONS.length)]
    setTopic(next)
  }

  return (
    <div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[32px] leading-[1.05] font-semibold tracking-[-0.04em] text-ink sm:text-[38px]">
            Новая тема
          </h1>
          <p className="mt-2.5 max-w-[62ch] text-[14.5px] leading-relaxed text-ink-2">
            Нет презентации — не проблема. Введите тему из кодификатора: ИИ соберёт полноценный конспект и
            интерактивные слайды с нуля.
          </p>
        </div>
        <div className="flex items-center gap-2 text-[12px] text-ink-3">
          <span className={clsx('size-1.5 rounded-full', data.settings.apiKey ? 'bg-ok' : 'bg-bad')} />
          {data.settings.apiKey ? data.settings.model : 'ИИ не подключён'}
          <button type="button" onClick={openSettings} className="font-medium text-accent hover:underline">
            изменить
          </button>
        </div>
      </header>

      {!data.settings.apiKey && (
        <Callout
          className="mt-6"
          tone="warn"
          icon={<KeyRound className="size-4" />}
          title="Для генерации нужен ключ API"
          action={
            <Button variant="secondary" size="sm" onClick={openSettings}>
              Подключить
            </Button>
          }
        >
          Ключ OpenRouter или другого OpenAI-совместимого провайдера хранится только в этом браузере.
        </Callout>
      )}

      {error && (
        <Callout
          className="mt-6"
          tone="bad"
          title={error.message}
          action={
            <Button variant="secondary" size="sm" onClick={start}>
              Повторить
            </Button>
          }
        >
          {error.hint ?? 'Проверьте настройки модели и попробуйте снова.'}
        </Callout>
      )}

      {generating ? (
        <div className="mx-auto mt-8 max-w-3xl">
          <GenerationPanel
            title={`Собираем урок «${topic.trim()}»`}
            stages={stages}
            stageIndex={stageIndex}
            elapsed={elapsed}
            onCancel={() => {
              abortRef.current?.abort()
              setGenerating(false)
            }}
            note="Модель сверяет формулировки с кодификатором и критериями ФИПИ. Не закрывайте вкладку."
          />
          <LessonSkeleton />
        </div>
      ) : (
        <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="min-w-0">
            <div className="rounded-[18px] border border-line bg-surface p-5 sm:p-6">
              <label htmlFor="topic" className="label mb-2.5 block">
                Тема из кодификатора ЕГЭ
              </label>
              <div className="relative">
                <Sparkles className="pointer-events-none absolute top-1/2 left-4 size-5 -translate-y-1/2 text-accent" />
                <input
                  id="topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter') void start()
                  }}
                  placeholder="Например: Политическая элита"
                  className="h-14 w-full rounded-[13px] border border-line-strong bg-raised pr-4 pl-12 text-[17px] text-ink transition-[border-color,box-shadow] placeholder:text-ink-3 focus:border-accent focus:ring-[3px] focus:ring-accent/15 focus:outline-none"
                  autoComplete="off"
                />
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-1.5">
                <span className="mr-1 text-[11.5px] text-ink-3">Часто берут:</span>
                {TOPIC_SUGGESTIONS.slice(0, 5).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setTopic(suggestion)}
                    className={clsx(
                      'rounded-full border px-2.5 py-1 text-[11.5px] transition-colors',
                      topic === suggestion
                        ? 'border-accent/40 bg-accent-soft text-accent'
                        : 'border-line bg-raised text-ink-2 hover:border-line-strong hover:text-ink',
                    )}
                  >
                    {suggestion}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={randomTopic}
                  className="inline-flex items-center gap-1 rounded-full border border-transparent px-2 py-1 text-[11.5px] text-ink-3 transition-colors hover:text-accent"
                >
                  <Shuffle className="size-3" /> Другая
                </button>
              </div>

              <div className="mt-6 grid gap-4 border-t border-line pt-5 sm:grid-cols-[220px_minmax(0,1fr)] sm:items-center">
                <div>
                  <label htmlFor="section" className="mb-1.5 block text-[12px] font-medium text-ink-2">
                    Раздел кодификатора
                  </label>
                  <select
                    id="section"
                    value={section}
                    onChange={(event) => setSection(event.target.value)}
                    className="field h-10 py-1.5 text-[13px]"
                  >
                    <option value="Авто">Определить автоматически</option>
                    {CODIFIER_SECTIONS.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                </div>
                <p className="text-[12px] leading-relaxed text-ink-3">
                  Раздел нужен только для точной навигации. Если сомневаетесь — оставьте «автоматически», модель
                  определит его сама.
                </p>
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-[12px] text-ink-3">
                Конспект, план №24, примеры №19 и 8–10 слайдов — за один запрос.
              </p>
              <Button
                variant="primary"
                size="lg"
                onClick={() => void start()}
                icon={<WandSparkles className="size-4.5" />}
                trailing={<ArrowRight className="size-4" />}
              >
                Сгенерировать урок и слайды
              </Button>
            </div>

            <section className="mt-9">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="text-[16px] font-semibold text-ink">Популярные темы для экстерна</h2>
                <span className="text-[11.5px] text-ink-3">по кодификатору</span>
              </div>
              <div className="mt-3 grid gap-2 border-t border-line pt-2 sm:grid-cols-2">
                {TOPIC_SUGGESTIONS.slice(5).map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setTopic(suggestion)
                      document.getElementById('topic')?.focus()
                    }}
                    className="group flex items-center justify-between gap-3 border-b border-line py-2.5 text-left text-[13px] text-ink-2 transition-colors hover:text-ink"
                  >
                    {suggestion}
                    <ArrowRight className="size-3.5 text-ink-3 opacity-0 transition-opacity group-hover:opacity-100" />
                  </button>
                ))}
              </div>
            </section>
          </div>

          <aside className="grid content-start gap-4">
            <section className="rounded-[16px] border border-line bg-surface p-5">
              <p className="label">Структура урока</p>
              <ol className="mt-3.5 grid gap-4">
                {[
                  ['№18', 'Признаки понятия', 'Минимум три обязательных — в формулировках для экзамена.'],
                  ['!', 'Ловушки ЕГЭ', 'Где путаются выпускники и как отвечать правильно.'],
                  ['№24', 'Сложный план', 'Готовый план с выделением обязательных пунктов.'],
                  ['№19', 'Примеры', 'Реалии РФ и модель «государство Z».'],
                  ['→', 'Слайды и тест', '8–10 карточек и тест ФИПИ после изучения.'],
                ].map(([task, title, text]) => (
                  <li key={title} className="flex gap-3">
                    <span className="mt-0.5 grid h-6 min-w-9 shrink-0 place-items-center rounded-[6px] bg-accent-soft px-1.5 text-[10px] font-semibold text-accent tabular">
                      {task}
                    </span>
                    <div>
                      <p className="text-[12.5px] font-medium text-ink">{title}</p>
                      <p className="mt-0.5 text-[11.5px] leading-relaxed text-ink-3">{text}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </section>

            <section className="dot-grid rounded-[16px] border border-line bg-surface p-5">
              <p className="label">Без презентации — не поверхностно</p>
              <p className="mt-2.5 text-[12.5px] leading-relaxed text-ink-2">
                Модель работает по кодификатору и критериям ФИПИ, а не пересказывает случайную статью. В конспекте
                будут точные определения, функции, виды и примеры.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[11.5px] text-ink-3">
                <Spinner className="size-3.5 text-accent" />
                Проверка формата ответа встроена
              </div>
            </section>

            <section className="rounded-[16px] border border-line bg-sunken p-4">
              <p className="text-[11.5px] leading-relaxed text-ink-3">
                Совет: после урока пройдите тест. Ошибки автоматически попадут в тренажёр, и вы сможете вернуться к
                ним перед экзаменом.
              </p>
            </section>
          </aside>
        </div>
      )}
    </div>
  )
}

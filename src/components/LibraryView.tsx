import { useMemo } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  FileUp,
  FolderOpen,
  LayoutList,
  RotateCcw,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react'
import clsx from 'clsx'
import { useApp } from '../store'
import type { Topic } from '../types'
import { fmtDateFull, pluralRu } from '../lib/format'
import { todayKey } from '../lib/storage'
import { Badge, Button, ProgressBar } from './ui'

function lastDays(count: number): { key: string; label: string }[] {
  const days: { key: string; label: string }[] = []
  const formatter = new Intl.DateTimeFormat('ru-RU', { weekday: 'short' })
  for (let offset = count - 1; offset >= 0; offset--) {
    const date = new Date()
    date.setHours(12, 0, 0, 0)
    date.setDate(date.getDate() - offset)
    days.push({ key: todayKey(date.getTime()), label: formatter.format(date).replace('.', '') })
  }
  return days
}

function TopicRow({
  topic,
  percent,
  onOpen,
}: {
  topic: Topic
  percent: number | null
  onOpen: () => void
}) {
  const status =
    percent !== null
      ? percent >= 80
        ? { label: 'Сильная тема', tone: 'ok' as const }
        : percent >= 55
          ? { label: 'Нужно повторить', tone: 'warn' as const }
          : { label: 'Слабое место', tone: 'bad' as const }
      : topic.studiedAt
        ? { label: 'Изучена', tone: 'accent' as const }
        : { label: 'Новая', tone: 'neutral' as const }

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-line py-4 text-left transition-colors hover:bg-surface sm:grid-cols-[minmax(0,1fr)_140px_auto] sm:px-2"
    >
      <div className="min-w-0">
        <div className="flex items-center gap-2">
          <span className="truncate text-[15px] font-medium text-ink">{topic.title}</span>
          {topic.source === 'demo' && <Badge tone="neutral">демо</Badge>}
        </div>
        <p className="mt-0.5 truncate text-[12px] text-ink-3">
          {topic.lesson.section} · {fmtDateFull(topic.createdAt)}
          {topic.source === 'file' ? ' · из файла' : ''}
        </p>
      </div>

      <div className="hidden sm:block">
        {percent !== null ? (
          <>
            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] text-ink-3">последний тест</span>
              <span className="text-[11px] font-semibold text-ink-2 tabular">{percent}%</span>
            </div>
            <ProgressBar
              value={percent}
              tone={percent >= 80 ? 'ok' : percent >= 55 ? 'accent' : 'bad'}
              className="mt-1.5"
              label={`Результат теста по теме ${topic.title}`}
            />
          </>
        ) : (
          <span className="text-[12px] text-ink-3">тест не пройден</span>
        )}
      </div>

      <div className="flex items-center gap-2.5">
        <Badge tone={status.tone}>{status.label}</Badge>
        <ArrowUpRight className="size-4 text-ink-3 transition-[color,transform] group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-accent" />
      </div>
    </button>
  )
}

export function LibraryView() {
  const { data, navigate, openDemo, startErrorQuiz, openSettings } = useApp()
  const attemptById = useMemo(
    () => new Map(data.attempts.map((attempt) => [attempt.id, attempt])),
    [data.attempts],
  )
  const topics = useMemo(
    () => [...data.topics].sort((a, b) => b.createdAt - a.createdAt),
    [data.topics],
  )

  const scores = topics.map((topic) => {
    const attempt = topic.lastAttemptId ? attemptById.get(topic.lastAttemptId) : undefined
    return { topic, percent: attempt?.percent ?? null, attempt }
  })
  const attempted = scores.filter((item) => item.percent !== null)
  const average = attempted.length
    ? Math.round(attempted.reduce((sum, item) => sum + (item.percent ?? 0), 0) / attempted.length)
    : null
  const errorEntries = Object.values(data.errors).sort(
    (a, b) => b.misses - a.misses || b.lastMissedAt - a.lastMissedAt,
  )
  const continueItem =
    [...scores].sort((a, b) => {
      const aTime = a.attempt?.createdAt ?? a.topic.studiedAt ?? a.topic.createdAt
      const bTime = b.attempt?.createdAt ?? b.topic.studiedAt ?? b.topic.createdAt
      return bTime - aTime
    })[0] ?? null

  const days = lastDays(7)
  const maxActivity = Math.max(1, ...days.map((day) => data.activity[day.key] ?? 0))
  const totalActions = Object.values(data.activity).reduce((sum, value) => sum + value, 0)

  return (
    <div>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[32px] leading-[1.05] font-semibold tracking-[-0.04em] text-ink sm:text-[38px]">
            Библиотека тем
          </h1>
          <p className="mt-2.5 max-w-[58ch] text-[14.5px] leading-relaxed text-ink-2">
            Конспекты по кодификатору, планы №24 и тесты ФИПИ. Одна тема — один понятный шаг к 80+.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button
            variant="secondary"
            onClick={() => navigate({ name: 'generate' })}
            icon={<Sparkles className="size-4" />}
          >
            Новая тема
          </Button>
          <Button variant="primary" onClick={() => navigate({ name: 'upload' })} icon={<FileUp className="size-4" />}>
            Из файла
          </Button>
        </div>
      </header>

      <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-5 border-y border-line py-5 sm:grid-cols-4">
        <div>
          <dt className="text-[11.5px] text-ink-3">Тем в библиотеке</dt>
          <dd className="mt-1 text-[24px] leading-none font-semibold text-ink tabular">
            {topics.length}
            <span className="ml-1.5 text-[11px] font-normal text-ink-3">
              {pluralRu(topics.length, ['тема', 'темы', 'тем'])}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-[11.5px] text-ink-3">Пройдено тестов</dt>
          <dd className="mt-1 text-[24px] leading-none font-semibold text-ink tabular">
            {data.attempts.length}
            <span className="ml-1.5 text-[11px] font-normal text-ink-3">
              {pluralRu(data.attempts.length, ['попытка', 'попытки', 'попыток'])}
            </span>
          </dd>
        </div>
        <div>
          <dt className="text-[11.5px] text-ink-3">Средний результат</dt>
          <dd className="mt-1 flex items-baseline gap-1 text-[24px] leading-none font-semibold text-ink tabular">
            {average ?? '—'}
            {average !== null && <span className="text-[13px] text-ink-3">%</span>}
          </dd>
        </div>
        <div>
          <dt className="text-[11.5px] text-ink-3">В банке ошибок</dt>
          <dd className="mt-1 text-[24px] leading-none font-semibold text-ink tabular">
            {errorEntries.length}
            <span className="ml-1.5 text-[11px] font-normal text-ink-3">
              {pluralRu(errorEntries.length, ['задание', 'задания', 'заданий'])}
            </span>
          </dd>
        </div>
      </dl>

      {topics.length === 0 ? (
        <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <section className="dot-grid relative overflow-hidden rounded-[20px] border border-line bg-surface px-6 py-9 sm:px-9 sm:py-11">
            <div className="max-w-[46ch]">
              <span className="inline-flex size-12 items-center justify-center rounded-[14px] bg-accent-soft text-accent">
                <FolderOpen className="size-6" />
              </span>
              <h2 className="mt-5 text-[26px] leading-tight font-semibold tracking-[-0.03em] text-ink">
                Начните с одной темы
              </h2>
              <p className="mt-2.5 text-[14px] leading-relaxed text-ink-2">
                Загрузите презентацию или скриншоты — ИИ соберёт конспект, ловушки, план №24 и примеры. Или введите
                тему из кодификатора, если материала нет.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Button variant="primary" onClick={() => navigate({ name: 'upload' })} icon={<FileUp className="size-4" />}>
                  Загрузить файл
                </Button>
                <Button variant="secondary" onClick={() => navigate({ name: 'generate' })}>
                  Ввести тему
                </Button>
              </div>
              <button
                type="button"
                onClick={openDemo}
                className="mt-4 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-ink-3 transition-colors hover:text-accent"
              >
                <BookOpen className="size-3.5" /> Посмотреть демо-урок
              </button>
            </div>

            <ol className="mt-10 grid gap-4 border-t border-line pt-6 sm:grid-cols-3">
              {[
                ['01', 'Файл', 'PPTX, PDF или скриншоты слайдов'],
                ['02', 'Конспект', 'Признаки, ловушки, план и примеры'],
                ['03', 'Тест', '10–12 заданий с проверкой по ФИПИ'],
              ].map(([number, title, text]) => (
                <li key={number} className="flex gap-2.5">
                  <span className="text-[11px] font-semibold text-accent tabular">{number}</span>
                  <div>
                    <p className="text-[13px] font-semibold text-ink">{title}</p>
                    <p className="mt-0.5 text-[12px] leading-relaxed text-ink-3">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>

          <aside className="rounded-[18px] border border-line bg-surface p-5">
            <p className="label">Что попадёт в конспект</p>
            <ul className="mt-4 grid gap-4">
              {[
                ['№18', 'Минимум 3 признака понятия', 'accent'],
                ['№24', 'Сложный план с обязательными пунктами', 'mark'],
                ['№19', 'Примеры с субъектом и результатом', 'ok'],
              ].map(([task, text, tone]) => (
                <li key={task} className="flex gap-3">
                  <span
                    className={clsx(
                      'grid h-7 min-w-9 shrink-0 place-items-center rounded-[7px] px-1.5 text-[10.5px] font-semibold tabular',
                      tone === 'accent' && 'bg-accent-soft text-accent',
                      tone === 'mark' && 'bg-mark text-mark-ink',
                      tone === 'ok' && 'bg-ok-soft text-ok',
                    )}
                  >
                    {task}
                  </span>
                  <p className="text-[12.5px] leading-relaxed text-ink-2">{text}</p>
                </li>
              ))}
            </ul>
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-[12px] leading-relaxed text-ink-3">
                Ключ API хранится только в вашем браузере. Подключите модель в настройках.
              </p>
              <Button variant="ghost" size="sm" full className="mt-2 justify-start" onClick={openSettings}>
                Настройки ИИ
              </Button>
            </div>
          </aside>
        </div>
      ) : (
        <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0">
            {continueItem && (
              <section>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <p className="label">Продолжить</p>
                  <span className="text-[11.5px] text-ink-3">
                    {continueItem.attempt
                      ? `тест ${fmtDateFull(continueItem.attempt.createdAt)}`
                      : 'конспект готов'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'lesson', topicId: continueItem.topic.id })}
                  className="group flex w-full items-center gap-4 rounded-[18px] border border-line bg-surface p-4 text-left transition-[border-color,background-color] hover:border-line-strong hover:bg-raised sm:p-5"
                >
                  <span className="grid size-11 shrink-0 place-items-center rounded-[12px] bg-accent-soft text-accent">
                    <BookOpen className="size-5" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[16px] font-semibold text-ink">{continueItem.topic.title}</span>
                    <span className="mt-0.5 block truncate text-[12.5px] text-ink-3">
                      {continueItem.topic.lesson.section} ·{' '}
                      {continueItem.percent !== null
                        ? `последний результат ${continueItem.percent}%`
                        : 'изучите материал и пройдите тест'}
                    </span>
                  </span>
                  <span className="hidden items-center gap-3 sm:flex">
                    {continueItem.percent !== null && (
                      <span className="text-[20px] font-semibold text-ink tabular">{continueItem.percent}%</span>
                    )}
                    <span className="grid size-9 place-items-center rounded-full border border-line text-ink-2 transition-colors group-hover:border-accent group-hover:bg-accent group-hover:text-accent-ink">
                      <ArrowRight className="size-4" />
                    </span>
                  </span>
                  <ArrowRight className="size-4 text-ink-3 sm:hidden" />
                </button>
              </section>
            )}

            <section className="mt-8">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <LayoutList className="size-4 text-ink-3" />
                  <h2 className="text-[16px] font-semibold text-ink">Все темы</h2>
                  <span className="text-[12px] text-ink-3 tabular">{topics.length}</span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate({ name: 'upload' })}
                  className="text-[12.5px] font-medium text-accent hover:underline"
                >
                  Добавить тему
                </button>
              </div>
              <div className="mt-2 border-t border-line">
                {scores.map(({ topic, percent }) => (
                  <TopicRow
                    key={topic.id}
                    topic={topic}
                    percent={percent}
                    onOpen={() => navigate({ name: 'lesson', topicId: topic.id })}
                  />
                ))}
              </div>
            </section>
          </div>

          <aside className="grid content-start gap-4">
            <section className="rounded-[16px] border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <RotateCcw className="size-4 text-ink-3" />
                  <p className="text-[13px] font-semibold text-ink">Банк ошибок</p>
                </div>
                <Badge tone={errorEntries.length ? 'bad' : 'neutral'}>{errorEntries.length}</Badge>
              </div>
              {errorEntries.length ? (
                <>
                  <ul className="mt-3 grid gap-2.5">
                    {errorEntries.slice(0, 2).map((entry) => (
                      <li key={entry.key} className="border-t border-line pt-2.5 first:border-0 first:pt-0">
                        <p className="line-clamp-2 text-[12px] leading-relaxed text-ink-2">
                          {entry.question.kind === 'open' ? entry.question.prompt : entry.question.stem}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-3">
                          {entry.topicTitle} · {entry.misses} {pluralRu(entry.misses, ['ошибка', 'ошибки', 'ошибок'])}
                        </p>
                      </li>
                    ))}
                  </ul>
                  <Button
                    variant="secondary"
                    size="sm"
                    full
                    className="mt-3"
                    onClick={() => startErrorQuiz()}
                    icon={<Target className="size-3.5" />}
                  >
                    Повторить ошибки
                  </Button>
                </>
              ) : (
                <p className="mt-2.5 text-[12px] leading-relaxed text-ink-3">
                  Пока пусто. Ошибки из тестов соберутся сюда, чтобы вы вернулись к слабым местам.
                </p>
              )}
            </section>

            <section className="rounded-[16px] border border-line bg-surface p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="size-4 text-ink-3" />
                  <p className="text-[13px] font-semibold text-ink">Активность</p>
                </div>
                <span className="text-[11px] text-ink-3">7 дней</span>
              </div>
              <div className="mt-4 flex h-20 items-end justify-between gap-1.5">
                {days.map((day) => {
                  const count = data.activity[day.key] ?? 0
                  const isToday = day.key === todayKey()
                  return (
                    <div key={day.key} className="flex flex-1 flex-col items-center gap-1.5" title={`${day.key}: ${count}`}>
                      <div className="flex h-14 w-full items-end rounded-[3px] bg-sunken">
                        <div
                          className={clsx('w-full rounded-[3px] transition-[height]', isToday ? 'bg-accent' : 'bg-line-strong')}
                          style={{ height: `${Math.max(6, (count / maxActivity) * 100)}%` }}
                        />
                      </div>
                      <span className={clsx('text-[9.5px]', isToday ? 'font-semibold text-ink' : 'text-ink-3')}>
                        {day.label}
                      </span>
                    </div>
                  )
                })}
              </div>
              <p className="mt-2 border-t border-line pt-2.5 text-[11.5px] text-ink-3">
                {totalActions} действий за всё время
              </p>
            </section>

            <section className="rounded-[16px] border border-line bg-surface p-4">
              <p className="label">Цель</p>
              <p className="mt-2 flex items-baseline gap-1 text-[24px] leading-none font-semibold text-ink tabular">
                80<span className="text-[14px] text-ink-3">+</span>
              </p>
              <p className="mt-2 text-[12px] leading-relaxed text-ink-3">
                {attempted.length
                  ? `Средний результат по темам — ${average}%. Ошибки в банке: ${errorEntries.length}.`
                  : 'Сначала закрепите одну тему тестом — появятся данные для динамики.'}
              </p>
              {attempted.length > 0 && (
                <ProgressBar
                  value={average ?? 0}
                  tone={(average ?? 0) >= 80 ? 'ok' : 'accent'}
                  className="mt-3"
                  label="Средний результат к цели 80"
                />
              )}
            </section>
          </aside>
        </div>
      )}
    </div>
  )
}

import { useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  Clock3,
  History,
  RotateCcw,
  Target,
  TrendingDown,
  TrendingUp,
  X,
} from 'lucide-react'
import clsx from 'clsx'
import { useApp } from '../store'
import type { Attempt, ErrorEntry, Topic } from '../types'
import { fmtDateFull, fmtDuration, pluralRu } from '../lib/format'
import { Badge, Button, ProgressBar } from './ui'

function verdict(percent: number): { title: string; text: string; tone: 'ok' | 'warn' | 'bad' } {
  if (percent >= 80) return { title: 'Уверенный уровень', text: 'Так держать: темп и точность достаточны для 80+.', tone: 'ok' }
  if (percent >= 55) return { title: 'Средний уровень', text: 'Основа есть — разберите ошибки и закрепите формулировки.', tone: 'warn' }
  return { title: 'Нужна база', text: 'Вернитесь к конспекту: признаки, ловушки и план №24.', tone: 'bad' }
}

function AttemptRow({ attempt, onOpen }: { attempt: Attempt; onOpen: () => void }) {
  const tone = attempt.percent >= 80 ? 'ok' : attempt.percent >= 55 ? 'accent' : 'bad'
  return (
    <button
      type="button"
      onClick={onOpen}
      className="grid w-full grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-line py-3.5 text-left transition-colors hover:bg-surface sm:grid-cols-[minmax(0,1fr)_120px_auto] sm:px-2"
    >
      <div className="min-w-0">
        <p className="truncate text-[13.5px] font-medium text-ink">{attempt.topicTitle}</p>
        <p className="mt-0.5 text-[11.5px] text-ink-3">
          {fmtDateFull(attempt.createdAt)} · {fmtDuration(attempt.durationSec)} ·{' '}
          {attempt.mode === 'errors' ? 'тренажёр ошибок' : 'полный тест'}
        </p>
      </div>
      <div className="hidden sm:block">
        <ProgressBar value={attempt.percent} tone={tone} height={5} label={`Результат ${attempt.percent}%`} />
        <p className="mt-1 text-[10.5px] text-ink-3 tabular">
          часть 1: {attempt.part1Correct}/{attempt.part1Total}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span className="text-[14px] font-semibold text-ink tabular">{attempt.percent}%</span>
        <ChevronDown className="size-4 -rotate-90 text-ink-3" />
      </div>
    </button>
  )
}

function ErrorRow({ entry }: { entry: ErrorEntry }) {
  const [open, setOpen] = useState(false)
  const question = entry.question
  const prompt = question.kind === 'open' ? question.prompt : question.stem
  let answerText = ''
  if (question.kind === 'open') answerText = question.reference
  else if (question.kind === 'match')
    answerText = question.answer.map((value, index) => `${'АБВГДЕ'[index]}—${value + 1}`).join(', ')
  else answerText = question.options.filter((_, index) => question.answer.includes(index)).map((option) => `• ${option}`).join('\n')
  return (
    <li className="border-b border-line">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-start gap-3 py-3.5 text-left"
        aria-expanded={open}
      >
        <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-bad-soft text-bad">
          <X className="size-3" strokeWidth={3} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 block text-[13px] leading-relaxed text-ink-2">{prompt}</span>
          <span className="mt-0.5 block text-[11px] text-ink-3">
            {entry.topicTitle} · {entry.misses} {pluralRu(entry.misses, ['ошибка', 'ошибки', 'ошибок'])} ·{' '}
            {fmtDateFull(entry.lastMissedAt)}
          </span>
        </span>
        <ChevronDown className={clsx('mt-1 size-4 shrink-0 text-ink-3 transition-transform', open && 'rotate-180')} />
      </button>
      {open && (
        <div className="animate-fade mb-3 ml-9 rounded-[10px] border border-line bg-sunken px-3.5 py-3">
          <p className="label">Правильный ответ</p>
          <p className="mt-1.5 text-[12.5px] leading-relaxed whitespace-pre-line text-ink-2">{answerText}</p>
          {question.kind !== 'open' && question.explanation && (
            <>
              <p className="mt-3 label">Разбор</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-2">{question.explanation}</p>
            </>
          )}
          {question.kind === 'open' && (
            <p className="mt-2 text-[11.5px] leading-relaxed text-ink-3">
              Критерии: {question.criteria.join('; ')}
            </p>
          )}
        </div>
      )}
    </li>
  )
}

function TopicStat({ topic, attempts, onOpen }: { topic: Topic; attempts: Attempt[]; onOpen: () => void }) {
  const latest = topic.lastAttemptId ? attempts.find((attempt) => attempt.id === topic.lastAttemptId) : undefined
  const own = attempts.filter((attempt) => attempt.topicId === topic.id)
  const best = own.length ? Math.max(...own.map((attempt) => attempt.percent)) : null
  const trend =
    own.length >= 2
      ? own[0].percent - own[1].percent
      : null
  const percent = latest?.percent ?? null
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 border-b border-line py-3.5">
      <div className="min-w-0">
        <p className="truncate text-[13.5px] font-medium text-ink">{topic.title}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-ink-3">
          <span>{own.length} {pluralRu(own.length, ['попытка', 'попытки', 'попыток'])}</span>
          {best !== null && <span>лучший {best}%</span>}
          {trend !== null && trend !== 0 && (
            <span className={clsx('inline-flex items-center gap-0.5 font-medium', trend > 0 ? 'text-ok' : 'text-bad')}>
              {trend > 0 ? <TrendingUp className="size-3" /> : <TrendingDown className="size-3" />}
              {trend > 0 ? '+' : ''}
              {trend}
            </span>
          )}
        </p>
      </div>
      <div className="flex items-center gap-2.5">
        {percent !== null ? (
          <span className="w-10 text-right text-[14px] font-semibold text-ink tabular">{percent}%</span>
        ) : (
          <Badge tone="neutral">нет теста</Badge>
        )}
        <button
          type="button"
          onClick={onOpen}
          className="grid size-8 place-items-center rounded-full border border-line text-ink-3 transition-colors hover:border-accent hover:text-accent"
          aria-label={`Открыть тему ${topic.title}`}
        >
          <ArrowRight className="size-3.5" />
        </button>
      </div>
    </div>
  )
}

export function ProgressView() {
  const { data, navigate, startErrorQuiz, openSettings } = useApp()
  const [errorTopic, setErrorTopic] = useState<string>('all')

  const attempts = useMemo(
    () => [...data.attempts].sort((a, b) => b.createdAt - a.createdAt),
    [data.attempts],
  )
  const topics = useMemo(() => [...data.topics].sort((a, b) => b.createdAt - a.createdAt), [data.topics])
  const errors = useMemo(
    () => Object.values(data.errors).sort((a, b) => b.misses - a.misses || b.lastMissedAt - a.lastMissedAt),
    [data.errors],
  )

  const latestByTopic = topics
    .map((topic) => {
      const attempt = topic.lastAttemptId ? attempts.find((item) => item.id === topic.lastAttemptId) : undefined
      return attempt ? attempt.percent : null
    })
    .filter((value): value is number => value !== null)
  const average = latestByTopic.length
    ? Math.round(latestByTopic.reduce((sum, value) => sum + value, 0) / latestByTopic.length)
    : null
  const best = attempts.length ? Math.max(...attempts.map((attempt) => attempt.percent)) : null
  const totalEarned = attempts.reduce((sum, attempt) => sum + attempt.earned, 0)
  const totalMax = attempts.reduce((sum, attempt) => sum + attempt.max, 0)
  const part1Correct = attempts.reduce((sum, attempt) => sum + attempt.part1Correct, 0)
  const part1Total = attempts.reduce((sum, attempt) => sum + attempt.part1Total, 0)
  const part2Earned = attempts.reduce((sum, attempt) => sum + attempt.part2Score, 0)
  const part2Max = attempts.reduce((sum, attempt) => sum + attempt.part2Max, 0)

  const errorTopics = useMemo(() => {
    const map = new Map<string, { id: string; title: string; count: number }>()
    for (const entry of errors) {
      const current = map.get(entry.topicId)
      if (current) current.count += 1
      else map.set(entry.topicId, { id: entry.topicId, title: entry.topicTitle, count: 1 })
    }
    return [...map.values()].sort((a, b) => b.count - a.count)
  }, [errors])

  const filteredErrors = errorTopic === 'all' ? errors : errors.filter((entry) => entry.topicId === errorTopic)
  const summary = average !== null ? verdict(average) : null

  return (
    <div>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[32px] leading-[1.05] font-semibold tracking-[-0.04em] text-ink sm:text-[38px]">
            Прогресс
          </h1>
          <p className="mt-2.5 max-w-[62ch] text-[14.5px] leading-relaxed text-ink-2">
            Результаты по темам, точность частей и банк ошибок. Здесь видно, что повторить перед экзаменом.
          </p>
        </div>
        <div className="flex shrink-0 gap-2">
          {errors.length > 0 && (
            <Button variant="secondary" onClick={() => startErrorQuiz()} icon={<RotateCcw className="size-4" />}>
              Повторить ошибки
            </Button>
          )}
          <Button variant="primary" onClick={() => navigate({ name: 'library' })} icon={<BookOpen className="size-4" />}>
            К темам
          </Button>
        </div>
      </header>

      {attempts.length === 0 ? (
        <section className="mt-8 rounded-[20px] border border-line bg-surface px-6 py-10 sm:px-9">
          <span className="inline-flex size-12 items-center justify-center rounded-[14px] bg-accent-soft text-accent">
            <Target className="size-6" />
          </span>
          <h2 className="mt-4 text-[24px] font-semibold tracking-[-0.03em] text-ink">Пока нечего измерять</h2>
          <p className="mt-2 max-w-[52ch] text-[14px] leading-relaxed text-ink-2">
            Пройдите первый тест — здесь появятся результаты, динамика по темам и банк ошибок. Для старта подойдёт
            демо-урок.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button variant="primary" onClick={() => navigate({ name: 'library' })}>
              Выбрать тему
            </Button>
            {!data.settings.apiKey && (
              <Button variant="secondary" onClick={openSettings}>
                Настроить ИИ
              </Button>
            )}
          </div>
        </section>
      ) : (
        <>
          <div className="mt-8 flex flex-wrap items-end justify-between gap-4 border-y border-line py-5">
            <div className="flex items-end gap-3">
              <p className="text-[52px] leading-none font-semibold tracking-[-0.05em] text-ink tabular">
                {average}
                <span className="text-[20px] font-medium text-ink-3">%</span>
              </p>
              <div className="pb-1">
                <p className="text-[13px] font-semibold text-ink">{summary?.title}</p>
                <p className="max-w-[38ch] text-[11.5px] leading-relaxed text-ink-3">{summary?.text}</p>
              </div>
            </div>
            <dl className="grid grid-cols-3 gap-5">
              <div>
                <dt className="text-[10.5px] text-ink-3">Лучший</dt>
                <dd className="mt-0.5 text-[19px] leading-none font-semibold text-ink tabular">{best}%</dd>
              </div>
              <div>
                <dt className="text-[10.5px] text-ink-3">Тестов</dt>
                <dd className="mt-0.5 text-[19px] leading-none font-semibold text-ink tabular">{attempts.length}</dd>
              </div>
              <div>
                <dt className="text-[10.5px] text-ink-3">Баллы</dt>
                <dd className="mt-0.5 text-[19px] leading-none font-semibold text-ink tabular">
                  {totalEarned}
                  <span className="text-[12px] font-normal text-ink-3">/{totalMax}</span>
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 grid gap-7 lg:grid-cols-[minmax(0,1fr)_320px]">
            <div className="min-w-0">
              <section className="rounded-[16px] border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[15px] font-semibold text-ink">Точность по частям</h2>
                  <span className="text-[11px] text-ink-3">за всё время</span>
                </div>
                <div className="mt-4 grid gap-5 sm:grid-cols-2">
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[12px] text-ink-2">Часть 1 · тестовая</p>
                      <p className="text-[15px] font-semibold text-ink tabular">
                        {part1Total ? Math.round((part1Correct / part1Total) * 100) : 0}%
                      </p>
                    </div>
                    <ProgressBar
                      value={part1Total ? (part1Correct / part1Total) * 100 : 0}
                      tone="accent"
                      className="mt-2"
                      label="Точность первой части"
                    />
                    <p className="mt-1.5 text-[11px] text-ink-3 tabular">
                      {part1Correct} из {part1Total} заданий
                    </p>
                  </div>
                  <div>
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="text-[12px] text-ink-2">Часть 2 · развёрнутая</p>
                      <p className="text-[15px] font-semibold text-ink tabular">
                        {part2Max ? Math.round((part2Earned / part2Max) * 100) : 0}%
                      </p>
                    </div>
                    <ProgressBar
                      value={part2Max ? (part2Earned / part2Max) * 100 : 0}
                      tone={part2Max && part2Earned / part2Max >= 0.6 ? 'ok' : 'accent'}
                      className="mt-2"
                      label="Точность второй части"
                    />
                    <p className="mt-1.5 text-[11px] text-ink-3 tabular">
                      {part2Earned} из {part2Max} баллов
                    </p>
                  </div>
                </div>
              </section>

              <section className="mt-7">
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <History className="size-4 text-ink-3" />
                    <h2 className="text-[15px] font-semibold text-ink">История тестов</h2>
                  </div>
                  <span className="text-[11px] text-ink-3 tabular">{attempts.length}</span>
                </div>
                <div className="border-t border-line">
                  {attempts.slice(0, 12).map((attempt) => (
                    <AttemptRow
                      key={attempt.id}
                      attempt={attempt}
                      onOpen={() => navigate({ name: 'results', attemptId: attempt.id })}
                    />
                  ))}
                </div>
              </section>

              <section className="mt-7">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="size-4 text-ink-3" />
                    <h2 className="text-[15px] font-semibold text-ink">Банк ошибок</h2>
                    <Badge tone={errors.length ? 'bad' : 'neutral'}>{errors.length}</Badge>
                  </div>
                  {errorTopics.length > 0 && (
                    <select
                      value={errorTopic}
                      onChange={(event) => setErrorTopic(event.target.value)}
                      className="field h-8 w-auto py-0 text-[11.5px]"
                      aria-label="Фильтр ошибок по теме"
                    >
                      <option value="all">Все темы</option>
                      {errorTopics.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                          {topic.title} ({topic.count})
                        </option>
                      ))}
                    </select>
                  )}
                </div>
                {filteredErrors.length ? (
                  <>
                    <ul className="border-t border-line">
                      {filteredErrors.map((entry) => (
                        <ErrorRow key={entry.key} entry={entry} />
                      ))}
                    </ul>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[11.5px] text-ink-3">
                        Верный ответ в тесте убирает задание из банка автоматически.
                      </p>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => startErrorQuiz(errorTopic === 'all' ? undefined : errorTopic)}
                        icon={<RotateCcw className="size-3.5" />}
                      >
                        Тренировать
                      </Button>
                    </div>
                  </>
                ) : (
                  <div className="rounded-[12px] border border-line bg-surface px-4 py-5">
                    <p className="flex items-center gap-2 text-[13px] font-medium text-ink">
                      <Check className="size-4 text-ok" /> Банк пуст
                    </p>
                    <p className="mt-1 text-[12px] leading-relaxed text-ink-3">
                      Ошибок в этом срезе нет. Пройдите новый тест, чтобы проверить себя на других заданиях.
                    </p>
                  </div>
                )}
              </section>
            </div>

            <aside className="grid content-start gap-4">
              <section className="rounded-[16px] border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-[13px] font-semibold text-ink">По темам</h2>
                  <span className="text-[11px] text-ink-3 tabular">{topics.length}</span>
                </div>
                <div className="mt-2">
                  {topics.length ? (
                    topics.map((topic) => (
                      <TopicStat
                        key={topic.id}
                        topic={topic}
                        attempts={attempts}
                        onOpen={() => navigate({ name: 'lesson', topicId: topic.id })}
                      />
                    ))
                  ) : (
                    <p className="mt-2 text-[12px] text-ink-3">Тем пока нет.</p>
                  )}
                </div>
              </section>

              <section className="rounded-[16px] border border-line bg-surface p-4">
                <h2 className="text-[13px] font-semibold text-ink">Что делать дальше</h2>
                <ol className="mt-3 grid gap-3">
                  {[
                    ['01', errors.length ? 'Разберите ошибки' : 'Проверьте новую тему', errors.length ? 'Тренажёр соберёт только те задания, где вы ошибались.' : 'Выберите тему без теста и проверьте себя.'],
                    ['02', 'Закрепите план №24', 'Перескажите пункты плана вслух — это задание даёт больше всего баллов.'],
                    ['03', 'Вернитесь к слабым темам', 'Темы ниже 60% стоит перечитать перед новым тестом.'],
                  ].map(([number, title, text]) => (
                    <li key={number} className="flex gap-2.5">
                      <span className="text-[10.5px] font-semibold text-accent tabular">{number}</span>
                      <div>
                        <p className="text-[12px] font-medium text-ink">{title}</p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-ink-3">{text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </section>

              <section className="rounded-[16px] border border-line bg-sunken p-4">
                <p className="flex items-center gap-1.5 text-[11px] text-ink-3">
                  <Clock3 className="size-3.5" /> Данные хранятся только в этом браузере
                </p>
              </section>
            </aside>
          </div>
        </>
      )}
    </div>
  )
}

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  Check,
  ChevronLeft,
  Copy,
  Eye,
  EyeOff,
  GraduationCap,
  Layers,
  Lightbulb,
  ListChecks,
  MousePointerClick,
  Quote,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import clsx from 'clsx'
import type { Topic } from '../types'
import { useApp } from '../store'
import { fmtDateFull, pluralRu } from '../lib/format'
import { Markdown } from './Markdown'
import { SlidesDeck } from './SlidesDeck'
import { Badge, Button, IconButton, Modal, ProgressBar } from './ui'

function copyToClipboard(text: string): Promise<void> {
  if (navigator.clipboard?.writeText) return navigator.clipboard.writeText(text)
  return new Promise((resolve, reject) => {
    const area = document.createElement('textarea')
    area.value = text
    area.style.position = 'fixed'
    area.style.opacity = '0'
    document.body.appendChild(area)
    area.select()
    try {
      document.execCommand('copy')
      resolve()
    } catch (error) {
      reject(error)
    } finally {
      area.remove()
    }
  })
}

function planToMarkdown(topic: Topic): string {
  const plan = topic.lesson.plan
  const lines = [plan.title, '']
  plan.points.forEach((point, index) => {
    lines.push(`${index + 1}. ${point.text}${point.required ? ' *' : ''}`)
    for (const sub of point.sub) lines.push(`   — ${sub}`)
  })
  lines.push('', '* Обязательные пункты для задания №24.')
  return lines.join('\n')
}

function BlockHeading({
  task,
  title,
  subtitle,
  count,
}: {
  task: string
  title: string
  subtitle?: string
  count?: string
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <div className="flex flex-wrap items-center gap-2.5">
          <span className="inline-flex h-6 items-center rounded-[7px] bg-accent-soft px-2 text-[11px] font-semibold text-accent tabular">
            {/^\d/.test(task) ? `№${task}` : task}
          </span>
          <h2 className="text-[21px] leading-tight font-semibold tracking-[-0.02em] text-ink sm:text-[23px]">
            {title}
          </h2>
        </div>
        {subtitle && <p className="mt-1.5 max-w-[66ch] text-[13px] leading-relaxed text-ink-3">{subtitle}</p>}
      </div>
      {count && <span className="pb-0.5 text-[12px] text-ink-3 tabular">{count}</span>}
    </div>
  )
}

function Reveal({
  hidden,
  onReveal,
  children,
  hint = 'Показать формулировку',
}: {
  hidden: boolean
  onReveal: () => void
  children: ReactNode
  hint?: string
}) {
  return (
    <div>
      <div
        className={clsx(
          'transition-[filter] duration-300',
          hidden && 'pointer-events-none rounded-[4px] blur-[5px] select-none',
        )}
      >
        {children}
      </div>
      {hidden && (
        <button
          type="button"
          onClick={onReveal}
          className="mt-1.5 inline-flex items-center gap-1.5 rounded-md text-[12px] font-medium text-accent hover:underline"
        >
          <Eye className="size-3.5" /> {hint}
        </button>
      )}
    </div>
  )
}

export function LessonView({ topic, initialTab }: { topic: Topic; initialTab?: 'notes' | 'slides' }) {
  const { data, navigate, back, toast, markStudied, startErrorQuiz, deleteTopic } = useApp()
  const [tab, setTab] = useState<'notes' | 'slides'>(initialTab ?? 'notes')
  const [recall, setRecall] = useState(false)
  const [revealed, setRevealed] = useState<Set<string>>(new Set())
  const [confirmDelete, setConfirmDelete] = useState(false)

  const attempts = data.attempts
  const lastAttempt = useMemo(
    () => (topic.lastAttemptId ? attempts.find((attempt) => attempt.id === topic.lastAttemptId) : undefined),
    [attempts, topic.lastAttemptId],
  )
  const topicErrors = useMemo(
    () => Object.values(data.errors).filter((entry) => entry.topicId === topic.id),
    [data.errors, topic.id],
  )

  useEffect(() => {
    setTab(initialTab ?? 'notes')
  }, [initialTab, topic.id])

  useEffect(() => {
    if (!recall) setRevealed(new Set())
  }, [recall])

  const reveal = (key: string) => setRevealed((prev) => new Set(prev).add(key))
  const isHidden = (key: string) => recall && !revealed.has(key)

  const startTest = () => {
    markStudied(topic.id)
    navigate({ name: 'quiz', topicId: topic.id, mode: 'full' })
  }

  const handleCopyPlan = async () => {
    try {
      await copyToClipboard(planToMarkdown(topic))
      toast('План скопирован в буфер обмена', 'success')
    } catch {
      toast('Не удалось скопировать план', 'error')
    }
  }

  const lesson = topic.lesson
  const requiredCount = lesson.plan.points.filter((point) => point.required).length

  return (
    <div>
      <button
        type="button"
        onClick={back}
        className="inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-ink-3 transition-colors hover:text-ink"
      >
        <ChevronLeft className="size-4" /> Назад
      </button>

      <header className="mt-4 flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="accent">{lesson.section}</Badge>
            <Badge tone="neutral">
              {topic.source === 'demo'
                ? 'Демо-урок'
                : topic.source === 'file'
                  ? 'Из файла'
                  : 'Сгенерировано'}
            </Badge>
            <span className="text-[12px] text-ink-3">{fmtDateFull(topic.createdAt)}</span>
          </div>
          <h1 className="mt-3 text-[32px] leading-[1.06] font-semibold tracking-[-0.04em] text-ink sm:text-[40px]">
            {topic.title}
          </h1>
          <p className="mt-3 max-w-[66ch] text-[15px] leading-relaxed text-ink-2">{lesson.summary}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button
            variant="primary"
            onClick={startTest}
            icon={<ListChecks className="size-4" />}
            className="flex-1 sm:flex-none"
          >
            Пройти тест
          </Button>
        </div>
      </header>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-0">
        <div className="flex items-center gap-1 rounded-t-xl" role="tablist" aria-label="Материалы урока">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'notes'}
            onClick={() => setTab('notes')}
            className={clsx(
              'relative -mb-px inline-flex items-center gap-2 px-3.5 py-2.5 text-[13.5px] font-medium transition-colors',
              tab === 'notes'
                ? 'border-b-2 border-accent text-ink'
                : 'border-b-2 border-transparent text-ink-3 hover:text-ink',
            )}
          >
            <BookOpen className="size-4" /> Конспект
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'slides'}
            onClick={() => setTab('slides')}
            className={clsx(
              'relative -mb-px inline-flex items-center gap-2 px-3.5 py-2.5 text-[13.5px] font-medium transition-colors',
              tab === 'slides'
                ? 'border-b-2 border-accent text-ink'
                : 'border-b-2 border-transparent text-ink-3 hover:text-ink',
            )}
          >
            <Layers className="size-4" /> Слайды
            <span className="rounded-full bg-sunken px-1.5 py-0.5 text-[10.5px] text-ink-3 tabular">
              {lesson.slides.length}
            </span>
          </button>
        </div>

        {tab === 'notes' && (
          <button
            type="button"
            role="switch"
            aria-checked={recall}
            onClick={() => setRecall((value) => !value)}
            className={clsx(
              'mb-2 inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[12px] font-medium transition-colors lg:hidden',
              recall
                ? 'border-accent/30 bg-accent-soft text-accent'
                : 'border-line bg-raised text-ink-3 hover:text-ink',
            )}
          >
            {recall ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
            Режим повторения
          </button>
        )}
      </div>

      {tab === 'slides' ? (
        <div className="mx-auto mt-7 max-w-4xl">
          <SlidesDeck slides={lesson.slides} deckTitle={topic.title} />
          <div className="mt-5 flex justify-end">
            <Button variant="secondary" size="sm" onClick={() => setTab('notes')} icon={<BookOpen className="size-4" />}>
              Вернуться к конспекту
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-7 grid items-start gap-9 lg:grid-cols-[minmax(0,1fr)_284px]">
          <article className="min-w-0">
            {recall && (
              <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-[12px] border border-accent/25 bg-accent-soft px-4 py-3">
                <p className="flex items-center gap-2 text-[13px] text-ink-2">
                  <MousePointerClick className="size-4 text-accent" />
                  Восстановите формулировки по памяти, затем откройте их.
                </p>
                <button
                  type="button"
                  onClick={() => setRevealed(new Set())}
                  className="text-[12px] font-medium text-accent hover:underline"
                >
                  Скрыть всё
                </button>
              </div>
            )}

            <section className="rounded-[16px] border border-line bg-surface p-5 sm:p-6">
              <div className="flex items-center gap-2 text-ink-3">
                <BookOpen className="size-4 text-accent" />
                <span className="label !text-ink-3">Определение</span>
              </div>
              <h2 className="mt-2.5 text-[22px] leading-tight font-semibold text-ink">
                <span className="marker">{lesson.definition.term}</span>
              </h2>
              <Reveal hidden={isHidden('definition')} onReveal={() => reveal('definition')}>
                <div className="mt-2.5">
                  <Markdown>{lesson.definition.text}</Markdown>
                </div>
              </Reveal>
            </section>

            <section id="signs" className="mt-11 scroll-mt-24">
              <BlockHeading
                task="18"
                title="Обязательные признаки"
                subtitle="Минимум три самостоятельных признака — именно их проверяют в задании №18. Повторы одной мысли не засчитываются."
                count={`${lesson.signs.length} ${pluralRu(lesson.signs.length, ['признак', 'признака', 'признаков'])}`}
              />
              <ol className="mt-5 border-t border-line">
                {lesson.signs.map((sign, index) => {
                  const key = `sign-${index}`
                  return (
                    <li key={key} className="grid grid-cols-[30px_minmax(0,1fr)] gap-3 border-b border-line py-4 sm:gap-5">
                      <span className="pt-0.5 text-[13px] font-semibold text-ink-3 tabular">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <div>
                        <Reveal hidden={isHidden(key)} onReveal={() => reveal(key)} hint="Вспомнить признак">
                          <p className="text-[15px] leading-relaxed text-ink">{sign.text}</p>
                        </Reveal>
                        {sign.note && (
                          <p className="mt-1.5 flex items-start gap-1.5 text-[12.5px] leading-relaxed text-ink-3">
                            <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-warn" />
                            {sign.note}
                          </p>
                        )}
                      </div>
                    </li>
                  )
                })}
              </ol>
            </section>

            <section id="traps" className="mt-12 scroll-mt-24">
              <BlockHeading
                task="18–24"
                title="Ловушки и частые ошибки"
                subtitle="Так выпускники теряют баллы: смешивают близкие понятия и называют несущественные признаки."
              />
              <ul className="mt-5 border-t border-line">
                {lesson.traps.map((trap, index) => (
                  <li key={`${trap.trap}-${index}`} className="border-b border-line py-5">
                    <div className="flex gap-3">
                      <span className="mt-0.5 grid size-6 shrink-0 place-items-center rounded-full bg-bad-soft text-bad">
                        <AlertTriangle className="size-3.5" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[15px] leading-relaxed font-medium text-ink">{trap.trap}</p>
                        {trap.why && <p className="mt-1.5 text-[13.5px] leading-relaxed text-ink-2">{trap.why}</p>}
                        {trap.fix && (
                          <div className="mt-3 rounded-[10px] bg-ok-soft px-3.5 py-2.5 text-[13px] leading-relaxed text-ok">
                            <span className="mb-0.5 block text-[10.5px] font-semibold tracking-[0.1em] uppercase opacity-80">
                              Как верно
                            </span>
                            {trap.fix}
                          </div>
                        )}
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            </section>

            <section id="plan" className="mt-12 scroll-mt-24">
              <BlockHeading
                task="24"
                title="Готовый план на максимум"
                subtitle={`Сложный план для задания №24. ${requiredCount} ${pluralRu(requiredCount, ['обязательный пункт', 'обязательных пункта', 'обязательных пунктов'])} отмечены — без них план теряет баллы.`}
              />
              <div className="mt-5 overflow-hidden rounded-[16px] border border-line bg-surface">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-sunken/60 px-5 py-3.5">
                  <p className="text-[13.5px] font-semibold text-ink">{lesson.plan.title}</p>
                  <Button variant="ghost" size="sm" icon={<Copy className="size-3.5" />} onClick={handleCopyPlan}>
                    Скопировать
                  </Button>
                </div>
                <ol className="px-5 py-3 sm:px-6">
                  {lesson.plan.points.map((point, index) => {
                    const key = `plan-${index}`
                    const subsHidden = isHidden(key)
                    return (
                      <li key={`${point.text}-${index}`} className="border-b border-line py-4 last:border-0">
                        <div className="grid grid-cols-[24px_minmax(0,1fr)] gap-2.5">
                          <span className="pt-0.5 text-[13px] font-semibold text-ink-3 tabular">{index + 1}.</span>
                          <div>
                            <div className="flex flex-wrap items-start gap-2">
                              <span
                                className={clsx(
                                  'text-[15px] leading-relaxed font-medium text-ink',
                                )}
                              >
                                {point.text}
                              </span>
                              {point.required && (
                                <Badge tone="mark" className="mt-0.5">
                                  обязательный
                                </Badge>
                              )}
                            </div>
                            {point.sub.length > 0 && (
                              <div className="mt-2">
                                {subsHidden ? (
                                  <button
                                    type="button"
                                    onClick={() => reveal(key)}
                                    className="inline-flex items-center gap-1.5 text-[12px] font-medium text-accent hover:underline"
                                  >
                                    <Eye className="size-3.5" />
                                    {point.sub.length} {pluralRu(point.sub.length, ['подпункт', 'подпункта', 'подпунктов'])} скрыто — показать
                                  </button>
                                ) : (
                                  <ul className="grid gap-1.5">
                                    {point.sub.map((sub, subIndex) => (
                                      <li
                                        key={`${sub}-${subIndex}`}
                                        className="flex gap-2 text-[13.5px] leading-relaxed text-ink-2"
                                      >
                                        <span className="mt-[0.65em] size-1 shrink-0 rounded-full bg-ink-3" />
                                        {sub}
                                      </li>
                                    ))}
                                  </ul>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </li>
                    )
                  })}
                </ol>
              </div>
            </section>

            <section id="examples" className="mt-12 scroll-mt-24">
              <BlockHeading
                task="19"
                title="Примеры для второй части"
                subtitle="Конкретные иллюстрации с субъектом, действием и результатом — по логике задания №19."
              />
              <ul className="mt-5 grid gap-3.5">
                {lesson.examples.map((example, index) => (
                  <li key={`${example.text}-${index}`} className="rounded-[14px] border border-line bg-surface px-4 py-4 sm:px-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold text-ink-3 tabular">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <Badge tone="neutral">{example.sphere}</Badge>
                    </div>
                    <p className="mt-2.5 text-[14.5px] leading-relaxed text-ink">{example.text}</p>
                    {example.link && (
                      <p className="mt-2 flex items-start gap-1.5 text-[12.5px] leading-relaxed text-ink-3">
                        <ArrowUpRight className="mt-0.5 size-3.5 shrink-0 text-accent" />
                        {example.link}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            </section>

            {lesson.terms.length > 0 && (
              <section className="mt-12">
                <BlockHeading task="словарь" title="Термины темы" subtitle="Короткие определения для точных формулировок." />
                <dl className="mt-5 border-t border-line">
                  {lesson.terms.map((term, index) => (
                    <div
                      key={`${term.term}-${index}`}
                      className="grid gap-1 border-b border-line py-3.5 sm:grid-cols-[minmax(140px,0.45fr)_minmax(0,1fr)] sm:gap-6"
                    >
                      <dt className="text-[13.5px] font-semibold text-ink">{term.term}</dt>
                      <dd className="text-[13.5px] leading-relaxed text-ink-2">
                        <Reveal hidden={isHidden(`term-${index}`)} onReveal={() => reveal(`term-${index}`)} hint="Показать определение">
                          {term.definition}
                        </Reveal>
                      </dd>
                    </div>
                  ))}
                </dl>
              </section>
            )}

            <section className="mt-12 overflow-hidden rounded-[20px] bg-inverse px-6 py-7 text-inverse-ink sm:px-8">
              <div className="flex flex-col justify-between gap-6 sm:flex-row sm:items-center">
                <div>
                  <div className="flex items-center gap-2 text-inverse-muted">
                    <GraduationCap className="size-4" />
                    <span className="text-[12px] font-medium tracking-[0.06em] uppercase">Проверка в формате ФИПИ</span>
                  </div>
                  <h2 className="mt-2.5 text-[24px] leading-tight font-semibold tracking-[-0.03em]">
                    Пора проверить себя
                  </h2>
                  <p className="mt-2 max-w-[50ch] text-[13.5px] leading-relaxed text-inverse-muted">
                    10–12 заданий: первая часть с разбором каждой ошибки и вторая часть с проверкой по критериям.
                  </p>
                  {lastAttempt && (
                    <p className="mt-3 text-[12px] text-inverse-muted tabular">
                      Прошлый результат: {lastAttempt.earned} из {lastAttempt.max} · {lastAttempt.percent}%
                    </p>
                  )}
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:min-w-[236px]">
                  <Button variant="primary" size="lg" onClick={startTest} trailing={<ArrowRight className="size-4" />}>
                    Я изучил тему — пройти тест
                  </Button>
                  {topicErrors.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        markStudied(topic.id)
                        startErrorQuiz(topic.id)
                      }}
                      className="text-center text-[12px] text-inverse-muted underline decoration-inverse-muted/40 underline-offset-4 transition-colors hover:text-inverse-ink"
                    >
                      Повторить ошибки по теме ({topicErrors.length})
                    </button>
                  )}
                </div>
              </div>
            </section>
          </article>

          <aside className="hidden lg:block">
            <div className="sticky top-24 grid gap-4">
              <div className="rounded-[14px] border border-line bg-surface p-4">
                <p className="label">Карта экзамена</p>
                <div className="mt-3 grid">
                  <a href="#signs" className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                    <span className="grid h-7 min-w-8 place-items-center rounded-md bg-accent-soft px-1.5 text-[10.5px] font-semibold text-accent tabular">
                      №18
                    </span>
                    <span className="text-[12.5px] text-ink-2">Признаки понятия</span>
                    <span className="ml-auto text-[11px] text-ink-3 tabular">{lesson.signs.length}</span>
                  </a>
                  <a href="#traps" className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                    <span className="grid h-7 min-w-8 place-items-center rounded-md bg-bad-soft px-1.5 text-[10.5px] font-semibold text-bad tabular">
                      !
                    </span>
                    <span className="text-[12.5px] text-ink-2">Ловушки</span>
                    <span className="ml-auto text-[11px] text-ink-3 tabular">{lesson.traps.length}</span>
                  </a>
                  <a href="#plan" className="flex items-center gap-3 border-b border-line py-2.5 last:border-0">
                    <span className="grid h-7 min-w-8 place-items-center rounded-md bg-mark px-1.5 text-[10.5px] font-semibold text-mark-ink tabular">
                      №24
                    </span>
                    <span className="text-[12.5px] text-ink-2">Сложный план</span>
                    <span className="ml-auto text-[11px] text-ink-3 tabular">{lesson.plan.points.length}</span>
                  </a>
                  <a href="#examples" className="flex items-center gap-3 py-2.5">
                    <span className="grid h-7 min-w-8 place-items-center rounded-md bg-ok-soft px-1.5 text-[10.5px] font-semibold text-ok tabular">
                      №19
                    </span>
                    <span className="text-[12.5px] text-ink-2">Примеры</span>
                    <span className="ml-auto text-[11px] text-ink-3 tabular">{lesson.examples.length}</span>
                  </a>
                </div>
              </div>

              <div className="rounded-[14px] border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-3">
                  <p className="label">Повторение</p>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={recall}
                    onClick={() => setRecall((value) => !value)}
                    aria-label="Режим повторения"
                    className={clsx(
                      'relative h-5 w-9 rounded-full transition-colors',
                      recall ? 'bg-accent' : 'bg-line-strong',
                    )}
                  >
                    <span
                      className={clsx(
                        'absolute top-0.5 size-4 rounded-full bg-white shadow-sm transition-[left]',
                        recall ? 'left-[18px]' : 'left-0.5',
                      )}
                    />
                  </button>
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-ink-3">
                  Скрывает определения и формулировки. Откройте каждое после того, как вспомните.
                </p>
              </div>

              <div className="rounded-[14px] border border-line bg-surface p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="label">Результат</p>
                  {lastAttempt && <Badge tone={lastAttempt.percent >= 80 ? 'ok' : lastAttempt.percent >= 60 ? 'warn' : 'bad'}>{lastAttempt.percent}%</Badge>}
                </div>
                {lastAttempt ? (
                  <>
                    <p className="mt-2 text-[13px] text-ink-2 tabular">
                      {lastAttempt.earned} из {lastAttempt.max} баллов
                    </p>
                    <ProgressBar
                      value={lastAttempt.percent}
                      tone={lastAttempt.percent >= 80 ? 'ok' : lastAttempt.percent >= 60 ? 'accent' : 'bad'}
                      className="mt-2"
                      label="Результат последнего теста"
                    />
                  </>
                ) : (
                  <p className="mt-2 text-[12px] leading-relaxed text-ink-3">
                    Тест ещё не пройден. Сначала прочитайте конспект, затем проверьте себя.
                  </p>
                )}
                <Button variant="primary" size="sm" full className="mt-3" onClick={startTest}>
                  Пройти тест
                </Button>
                {topicErrors.length > 0 && (
                  <Button
                    variant="ghost"
                    size="sm"
                    full
                    className="mt-1"
                    icon={<RotateCcw className="size-3.5" />}
                    onClick={() => startErrorQuiz(topic.id)}
                  >
                    Ошибки ({topicErrors.length})
                  </Button>
                )}
              </div>

              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center justify-center gap-1.5 rounded-[10px] py-2 text-[12px] text-ink-3 transition-colors hover:text-bad"
              >
                <Trash2 className="size-3.5" /> Удалить конспект
              </button>
            </div>
          </aside>
        </div>
      )}

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Удалить конспект?"
        subtitle="Вместе с темой удалятся её тесты и ошибки. Это действие нельзя отменить."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmDelete(false)}>
              Оставить
            </Button>
            <Button
              className="bg-bad text-white hover:opacity-90 dark:text-[#241511]"
              onClick={() => {
                setConfirmDelete(false)
                deleteTopic(topic.id)
              }}
              icon={<Trash2 className="size-4" />}
            >
              Удалить
            </Button>
          </div>
        }
      >
        <p className="text-[14px] leading-relaxed text-ink-2">
          «{topic.title}» — {topic.lesson.signs.length}{' '}
          {pluralRu(topic.lesson.signs.length, ['признак', 'признака', 'признаков'])}, план №24 и{' '}
          {topicErrors.length > 0 ? `${topicErrors.length} сохранённых ошибок` : 'без сохранённых ошибок'}.
        </p>
      </Modal>
    </div>
  )
}

import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Check,
  ChevronLeft,
  Clock3,
  KeyRound,
  ListChecks,
  Quote,
  RotateCcw,
  Sparkles,
  Target,
  X,
} from 'lucide-react'
import clsx from 'clsx'
import type {
  ClosedQuestion,
  MatchQuestion,
  OpenGrade,
  OpenQuestion,
  Quiz,
  QuizQuestion,
  Attempt,
  Topic,
} from '../types'
import { useApp } from '../store'
import {
  buildErrorQuiz,
  buildRecord,
  correctAnswerText,
  isClosedCorrect,
  questionMax,
  requiredSelections,
  selectionComplete,
} from '../lib/quiz'
import { friendlyError, generateQuiz, gradeOpenAnswers } from '../lib/ai'
import { pluralRu } from '../lib/format'
import { uid } from '../lib/storage'
import { Badge, Button, Modal, ProgressBar, Spinner } from './ui'
import { GenerationPanel, QuizSkeleton } from './Loading'

type ClosedState = { selection: number[]; checked: boolean; correct: boolean }
type OpenState = {
  text: string
  grading: boolean
  grade?: OpenGrade
  error?: { message: string; hint?: string }
  manual: boolean
}

function emptyClosed(question: ClosedQuestion): ClosedState {
  return {
    selection: question.kind === 'match' ? question.left.map(() => -1) : [],
    checked: false,
    correct: false,
  }
}

function emptyOpen(): OpenState {
  return { text: '', grading: false, manual: false }
}

function secondsLabel(seconds: number): string {
  const minutes = Math.floor(seconds / 60)
  const rest = seconds % 60
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

export function QuizView({
  mode,
  topicId,
  fresh,
}: {
  mode: 'full' | 'errors'
  topicId?: string
  fresh?: boolean
}) {
  const { data, back, navigate, openSettings, saveQuiz, markStudied } = useApp()
  const topic = topicId ? data.topics.find((item) => item.id === topicId) : undefined
  const isErrors = mode === 'errors'

  const [quiz, setQuiz] = useState<Quiz | null>(() => {
    if (isErrors) return buildErrorQuiz(Object.values(data.errors), topicId)
    if (!fresh && topic?.quiz) return topic.quiz
    return null
  })
  const [generating, setGenerating] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null)
  const autoStarted = useRef(false)
  const abortRef = useRef<AbortController | null>(null)

  const stages = [
    'Подбираем типы заданий по теме',
    'Составляем первую часть',
    'Формулируем вторую часть',
    'Проверяем ответы и критерии',
    'Собираем вариант ФИПИ',
  ]
  const stageIndex = elapsed < 3 ? 0 : elapsed < 10 ? 1 : elapsed < 24 ? 2 : elapsed < 42 ? 3 : 4

  useEffect(() => {
    if (!generating) return
    const started = Date.now()
    setElapsed(0)
    const timer = window.setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000)
    return () => window.clearInterval(timer)
  }, [generating])

  async function generate() {
    if (!topic) {
      setError({ message: 'Тема не найдена', hint: 'Вернитесь в библиотеку и выберите конспект.' })
      return
    }
    setError(null)
    setGenerating(true)
    const controller = new AbortController()
    abortRef.current = controller
    try {
      const result = await generateQuiz(data.settings, topic, controller.signal)
      if (controller.signal.aborted) return
      saveQuiz(topic.id, result)
      markStudied(topic.id)
      setQuiz(result)
    } catch (caught) {
      if (controller.signal.aborted) return
      setError(friendlyError(caught))
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      setGenerating(false)
    }
  }

  useEffect(() => {
    if (isErrors || quiz || !topic || autoStarted.current) return
    autoStarted.current = true
    void generate()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  if (isErrors && !quiz) {
    return (
      <div className="mx-auto max-w-xl py-8 text-center">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-ok-soft text-ok">
          <Target className="size-7" />
        </span>
        <h1 className="mt-5 text-[26px] font-semibold tracking-[-0.03em] text-ink">Ошибок пока нет</h1>
        <p className="mt-2 text-[14px] leading-relaxed text-ink-2">
          Пройдите тест по любой теме — задания, где вы ошиблись, автоматически попадут в тренажёр.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button variant="secondary" onClick={back}>
            Назад
          </Button>
          <Button variant="primary" onClick={() => navigate({ name: 'library' })}>
            В библиотеку
          </Button>
        </div>
      </div>
    )
  }

  if (error && !quiz) {
    return (
      <div className="mx-auto max-w-2xl py-6">
        <button
          type="button"
          onClick={back}
          className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-3 hover:text-ink"
        >
          <ChevronLeft className="size-4" /> Назад
        </button>
        <div className="card mt-5 p-6 text-center sm:p-8">
          <span className="mx-auto grid size-12 place-items-center rounded-full bg-bad-soft text-bad">
            <AlertTriangle className="size-6" />
          </span>
          <h1 className="mt-4 text-[23px] font-semibold tracking-[-0.02em] text-ink">{error.message}</h1>
          <p className="mx-auto mt-2 max-w-[48ch] text-[13.5px] leading-relaxed text-ink-2">
            {error.hint ?? 'Попробуйте ещё раз или проверьте настройки модели.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Button variant="primary" onClick={() => void generate()} icon={<RotateCcw className="size-4" />}>
              Попробовать снова
            </Button>
            {!data.settings.apiKey && (
              <Button variant="secondary" onClick={openSettings} icon={<KeyRound className="size-4" />}>
                Настроить ИИ
              </Button>
            )}
            <Button variant="ghost" onClick={back}>
              Выйти
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (!quiz) {
    return (
      <div className="mx-auto max-w-3xl">
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort()
              back()
            }}
            className="inline-flex items-center gap-1.5 text-[13px] font-medium text-ink-3 hover:text-ink"
          >
            <ChevronLeft className="size-4" /> Выйти
          </button>
          <Badge tone="accent">Тест ЕГЭ</Badge>
        </div>
        <div className="mt-6">
          <GenerationPanel
            title="Собираем тест по стандарту ФИПИ"
            stages={stages}
            stageIndex={stageIndex}
            elapsed={elapsed}
            onCancel={() => {
              abortRef.current?.abort()
              setError({
                message: 'Генерация остановлена',
                hint: 'Можно запустить её снова, когда будете готовы.',
              })
            }}
            note="10–12 заданий: первая часть с разбором и вторая часть с проверкой по критериям."
          />
          <QuizSkeleton />
        </div>
      </div>
    )
  }

  return (
    <QuizRunner
      quiz={quiz}
      topic={topic}
      topicId={topic?.id ?? 'errors_all'}
      topicTitle={topic?.title ?? 'Тренажёр ошибок'}
      mode={mode}
      onExit={back}
    />
  )
}

function QuizRunner({
  quiz,
  topic,
  topicId,
  topicTitle,
  mode,
  onExit,
}: {
  quiz: Quiz
  topic?: Topic
  topicId: string
  topicTitle: string
  mode: 'full' | 'errors'
  onExit: () => void
}) {
  const { data, saveAttempt, toast } = useApp()
  const all = useMemo<QuizQuestion[]>(() => [...quiz.part1, ...quiz.part2], [quiz])
  const [index, setIndex] = useState(0)
  const [closed, setClosed] = useState<Record<string, ClosedState>>({})
  const [open, setOpen] = useState<Record<string, OpenState>>({})
  const [confirmExit, setConfirmExit] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const startedAt = useRef(Date.now())
  const cardRef = useRef<HTMLDivElement>(null)

  const question = all[index]
  const currentClosed = question.kind === 'open' ? null : closed[question.id] ?? emptyClosed(question)
  const currentOpen = question.kind === 'open' ? open[question.id] ?? emptyOpen() : null

  const answeredCount = all.filter((item) =>
    item.kind === 'open' ? !!open[item.id]?.grade : !!closed[item.id]?.checked,
  ).length

  useEffect(() => {
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - startedAt.current) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (index === 0) return
    window.scrollTo({ top: 0, behavior: 'smooth' })
    window.setTimeout(() => cardRef.current?.focus({ preventScroll: true }), 50)
  }, [index])

  const setClosedState = (id: string, state: ClosedState) => {
    setClosed((prev) => ({ ...prev, [id]: state }))
  }

  const chooseOption = (closedQuestion: ClosedQuestion, optionIndex: number) => {
    if (currentClosed?.checked) return
    const base = closed[closedQuestion.id] ?? emptyClosed(closedQuestion)
    let selection: number[]
    if (closedQuestion.kind === 'multi') {
      const required = requiredSelections(closedQuestion)
      if (base.selection.includes(optionIndex)) {
        selection = base.selection.filter((item) => item !== optionIndex)
      } else {
        selection = [...base.selection, optionIndex]
        if (selection.length > required) selection = selection.slice(selection.length - required)
      }
    } else {
      selection = [optionIndex]
    }
    setClosedState(closedQuestion.id, { selection, checked: false, correct: false })
  }

  const chooseMatch = (matchQuestion: MatchQuestion, leftIndex: number, rightIndex: number) => {
    if (currentClosed?.checked) return
    const base = closed[matchQuestion.id] ?? emptyClosed(matchQuestion)
    const selection = Array.from({ length: matchQuestion.left.length }, (_, idx) => base.selection[idx] ?? -1)
    selection[leftIndex] = rightIndex
    setClosedState(matchQuestion.id, { selection, checked: false, correct: false })
  }

  const checkClosed = (closedQuestion: ClosedQuestion) => {
    const base = closed[closedQuestion.id] ?? emptyClosed(closedQuestion)
    if (!selectionComplete(closedQuestion, base.selection)) {
      toast('Выберите все ответы, затем проверьте', 'info')
      return
    }
    const correct = isClosedCorrect(closedQuestion, base.selection)
    setClosedState(closedQuestion.id, { selection: base.selection, checked: true, correct })
  }

  const updateOpenText = (openQuestion: OpenQuestion, text: string) => {
    const base = open[openQuestion.id] ?? emptyOpen()
    if (base.grading || base.grade) return
    setOpen((prev) => ({ ...prev, [openQuestion.id]: { ...base, text } }))
  }

  const submitOpen = async (openQuestion: OpenQuestion) => {
    const base = open[openQuestion.id] ?? emptyOpen()
    const text = base.text.trim()
    if (text.length < 5) {
      toast('Напишите ответ — хотя бы несколько слов', 'error')
      return
    }
    if (base.grading || base.grade) return

    if (!data.settings.apiKey.trim() || !data.settings.model.trim()) {
      setOpen((prev) => ({
        ...prev,
        [openQuestion.id]: {
          ...base,
          text,
          error: {
            message: 'ИИ не подключён',
            hint: 'Можно открыть эталон и оценить себя по критериям или указать ключ API в настройках.',
          },
          manual: true,
        },
      }))
      return
    }

    setOpen((prev) => ({ ...prev, [openQuestion.id]: { ...base, text, grading: true, error: undefined } }))
    try {
      const grades = await gradeOpenAnswers(data.settings, [
        {
          id: openQuestion.id,
          prompt: openQuestion.prompt,
          maxScore: openQuestion.maxScore,
          criteria: openQuestion.criteria,
          reference: openQuestion.reference,
          answer: text,
        },
      ])
      const grade = grades[openQuestion.id]
      if (!grade) throw new Error('Модель не вернула оценку для этого задания.')
      setOpen((prev) => ({
        ...prev,
        [openQuestion.id]: { ...(prev[openQuestion.id] ?? base), text, grading: false, grade },
      }))
    } catch (caught) {
      setOpen((prev) => ({
        ...prev,
        [openQuestion.id]: {
          ...(prev[openQuestion.id] ?? base),
          text,
          grading: false,
          error: friendlyError(caught),
        },
      }))
    }
  }

  const manualGrade = (openQuestion: OpenQuestion, score: number) => {
    const base = open[openQuestion.id] ?? emptyOpen()
    setOpen((prev) => ({
      ...prev,
      [openQuestion.id]: {
        ...base,
        grade: {
          score,
          maxScore: openQuestion.maxScore,
          feedback:
            'Самооценка по эталону. Сверьте каждый критерий и посчитайте только те элементы, которые действительно есть в ответе.',
          criteriaHits: [],
        },
        error: undefined,
        manual: true,
      },
    }))
  }

  const goNext = () => {
    if (question.kind === 'open') {
      if (!currentOpen?.grade) {
        toast('Сначала проверьте ответ по критериям', 'info')
        return
      }
    } else if (!currentClosed?.checked) {
      toast('Сначала проверьте ответ', 'info')
      return
    }
    if (index < all.length - 1) {
      setIndex(index + 1)
      return
    }
    finishAttempt()
  }

  const finishAttempt = () => {
    const missingIndex = all.findIndex((item) =>
      item.kind === 'open' ? !open[item.id]?.grade : !closed[item.id]?.checked,
    )
    if (missingIndex >= 0) {
      setIndex(missingIndex)
      toast('Остались непройденные задания', 'error')
      return
    }

    const records = all.map((item) => {
      if (item.kind === 'open') {
        const state = open[item.id]!
        const grade = state.grade!
        return buildRecord(item, state.text, {
          earned: grade.score,
          correct: grade.score === item.maxScore,
          feedback: grade.feedback,
          criteriaHits: grade.criteriaHits,
        })
      }
      const state = closed[item.id]!
      return buildRecord(item, state.selection, {
        correct: state.correct,
        earned: state.correct ? 1 : 0,
      })
    })

    const part1Correct = quiz.part1.filter((item) => closed[item.id]?.correct).length
    const part1Total = quiz.part1.length
    const part2Score = quiz.part2.reduce((sum, item) => sum + (open[item.id]?.grade?.score ?? 0), 0)
    const part2Max = quiz.part2.reduce((sum, item) => sum + item.maxScore, 0)
    const earned = part1Correct + part2Score
    const max = part1Total + part2Max

    const attempt: Attempt = {
      id: uid('attempt'),
      topicId,
      topicTitle,
      mode,
      createdAt: Date.now(),
      part1Correct,
      part1Total,
      part2Score,
      part2Max,
      earned,
      max,
      percent: max ? Math.round((earned / max) * 100) : 0,
      durationSec: Math.max(1, Math.round((Date.now() - startedAt.current) / 1000)),
      records,
    }
    saveAttempt(attempt)
  }

  const requestExit = () => {
    if (answeredCount > 0 || index > 0) setConfirmExit(true)
    else onExit()
  }

  const required = question.kind === 'open' ? 0 : requiredSelections(question)
  const last = index === all.length - 1
  const kindLabel =
    question.kind === 'single'
      ? 'Один верный ответ'
      : question.kind === 'multi'
        ? `Выберите ${required} верных`
        : question.kind === 'odd'
          ? 'Лишний элемент'
          : question.kind === 'match'
            ? 'Установите соответствие'
            : 'Развёрнутый ответ'

  return (
    <div>
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={requestExit}
          className="inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-ink-3 transition-colors hover:text-ink"
        >
          <ChevronLeft className="size-4" /> Выйти
        </button>
        <Badge tone={mode === 'errors' ? 'warn' : 'accent'}>
          {mode === 'errors' ? 'Тренажёр ошибок' : 'Тест ЕГЭ'}
        </Badge>
      </div>

      <header className="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-[26px] leading-tight font-semibold tracking-[-0.03em] text-ink sm:text-[30px]">
            {topicTitle}
          </h1>
          <p className="mt-1 text-[12.5px] text-ink-3">
            {all.length} {pluralRu(all.length, ['задание', 'задания', 'заданий'])} · тренировочный вариант
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line bg-surface px-3 text-[12px] text-ink-2 tabular">
            <Clock3 className="size-3.5 text-ink-3" /> {secondsLabel(elapsed)}
          </span>
          <span className="inline-flex h-8 items-center rounded-full border border-line bg-surface px-3 text-[12px] text-ink-2 tabular">
            {answeredCount} / {all.length}
          </span>
        </div>
      </header>

      <div className="mt-4">
        <ProgressBar value={(answeredCount / all.length) * 100} label="Пройдено заданий" height={5} />
      </div>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_244px]">
        <section
          ref={cardRef}
          tabIndex={-1}
          className="min-w-0 rounded-[18px] border border-line bg-surface p-5 outline-none sm:p-7"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-6 items-center rounded-[6px] bg-accent-soft px-2 text-[10.5px] font-semibold text-accent tabular">
                {question.kind === 'open' ? 'ЧАСТЬ 2' : 'ЧАСТЬ 1'}
              </span>
              <span className="text-[11.5px] text-ink-3">
                Задание {index + 1} из {all.length}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-ink-3">{kindLabel}</span>
              <span className="text-[11px] text-ink-3 tabular">
                · {questionMax(question)} {pluralRu(questionMax(question), ['балл', 'балла', 'баллов'])}
              </span>
            </div>
          </div>

          <h2 className="mt-4 max-w-[68ch] text-[17px] leading-[1.6] font-medium text-ink sm:text-[18px]">
            {question.kind === 'open' ? question.prompt : question.stem}
          </h2>

          {question.kind !== 'open' && (
            <p className="mt-2 text-[12.5px] text-ink-3">
              {question.kind === 'single' && 'Выберите один верный вариант ответа.'}
              {question.kind === 'multi' &&
                `Выберите ${required} верных варианта из ${question.options.length}.`}
              {question.kind === 'odd' && 'Найдите и выберите один лишний элемент.'}
              {question.kind === 'match' &&
                'К каждой позиции из левого столбца подберите позицию из правого. Один вариант лишний.'}
            </p>
          )}

          {question.kind === 'open' ? (
            <OpenAnswer
              question={question}
              state={currentOpen!}
              onChange={(text) => updateOpenText(question, text)}
            />
          ) : question.kind === 'match' ? (
            <MatchAnswer
              question={question}
              state={currentClosed!}
              onSelect={(leftIndex, rightIndex) => chooseMatch(question, leftIndex, rightIndex)}
            />
          ) : (
            <ChoiceAnswer question={question} state={currentClosed!} onSelect={(option) => chooseOption(question, option)} />
          )}

          {question.kind === 'open' ? (
            currentOpen?.grade ? (
              <OpenGradeResult
                question={question}
                grade={currentOpen.grade}
                reference={question.reference}
                manual={currentOpen.manual}
              />
            ) : currentOpen?.error ? (
              <OpenError
                error={currentOpen.error}
                question={question}
                onRetry={() => void submitOpen(question)}
                onManual={(score) => manualGrade(question, score)}
              />
            ) : currentOpen?.grading ? (
              <div className="mt-5 flex items-center gap-3 rounded-[12px] border border-line bg-sunken px-4 py-3 text-[13px] text-ink-2">
                <Spinner className="size-4 text-accent" />
                Эксперт проверяет ответ по критериям ФИПИ…
              </div>
            ) : null
          ) : (
            currentClosed?.checked && (
              <ClosedFeedback question={question} state={currentClosed} />
            )
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="max-w-[44ch] text-[11.5px] leading-relaxed text-ink-3">
              {question.kind === 'open'
                ? 'Проверка идёт по критериям ФИПИ. Эталон откроется после ответа.'
                : 'Проверка мгновенная — с разбором каждого варианта.'}
            </p>
            {question.kind === 'open' ? (
              currentOpen?.grade ? (
                <Button
                  variant="primary"
                  onClick={goNext}
                  trailing={<ArrowRight className="size-4" />}
                >
                  {last ? 'Завершить тест' : 'Следующее задание'}
                </Button>
              ) : (
                <Button
                  variant="primary"
                  onClick={() => void submitOpen(question)}
                  disabled={currentOpen?.grading || (currentOpen?.text.trim().length ?? 0) < 5}
                  loading={currentOpen?.grading}
                  icon={<Sparkles className="size-4" />}
                >
                  Проверить по критериям
                </Button>
              )
            ) : currentClosed?.checked ? (
              <Button variant="primary" onClick={goNext} trailing={<ArrowRight className="size-4" />}>
                {last ? 'Завершить тест' : 'Следующее задание'}
              </Button>
            ) : (
              <Button variant="primary" onClick={() => checkClosed(question)} disabled={!selectionComplete(question, currentClosed?.selection ?? [])}>
                Проверить ответ
              </Button>
            )}
          </div>
        </section>

        <aside className="grid gap-4 lg:sticky lg:top-24">
          <section className="rounded-[14px] border border-line bg-surface p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="label">Карта заданий</p>
              <span className="text-[11px] text-ink-3 tabular">
                {answeredCount}/{all.length}
              </span>
            </div>
            <div className="mt-3 grid grid-cols-4 gap-1.5">
              {all.map((item, itemIndex) => {
                const isOpen = item.kind === 'open'
                const grade = isOpen ? open[item.id]?.grade : undefined
                const state = isOpen ? null : closed[item.id]
                const done = isOpen ? !!grade : !!state?.checked
                const isCorrect = isOpen ? grade?.score === item.maxScore : state?.correct
                const partial = isOpen && grade ? grade.score > 0 && grade.score < item.maxScore : false
                const isCurrent = itemIndex === index
                return (
                  <span
                    key={item.id}
                    title={`Задание ${itemIndex + 1}${done ? (isCorrect ? ' · верно' : ' · есть ошибка') : ''}`}
                    className={clsx(
                      'grid h-8 place-items-center rounded-[6px] border text-[11px] font-medium tabular',
                      isCurrent && 'ring-2 ring-accent ring-offset-1 ring-offset-surface',
                      done && isCorrect && 'border-ok/30 bg-ok-soft text-ok',
                      done && partial && 'border-warn/30 bg-warn-soft text-warn',
                      done && !isCorrect && !partial && 'border-bad/30 bg-bad-soft text-bad',
                      !done && isCurrent && 'border-accent bg-accent-soft text-accent',
                      !done && !isCurrent && 'border-line bg-raised text-ink-3',
                    )}
                  >
                    {itemIndex + 1}
                  </span>
                )
              })}
            </div>
            <div className="mt-3 grid gap-1.5 border-t border-line pt-3 text-[10.5px] text-ink-3">
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-[2px] bg-ok" /> верно
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-[2px] bg-bad" /> есть ошибка
              </span>
              <span className="flex items-center gap-1.5">
                <span className="size-2 rounded-[2px] bg-warn" /> частично
              </span>
            </div>
          </section>

          <section className="rounded-[14px] border border-line bg-sunken p-4">
            <p className="text-[11.5px] leading-relaxed text-ink-2">
              Это тренировка, а не бланк: проверяйте каждый ответ сразу и читайте разбор. В конце тест сохранится
              в прогрессе.
            </p>
            <div className="mt-3 flex items-center gap-1.5 text-[11px] text-ink-3">
              <ListChecks className="size-3.5" />
              {quiz.part1.length} в первой части · {quiz.part2.length} во второй
            </div>
          </section>
        </aside>
      </div>

      <Modal
        open={confirmExit}
        onClose={() => setConfirmExit(false)}
        title="Прервать тест?"
        subtitle="Текущие ответы не сохранятся в прогрессе."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setConfirmExit(false)}>
              Продолжить тест
            </Button>
            <Button variant="danger" onClick={onExit} className="hover:bg-bad-soft">
              Выйти
            </Button>
          </div>
        }
      >
        <p className="text-[14px] leading-relaxed text-ink-2">
          Вы ответили на {answeredCount} из {all.length}. Если выйти сейчас, результат не попадёт в банк ошибок и
          прогресс темы не обновится.
        </p>
      </Modal>
    </div>
  )
}

function ChoiceAnswer({
  question,
  state,
  onSelect,
}: {
  question: Exclude<ClosedQuestion, MatchQuestion>
  state: ClosedState
  onSelect: (index: number) => void
}) {
  return (
    <div className="mt-5 grid gap-2" role="group" aria-label="Варианты ответа">
      {question.options.map((option, optionIndex) => {
        const selected = state.selection.includes(optionIndex)
        const isCorrect = question.answer.includes(optionIndex)
        return (
          <button
            key={`${option}-${optionIndex}`}
            type="button"
            aria-pressed={selected}
            onClick={() => onSelect(optionIndex)}
            disabled={state.checked}
            className={clsx(
              'flex w-full items-start gap-3 rounded-[12px] border px-3.5 py-3 text-left text-[14px] leading-relaxed transition-[border-color,background-color]',
              !state.checked && selected && 'border-accent bg-accent-soft text-ink',
              !state.checked && !selected && 'border-line bg-raised text-ink-2 hover:border-line-strong hover:text-ink',
              state.checked && isCorrect && 'border-ok/40 bg-ok-soft text-ink',
              state.checked && selected && !isCorrect && 'border-bad/40 bg-bad-soft text-ink',
              state.checked && !isCorrect && !selected && 'border-line bg-surface text-ink-3 opacity-70',
            )}
          >
            <span
              className={clsx(
                'mt-0.5 grid size-6 shrink-0 place-items-center rounded-[6px] border text-[11px] font-semibold tabular',
                !state.checked && selected && 'border-accent bg-accent text-accent-ink',
                !state.checked && !selected && 'border-line-strong text-ink-3',
                state.checked && isCorrect && 'border-ok bg-ok text-white dark:text-[#0f1f18]',
                state.checked && selected && !isCorrect && 'border-bad bg-bad text-white dark:text-[#241511]',
                state.checked && !isCorrect && !selected && 'border-line text-ink-3',
              )}
            >
              {optionIndex + 1}
            </span>
            <span className="flex-1">{option}</span>
            {state.checked && isCorrect && <Check className="mt-1 size-4 shrink-0 text-ok" />}
            {state.checked && selected && !isCorrect && <X className="mt-1 size-4 shrink-0 text-bad" />}
          </button>
        )
      })}
    </div>
  )
}

function MatchAnswer({
  question,
  state,
  onSelect,
}: {
  question: MatchQuestion
  state: ClosedState
  onSelect: (leftIndex: number, rightIndex: number) => void
}) {
  const letters = ['А', 'Б', 'В', 'Г', 'Д', 'Е']
  return (
    <div className="mt-5">
      <div className="rounded-[12px] border border-line bg-sunken px-4 py-3.5">
        <p className="text-[10.5px] font-semibold tracking-[0.1em] text-ink-3 uppercase">Варианты справа</p>
        <ol className="mt-2 grid gap-1.5 sm:grid-cols-2">
          {question.right.map((option, optionIndex) => (
            <li key={`${option}-${optionIndex}`} className="flex gap-2 text-[12.5px] leading-relaxed text-ink-2">
              <span className="font-semibold text-ink-3 tabular">{optionIndex + 1})</span>
              {option}
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-3 grid gap-2">
        {question.left.map((left, leftIndex) => {
          const selected = state.selection[leftIndex] ?? -1
          const correct = question.answer[leftIndex]
          const isCorrect = selected === correct
          return (
            <div
              key={`${left}-${leftIndex}`}
              className={clsx(
                'grid grid-cols-[minmax(0,1fr)_88px] items-center gap-3 rounded-[11px] border px-3.5 py-2.5',
                !state.checked && 'border-line bg-raised',
                state.checked && isCorrect && 'border-ok/40 bg-ok-soft',
                state.checked && !isCorrect && 'border-bad/40 bg-bad-soft',
              )}
            >
              <div className="flex gap-2 text-[13.5px] leading-relaxed text-ink-2">
                <span className="font-semibold text-ink">{letters[leftIndex]})</span>
                <span>
                  {left}
                  {state.checked && (
                    <span className={clsx('mt-0.5 block text-[11px]', isCorrect ? 'text-ok' : 'text-bad')}>
                      {isCorrect ? `Верно: ${correct + 1}` : `Вы: ${selected >= 0 ? selected + 1 : '—'} · Верно: ${correct + 1}`}
                    </span>
                  )}
                </span>
              </div>
              <select
                aria-label={`Соответствие для ${letters[leftIndex]}`}
                value={selected}
                onChange={(event) => onSelect(leftIndex, Number(event.target.value))}
                disabled={state.checked}
                className={clsx(
                  'field h-9 px-2 py-0 text-[13px] tabular',
                  state.checked && (isCorrect ? 'border-ok/50' : 'border-bad/50'),
                )}
              >
                <option value={-1}>—</option>
                {question.right.map((_, optionIndex) => (
                  <option key={optionIndex} value={optionIndex}>
                    {optionIndex + 1}
                  </option>
                ))}
              </select>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function ClosedFeedback({ question, state }: { question: ClosedQuestion; state: ClosedState }) {
  return (
    <div
      className={clsx(
        'mt-5 animate-rise rounded-[12px] border px-4 py-3.5',
        state.correct ? 'border-ok/25 bg-ok-soft' : 'border-bad/25 bg-bad-soft',
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span
            className={clsx(
              'grid size-5 place-items-center rounded-full',
              state.correct ? 'bg-ok text-white dark:text-[#0f1f18]' : 'bg-bad text-white dark:text-[#241511]',
            )}
          >
            {state.correct ? <Check className="size-3" strokeWidth={3} /> : <X className="size-3" strokeWidth={3} />}
          </span>
          <p className="text-[13px] font-semibold text-ink">
            {state.correct ? 'Верно' : 'Есть ошибка'}
          </p>
        </div>
        <span className="text-[11px] text-ink-2 tabular">
          {state.correct ? '1' : '0'} из 1 балла
        </span>
      </div>
      {!state.correct && (
        <p className="mt-2 text-[12px] font-medium text-ink-2">
          Правильный ответ: <span className="text-ink">{correctAnswerText(question)}</span>
        </p>
      )}
      <p className="mt-2 text-[13px] leading-relaxed text-ink-2">
        {question.explanation || 'Сверьтесь с формулировками в конспекте.'}
      </p>
    </div>
  )
}

function OpenAnswer({
  question,
  state,
  onChange,
}: {
  question: OpenQuestion
  state: OpenState
  onChange: (text: string) => void
}) {
  const locked = !!state.grade
  return (
    <div className="mt-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="neutral">до {question.maxScore} {pluralRu(question.maxScore, ['балла', 'баллов', 'баллов'])}</Badge>
        <Badge tone="neutral">проверка по критериям</Badge>
      </div>

      {question.criteria.length > 0 && (
        <details className="group mt-3 rounded-[10px] border border-line bg-sunken px-3.5 py-2.5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[12px] font-medium text-ink-2">
            Что проверяет эксперт · {question.criteria.length}{' '}
            {pluralRu(question.criteria.length, ['критерий', 'критерия', 'критериев'])}
            <span className="text-ink-3 transition-transform group-open:rotate-180">↓</span>
          </summary>
          <ul className="mt-2 grid gap-1.5">
            {question.criteria.map((criterion, criterionIndex) => (
              <li key={criterionIndex} className="flex gap-2 text-[12px] leading-relaxed text-ink-2">
                <span className="mt-1.5 size-1 shrink-0 rounded-full bg-ink-3" />
                {criterion}
              </li>
            ))}
          </ul>
        </details>
      )}

      <label htmlFor={`answer-${question.id}`} className="label mt-4 mb-1.5 block">
        Ваш ответ
      </label>
      <textarea
        id={`answer-${question.id}`}
        value={state.text}
        onChange={(event) => onChange(event.target.value)}
        readOnly={locked || state.grading}
        placeholder="Сформулируйте ответ развёрнуто: тезис — пояснение — пример, если это требуется."
        className="field min-h-[180px] leading-relaxed"
      />
      <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px] text-ink-3">
        <span>{state.text.trim().length} символов</span>
        <span>{locked ? 'Ответ отправлен на проверку' : 'Рекомендуем 60+ символов и чёткую структуру'}</span>
      </div>
    </div>
  )
}

function OpenGradeResult({
  question,
  grade,
  reference,
  manual,
}: {
  question: OpenQuestion
  grade: OpenGrade
  reference: string
  manual: boolean
}) {
  const tone = grade.score === question.maxScore ? 'ok' : grade.score > 0 ? 'warn' : 'bad'
  return (
    <div
      className={clsx(
        'mt-5 animate-rise rounded-[13px] border px-4 py-4',
        tone === 'ok' && 'border-ok/25 bg-ok-soft',
        tone === 'warn' && 'border-warn/25 bg-warn-soft',
        tone === 'bad' && 'border-bad/25 bg-bad-soft',
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-[14px] font-semibold text-ink">
          {manual ? 'Самооценка' : 'Проверено по критериям ФИПИ'}
        </p>
        <span className="text-[13px] font-semibold text-ink tabular">
          {grade.score} из {question.maxScore}
        </span>
      </div>
      {grade.feedback && <p className="mt-2 text-[13px] leading-relaxed text-ink-2">{grade.feedback}</p>}

      {grade.criteriaHits.length > 0 && (
        <ul className="mt-3 grid gap-1.5 border-t border-ink/10 pt-3">
          {grade.criteriaHits.map((hit, hitIndex) => (
            <li key={hitIndex} className="flex gap-2 text-[12.5px] leading-relaxed text-ink-2">
              <span className={clsx('mt-0.5 grid size-4 shrink-0 place-items-center rounded-full', hit.met ? 'bg-ok text-white dark:text-[#0f1f18]' : 'bg-bad text-white dark:text-[#241511]')}>
                {hit.met ? <Check className="size-2.5" strokeWidth={3} /> : <X className="size-2.5" strokeWidth={3} />}
              </span>
              <span>
                {hit.criterion}
                {hit.comment && <span className="block text-[11.5px] text-ink-3">{hit.comment}</span>}
              </span>
            </li>
          ))}
        </ul>
      )}

      <details className="group mt-3 border-t border-ink/10 pt-3" open>
        <summary className="flex cursor-pointer list-none items-center gap-1.5 text-[11.5px] font-semibold tracking-[0.04em] text-ink-2 uppercase">
          <Quote className="size-3.5" /> Эталонный ответ
        </summary>
        <p className="mt-2 text-[12.5px] leading-relaxed whitespace-pre-line text-ink-2">{reference}</p>
      </details>
    </div>
  )
}

function OpenError({
  error,
  question,
  onRetry,
  onManual,
}: {
  error: { message: string; hint?: string }
  question: OpenQuestion
  onRetry: () => void
  onManual: (score: number) => void
}) {
  return (
    <div className="mt-4 rounded-[12px] border border-bad/25 bg-bad-soft px-4 py-3.5">
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bad" />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-ink">{error.message}</p>
          <p className="mt-0.5 text-[12px] leading-relaxed text-ink-2">
            {error.hint ?? 'Проверьте ключ и модель в настройках или оцените ответ по эталону.'}
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <Button variant="secondary" size="sm" onClick={onRetry} icon={<RotateCcw className="size-3.5" />}>
              Повторить
            </Button>
          </div>
        </div>
      </div>
      <div className="mt-3 border-t border-bad/20 pt-3">
        <p className="label">Эталонный ответ</p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed whitespace-pre-line text-ink-2">{question.reference}</p>
        <p className="mt-2.5 text-[11.5px] font-medium text-ink-2">Самооценка по критериям:</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {Array.from({ length: question.maxScore + 1 }, (_, score) => (
            <button
              key={score}
              type="button"
              onClick={() => onManual(score)}
              className="grid size-8 place-items-center rounded-[7px] border border-line-strong bg-raised text-[12px] font-medium text-ink-2 tabular transition-colors hover:border-accent hover:text-accent"
            >
              {score}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

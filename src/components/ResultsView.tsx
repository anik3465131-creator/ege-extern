import { useMemo, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  Clock3,
  RotateCcw,
  Sparkles,
  Target,
  Trophy,
  X,
} from 'lucide-react'
import clsx from 'clsx'
import { useApp } from '../store'
import type { AnswerRecord, Attempt } from '../types'
import { fmtDateTime, fmtDuration, pluralRu } from '../lib/format'
import { Badge, Button, ProgressBar } from './ui'

function scoreTone(percent: number): 'ok' | 'warn' | 'bad' {
  if (percent >= 80) return 'ok'
  if (percent >= 55) return 'warn'
  return 'bad'
}

function scoreCopy(attempt: Attempt): { title: string; text: string } {
  if (attempt.percent >= 90)
    return { title: 'Отличный результат', text: 'Материал держится уверенно. Поддержите форму повторением ошибок.' }
  if (attempt.percent >= 80)
    return { title: 'Цель 80+ достигнута', text: 'Хороший уровень для экзамена. Осталось закрыть точечные пробелы.' }
  if (attempt.percent >= 55)
    return { title: 'Крепкая база', text: 'До цели близко: разберите развёрнутые ответы и формулировки признаков.' }
  return { title: 'Есть над чем работать', text: 'Вернитесь к конспекту и критериям — затем пройдите тест заново.' }
}

function RecordRow({ record, index }: { record: AnswerRecord; index: number }) {
  const [open, setOpen] = useState(false)
  const tone = record.correct ? 'ok' : record.earned > 0 ? 'warn' : 'bad'
  const choiceReview =
    record.question.kind === 'open' || record.question.kind === 'match'
      ? null
      : (() => {
          const question = record.question
          const chosen = new Set((record.userAnswer.match(/\d+/g) ?? []).map((value) => Number(value) - 1))
          const correct = new Set(question.answer)
          return [...new Set([...chosen, ...correct])]
            .sort((a, b) => a - b)
            .map((optionIndex) => ({
              optionIndex,
              text: question.options[optionIndex],
              chosen: chosen.has(optionIndex),
              correct: correct.has(optionIndex),
            }))
        })()
  return (
    <li className="border-b border-line">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        className="flex w-full items-start gap-3 py-3.5 text-left"
        aria-expanded={open}
      >
        <span
          className={clsx(
            'mt-0.5 grid size-6 shrink-0 place-items-center rounded-full',
            tone === 'ok' && 'bg-ok-soft text-ok',
            tone === 'warn' && 'bg-warn-soft text-warn',
            tone === 'bad' && 'bg-bad-soft text-bad',
          )}
        >
          {record.correct ? (
            <Check className="size-3" strokeWidth={3} />
          ) : tone === 'warn' ? (
            <span className="text-[10px] font-bold">½</span>
          ) : (
            <X className="size-3" strokeWidth={3} />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-start justify-between gap-3">
            <span className="line-clamp-2 text-[13px] leading-relaxed text-ink-2">
              <span className="mr-1.5 text-[11px] text-ink-3 tabular">{String(index + 1).padStart(2, '0')}</span>
              {record.prompt}
            </span>
            <span className="shrink-0 text-[11px] text-ink-3 tabular">
              {record.earned}/{record.max}
            </span>
          </span>
          <span className="mt-0.5 block text-[11px] text-ink-3">
            {record.question.kind === 'open' ? 'развёрнутый ответ' : 'тестовая часть'}
          </span>
        </span>
        <ChevronDown className={clsx('mt-1 size-4 shrink-0 text-ink-3 transition-transform', open && 'rotate-180')} />
      </button>

      {open && (
        <div className="animate-fade mb-3 ml-9 grid gap-3">
          {choiceReview ? (
            <div className="rounded-[10px] border border-line bg-sunken px-3.5 py-3">
              <p className="label">Ваш выбор и верные варианты</p>
              <ul className="mt-2 grid gap-1.5">
                {choiceReview.map((option) => (
                  <li key={option.optionIndex} className="flex items-start gap-2 text-[12.5px] leading-relaxed">
                    <span
                      className={clsx(
                        'mt-1 grid size-4 shrink-0 place-items-center rounded-full',
                        option.correct ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad',
                      )}
                    >
                      {option.correct ? <Check className="size-2.5" strokeWidth={3} /> : <X className="size-2.5" strokeWidth={3} />}
                    </span>
                    <span className={clsx('min-w-0 flex-1', option.correct ? 'text-ink-2' : 'text-ink-3')}>
                      <span className="mr-1 font-semibold text-ink-3 tabular">{option.optionIndex + 1}.</span>
                      {option.text}
                    </span>
                    <span
                      className={clsx(
                        'shrink-0 text-[10.5px] font-medium',
                        option.correct && option.chosen && 'text-ok',
                        option.correct && !option.chosen && 'text-warn',
                        !option.correct && 'text-bad',
                      )}
                    >
                      {option.correct && option.chosen ? 'верно' : option.correct ? 'пропущено' : 'ваш выбор'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <div className="grid gap-2 rounded-[10px] border border-line bg-sunken px-3.5 py-3">
              <div>
                <p className="label">Ваш ответ</p>
                <p className="mt-1 text-[12.5px] leading-relaxed whitespace-pre-line text-ink-2">{record.userAnswer}</p>
              </div>
              <div className="border-t border-line pt-2.5">
                <p className="label">{record.question.kind === 'open' ? 'Эталон' : 'Правильный ответ'}</p>
                <p className="mt-1 text-[12.5px] leading-relaxed whitespace-pre-line text-ink-2">{record.correctAnswer}</p>
              </div>
            </div>
          )}
          {record.feedback && (
            <div className="rounded-[10px] border border-accent/20 bg-accent-soft px-3.5 py-3 text-[12.5px] leading-relaxed text-ink-2">
              <p className="label !text-accent">Комментарий эксперта</p>
              <p className="mt-1 whitespace-pre-line">{record.feedback}</p>
            </div>
          )}
          {record.criteriaHits && record.criteriaHits.length > 0 && (
            <ul className="grid gap-1.5">
              {record.criteriaHits.map((hit, hitIndex) => (
                <li key={hitIndex} className="flex gap-2 text-[12px] leading-relaxed text-ink-2">
                  <span
                    className={clsx(
                      'mt-0.5 grid size-4 shrink-0 place-items-center rounded-full',
                      hit.met ? 'bg-ok-soft text-ok' : 'bg-bad-soft text-bad',
                    )}
                  >
                    {hit.met ? <Check className="size-2.5" strokeWidth={3} /> : <X className="size-2.5" strokeWidth={3} />}
                  </span>
                  <span>
                    {hit.criterion}
                    {hit.comment && <span className="block text-[11px] text-ink-3">{hit.comment}</span>}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {record.explanation && (
            <div>
              <p className="label">Разбор</p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-ink-2">{record.explanation}</p>
            </div>
          )}
        </div>
      )}
    </li>
  )
}

export function ResultsView({ attemptId }: { attemptId: string }) {
  const { data, navigate, back, startErrorQuiz } = useApp()
  const [onlyMistakes, setOnlyMistakes] = useState(false)

  const attempt = useMemo(() => data.attempts.find((item) => item.id === attemptId), [attemptId, data.attempts])
  const topic = attempt ? data.topics.find((item) => item.id === attempt.topicId) : undefined
  const topicErrors = useMemo(
    () => Object.values(data.errors).filter((entry) => entry.topicId === attempt?.topicId),
    [attempt?.topicId, data.errors],
  )

  if (!attempt) {
    return (
      <div className="mx-auto max-w-lg py-10 text-center">
        <p className="text-[15px] font-medium text-ink">Результат не найден</p>
        <p className="mt-1 text-[13px] text-ink-3">Возможно, попытка была удалена вместе с темой.</p>
        <Button variant="primary" className="mt-5" onClick={() => navigate({ name: 'progress' })}>
          К прогрессу
        </Button>
      </div>
    )
  }

  const tone = scoreTone(attempt.percent)
  const copy = scoreCopy(attempt)
  const mistakes = attempt.records.filter((record) => !record.correct)
  const visible = onlyMistakes ? mistakes : attempt.records
  const part1Percent = attempt.part1Total ? Math.round((attempt.part1Correct / attempt.part1Total) * 100) : 0
  const part2Percent = attempt.part2Max ? Math.round((attempt.part2Score / attempt.part2Max) * 100) : 0

  return (
    <div className="mx-auto max-w-4xl">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={back}
          className="inline-flex items-center gap-1.5 rounded-md text-[13px] font-medium text-ink-3 transition-colors hover:text-ink"
        >
          <ArrowLeft className="size-4" /> Назад
        </button>
        <Badge tone={attempt.mode === 'errors' ? 'warn' : 'accent'}>
          {attempt.mode === 'errors' ? 'Тренажёр ошибок' : 'Тест ЕГЭ'}
        </Badge>
      </div>

      <section className="mt-4 overflow-hidden rounded-[20px] border border-line bg-surface">
        <div className="dot-grid border-b border-line px-6 py-7 sm:px-8 sm:py-8">
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[11px] font-medium tracking-[0.1em] text-ink-3 uppercase">
                <Clock3 className="size-3.5" /> {fmtDateTime(attempt.createdAt)} · {fmtDuration(attempt.durationSec)}
              </div>
              <h1 className="mt-2.5 text-[26px] leading-tight font-semibold tracking-[-0.03em] text-ink sm:text-[31px]">
                {attempt.topicTitle}
              </h1>
              <p className="mt-1.5 flex items-center gap-1.5 text-[13.5px] font-medium text-ink-2">
                {tone === 'ok' ? <Trophy className="size-4 text-ok" /> : <Target className="size-4 text-ink-3" />}
                {copy.title}
              </p>
              <p className="mt-1 max-w-[52ch] text-[12.5px] leading-relaxed text-ink-3">{copy.text}</p>
            </div>

            <div className="flex shrink-0 items-end gap-1">
              <span className="text-[64px] leading-none font-semibold tracking-[-0.06em] text-ink tabular">
                {attempt.percent}
              </span>
              <span className="pb-2 text-[20px] font-medium text-ink-3">%</span>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[11.5px] text-ink-3">Часть 1</p>
                <p className="text-[12px] font-semibold text-ink tabular">
                  {attempt.part1Correct}/{attempt.part1Total} · {part1Percent}%
                </p>
              </div>
              <ProgressBar
                value={part1Percent}
                tone={part1Percent >= 80 ? 'ok' : part1Percent >= 55 ? 'accent' : 'bad'}
                className="mt-1.5"
                label="Результат первой части"
              />
            </div>
            <div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-[11.5px] text-ink-3">Часть 2</p>
                <p className="text-[12px] font-semibold text-ink tabular">
                  {attempt.part2Score}/{attempt.part2Max} · {part2Percent}%
                </p>
              </div>
              <ProgressBar
                value={part2Percent}
                tone={part2Percent >= 80 ? 'ok' : part2Percent >= 55 ? 'accent' : 'bad'}
                className="mt-1.5"
                label="Результат второй части"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 sm:px-8">
          <p className="text-[12px] text-ink-3 tabular">
            {attempt.earned} из {attempt.max} {pluralRu(attempt.max, ['балла', 'баллов', 'баллов'])} · {mistakes.length}{' '}
            {pluralRu(mistakes.length, ['ошибка', 'ошибки', 'ошибок'])}
          </p>
          <div className="flex flex-wrap gap-2">
            {topic && (
              <Button variant="secondary" size="sm" onClick={() => navigate({ name: 'lesson', topicId: topic.id })}>
                К конспекту
              </Button>
            )}
            {topic && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => navigate({ name: 'quiz', topicId: topic.id, mode: 'full', fresh: true })}
                icon={<Sparkles className="size-3.5" />}
              >
                Пройти заново
              </Button>
            )}
            {topicErrors.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => startErrorQuiz(attempt.topicId)}
                icon={<RotateCcw className="size-3.5" />}
              >
                Ошибки
              </Button>
            )}
          </div>
        </div>
      </section>

      <section className="mt-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-[17px] font-semibold text-ink">Разбор ответов</h2>
            <p className="mt-0.5 text-[12px] text-ink-3">
              Нажмите на задание, чтобы увидеть ваш ответ, эталон и комментарий.
            </p>
          </div>
          <div className="inline-flex rounded-full border border-line bg-surface p-0.5">
            <button
              type="button"
              onClick={() => setOnlyMistakes(false)}
              className={clsx(
                'rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors',
                !onlyMistakes ? 'bg-inverse text-inverse-ink' : 'text-ink-3 hover:text-ink',
              )}
            >
              Все ({attempt.records.length})
            </button>
            <button
              type="button"
              onClick={() => setOnlyMistakes(true)}
              className={clsx(
                'rounded-full px-3 py-1 text-[11.5px] font-medium transition-colors',
                onlyMistakes ? 'bg-inverse text-inverse-ink' : 'text-ink-3 hover:text-ink',
              )}
            >
              Ошибки ({mistakes.length})
            </button>
          </div>
        </div>

        <div className="mt-3 rounded-[16px] border border-line bg-surface px-4 sm:px-5">
          {visible.length ? (
            <ul>
              {visible.map((record) => (
                <RecordRow key={record.key} record={record} index={attempt.records.indexOf(record)} />
              ))}
            </ul>
          ) : (
            <div className="py-8 text-center">
              <span className="mx-auto grid size-11 place-items-center rounded-full bg-ok-soft text-ok">
                <Check className="size-5" strokeWidth={3} />
              </span>
              <p className="mt-3 text-[14px] font-medium text-ink">Ошибок нет</p>
              <p className="mt-1 text-[12.5px] text-ink-3">Все задания этого теста выполнены верно.</p>
            </div>
          )}
        </div>
      </section>

      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 rounded-[14px] border border-line bg-sunken px-4 py-3.5">
        <p className="text-[12px] leading-relaxed text-ink-2">
          Результат сохранён в прогрессе. Ошибки добавлены в банк — их можно тренировать отдельно.
        </p>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => navigate({ name: 'progress' })}
          trailing={<ArrowRight className="size-3.5" />}
        >
          Открыть прогресс
        </Button>
      </div>
    </div>
  )
}

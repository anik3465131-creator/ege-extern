import type {
  AnswerRecord,
  ClosedQuestion,
  ErrorEntry,
  OpenQuestion,
  Quiz,
  QuizQuestion,
  Topic,
} from '../types'

export function questionMax(question: QuizQuestion): number {
  return question.kind === 'open' ? question.maxScore : 1
}

export function questionPrompt(question: QuizQuestion): string {
  return question.kind === 'open' ? question.prompt : question.stem
}

export function questionKey(question: QuizQuestion): string {
  const base =
    question.kind === 'open'
      ? question.prompt
      : question.kind === 'match'
        ? `${question.stem}|${question.left.join('|')}|${question.right.join('|')}`
        : `${question.stem}|${question.options.join('|')}`
  let hash = 5381
  for (let i = 0; i < base.length; i++) {
    hash = (hash * 33) ^ base.charCodeAt(i)
  }
  return `err_${(hash >>> 0).toString(36)}_${base.length.toString(36)}`
}

const LETTERS = ['А', 'Б', 'В', 'Г', 'Д', 'Е']

export function selectionComplete(question: ClosedQuestion, selection: number[] | undefined): boolean {
  if (!selection) return false
  if (question.kind === 'match') return selection.length === question.left.length && selection.every((n) => n >= 0)
  if (question.kind === 'multi') return selection.length === question.answer.length
  return selection.length === 1
}

export function requiredSelections(question: ClosedQuestion): number {
  if (question.kind === 'match') return question.left.length
  if (question.kind === 'multi') return question.answer.length
  return 1
}

export function isClosedCorrect(question: ClosedQuestion, selection: number[]): boolean {
  if (question.kind === 'match') {
    if (selection.length !== question.answer.length) return false
    return selection.every((value, index) => value === question.answer[index])
  }
  if (selection.length !== question.answer.length) return false
  const chosen = [...selection].sort((a, b) => a - b)
  const expected = [...question.answer].sort((a, b) => a - b)
  return chosen.every((value, index) => value === expected[index])
}

export function displayAnswer(question: QuizQuestion, selection: number[] | string | undefined): string {
  if (selection === undefined) return '—'
  if (question.kind === 'open') return typeof selection === 'string' && selection.trim() ? selection.trim() : '—'
  if (!Array.isArray(selection) || !selection.length) return '—'
  if (question.kind === 'match') {
    return selection.map((value, index) => `${LETTERS[index]}—${value + 1}`).join(', ')
  }
  const labels = selection.map((value) => String(value + 1))
  return labels.join(', ')
}

export function correctAnswerText(question: QuizQuestion): string {
  if (question.kind === 'open') return question.reference
  if (question.kind === 'match') {
    return question.answer.map((value, index) => `${LETTERS[index]}—${value + 1}`).join(', ')
  }
  return question.answer
    .map((value) => String(value + 1))
    .sort((a, b) => Number(a) - Number(b))
    .join(', ')
}

export function buildRecord(
  question: QuizQuestion,
  selection: number[] | string | undefined,
  options: {
    earned: number
    correct: boolean
    feedback?: string
    criteriaHits?: AnswerRecord['criteriaHits']
  },
): AnswerRecord {
  return {
    key: questionKey(question),
    question,
    prompt: questionPrompt(question),
    userAnswer: displayAnswer(question, selection),
    correctAnswer: correctAnswerText(question),
    explanation:
      question.kind === 'open'
        ? question.explanation ?? 'Проверка по критериям ФИПИ.'
        : question.explanation,
    earned: options.earned,
    max: questionMax(question),
    correct: options.correct,
    feedback: options.feedback,
    criteriaHits: options.criteriaHits,
    reference: question.kind === 'open' ? question.reference : undefined,
  }
}

export function topicTestScore(topic: Topic, attempts: { id: string; percent: number }[]): number | null {
  if (!topic.lastAttemptId) return null
  const attempt = attempts.find((a) => a.id === topic.lastAttemptId)
  return attempt ? attempt.percent : null
}

export function buildErrorQuiz(errors: ErrorEntry[], topicId?: string): Quiz | null {
  const entries = Object.values(errors)
    .filter((entry) => !topicId || entry.topicId === topicId)
    .sort((a, b) => b.misses - a.misses || b.lastMissedAt - a.lastMissedAt)
  if (!entries.length) return null
  const part1 = entries
    .map((entry) => entry.question)
    .filter((q): q is ClosedQuestion => q.kind !== 'open')
  const part2 = entries
    .map((entry) => entry.question)
    .filter((q): q is OpenQuestion => q.kind === 'open')
  return {
    title: topicId ? 'Повторение ошибок по теме' : 'Тренажёр ошибок',
    part1,
    part2,
  }
}

export function countQuestionSet(quiz: Quiz): number {
  return quiz.part1.length + quiz.part2.length
}

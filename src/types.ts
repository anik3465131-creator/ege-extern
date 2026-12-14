export type Theme = 'light' | 'dark'

export interface Settings {
  apiKey: string
  baseUrl: string
  model: string
}

export interface LessonSlide {
  title: string
  lead?: string
  bullets: string[]
  note?: string
}

export interface PlanPoint {
  text: string
  sub: string[]
  required?: boolean
}

export interface Lesson {
  title: string
  section: string
  summary: string
  definition: { term: string; text: string }
  signs: { text: string; note?: string }[]
  traps: { trap: string; why: string; fix: string }[]
  plan: { title: string; points: PlanPoint[] }
  examples: { sphere: string; text: string; link: string }[]
  terms: { term: string; definition: string }[]
  slides: LessonSlide[]
}

export type QuestionKind = 'single' | 'multi' | 'odd' | 'match' | 'open'

export interface ChoiceQuestion {
  id: string
  kind: 'single' | 'multi' | 'odd'
  stem: string
  options: string[]
  answer: number[]
  explanation: string
}

export interface MatchQuestion {
  id: string
  kind: 'match'
  stem: string
  left: string[]
  right: string[]
  answer: number[]
  explanation: string
}

export type ClosedQuestion = ChoiceQuestion | MatchQuestion

export interface OpenQuestion {
  id: string
  kind: 'open'
  prompt: string
  maxScore: number
  criteria: string[]
  reference: string
  explanation?: string
}

export type QuizQuestion = ClosedQuestion | OpenQuestion

export interface Quiz {
  title: string
  part1: ClosedQuestion[]
  part2: OpenQuestion[]
}

export interface CriterionHit {
  criterion: string
  met: boolean
  comment: string
}

export interface OpenGrade {
  score: number
  maxScore: number
  feedback: string
  criteriaHits: CriterionHit[]
  improved?: string
}

export interface AnswerRecord {
  key: string
  question: QuizQuestion
  prompt: string
  userAnswer: string
  correctAnswer: string
  explanation: string
  earned: number
  max: number
  correct: boolean
  feedback?: string
  criteriaHits?: CriterionHit[]
  reference?: string
}

export interface Attempt {
  id: string
  topicId: string
  topicTitle: string
  mode: 'full' | 'errors'
  createdAt: number
  part1Correct: number
  part1Total: number
  part2Score: number
  part2Max: number
  earned: number
  max: number
  percent: number
  durationSec: number
  records: AnswerRecord[]
}

export interface Topic {
  id: string
  title: string
  section: string
  createdAt: number
  source: 'file' | 'topic' | 'demo'
  sourceLabel?: string
  lesson: Lesson
  studiedAt?: number
  quiz?: Quiz
  quizAt?: number
  lastAttemptId?: string
}

export interface ErrorEntry {
  key: string
  topicId: string
  topicTitle: string
  question: QuizQuestion
  misses: number
  lastMissedAt: number
}

export interface AppData {
  version: 1
  settings: Settings
  topics: Topic[]
  attempts: Attempt[]
  errors: Record<string, ErrorEntry>
  activity: Record<string, number>
  theme: Theme
}

export type View =
  | { name: 'library' }
  | { name: 'upload' }
  | { name: 'generate' }
  | { name: 'progress' }
  | { name: 'lesson'; topicId: string; tab?: 'notes' | 'slides' }
  | { name: 'quiz'; topicId?: string; mode: 'full' | 'errors'; fresh?: boolean }
  | { name: 'results'; attemptId: string }

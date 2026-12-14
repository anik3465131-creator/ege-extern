import { jsonrepair } from 'jsonrepair'
import type {
  ChoiceQuestion,
  ClosedQuestion,
  CriterionHit,
  Lesson,
  LessonSlide,
  MatchQuestion,
  OpenGrade,
  OpenQuestion,
  PlanPoint,
  Quiz,
  Settings,
  Topic,
} from '../types'
import {
  buildGraderUser,
  buildLessonUser,
  buildQuizUser,
  CONNECTION_PROMPT,
  GRADER_SYSTEM,
  LESSON_SYSTEM,
  QUIZ_SYSTEM,
  type LessonInput,
  type OpenAnswerPair,
} from './prompts'
import { uid } from './storage'

type Obj = Record<string, unknown>

export class AIError extends Error {
  status?: number
  hint?: string

  constructor(message: string, options?: { status?: number; hint?: string }) {
    super(message)
    this.name = 'AIError'
    this.status = options?.status
    this.hint = options?.hint
  }
}

export function completionEndpoint(baseUrl: string): string {
  let url = baseUrl.trim().replace(/\/+$/, '')
  if (!url) throw new AIError('Укажите Base URL провайдера в настройках.')
  if (!/^https?:\/\//i.test(url)) url = `https://${url}`
  if (/\/chat\/completions$/i.test(url)) return url
  if (/\/v\d+$/i.test(url)) return `${url}/chat/completions`
  if (/\/api$/i.test(url)) return `${url}/v1/chat/completions`
  return `${url}/api/v1/chat/completions`
}

function providerHost(baseUrl: string): string {
  try {
    return new URL(baseUrl.startsWith('http') ? baseUrl : `https://${baseUrl}`).host
  } catch {
    return ''
  }
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string | ContentPart[]
}

type ContentPart =
  | { type: 'text'; text: string }
  | { type: 'image_url'; image_url: { url: string } }

interface ChatOptions {
  temperature?: number
  maxTokens?: number
  timeoutMs?: number
  signal?: AbortSignal
}

function timeoutSignal(ms: number, external?: AbortSignal) {
  const controller = new AbortController()
  let timedOut = false
  const timer = window.setTimeout(() => {
    timedOut = true
    controller.abort()
  }, ms)
  const onAbort = () => controller.abort()
  if (external) {
    if (external.aborted) controller.abort()
    else external.addEventListener('abort', onAbort, { once: true })
  }
  return {
    signal: controller.signal,
    timedOut: () => timedOut,
    cleanup: () => {
      window.clearTimeout(timer)
      external?.removeEventListener('abort', onAbort)
    },
  }
}

function errorForStatus(status: number, detail: string): AIError {
  const clean = detail.replace(/\s+/g, ' ').slice(0, 240)
  if (status === 401 || status === 403) {
    return new AIError('Провайдер не принял ключ API.', {
      status,
      hint: clean || 'Проверьте ключ и выбранный Base URL.',
    })
  }
  if (status === 402) {
    return new AIError('На балансе провайдера недостаточно средств.', { status, hint: clean })
  }
  if (status === 404) {
    return new AIError('Эндпоинт или модель не найдены.', {
      status,
      hint: clean || 'Проверьте Base URL и точное название модели.',
    })
  }
  if (status === 429) {
    return new AIError('Провайдер ограничил частоту запросов.', {
      status,
      hint: clean || 'Подождите минуту и попробуйте снова.',
    })
  }
  if (status >= 500) {
    return new AIError('Провайдер временно недоступен.', { status, hint: clean })
  }
  return new AIError('Запрос к модели не выполнился.', { status, hint: clean })
}

async function chat(settings: Settings, messages: ChatMessage[], options: ChatOptions = {}): Promise<string> {
  if (!settings.apiKey.trim()) {
    throw new AIError('Добавьте API-ключ в настройках.', {
      hint: 'Ключ хранится только в этом браузере и отправляется напрямую провайдеру.',
    })
  }
  if (!settings.model.trim()) {
    throw new AIError('Укажите модель в настройках, например google/gemini-2.5-flash.')
  }

  const endpoint = completionEndpoint(settings.baseUrl)
  const host = providerHost(settings.baseUrl)
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${settings.apiKey.trim()}`,
  }
  if (host.includes('openrouter.ai')) {
    headers['HTTP-Referer'] = 'https://ekstern.local'
    headers['X-Title'] = 'Экстерн — ЕГЭ обществознание'
  }

  const body = {
    model: settings.model.trim(),
    messages,
    temperature: options.temperature ?? 0.4,
    max_tokens: options.maxTokens ?? 7000,
    stream: false,
  }

  const timeout = timeoutSignal(options.timeoutMs ?? 240_000, options.signal)
  let response: Response
  try {
    response = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: timeout.signal,
    })
  } catch (error) {
    if (options.signal?.aborted) throw new AIError('Генерация остановлена.')
    if (timeout.timedOut()) {
      throw new AIError('Модель не ответила вовремя.', {
        hint: 'Попробуйте ещё раз или выберите более быструю модель.',
      })
    }
    throw new AIError('Не удалось связаться с провайдером.', {
      hint: 'Проверьте интернет, Base URL и доступность API. Иногда запрос блокирует CORS — попробуйте другой прокси-адрес.',
    })
  } finally {
    timeout.cleanup()
  }

  const rawText = await response.text()
  let payload: unknown = null
  try {
    payload = rawText ? JSON.parse(rawText) : null
  } catch {
    payload = null
  }

  if (!response.ok) {
    const obj = payload as { error?: { message?: string } | string } | null
    const detail =
      typeof obj?.error === 'string' ? obj.error : obj?.error?.message ?? rawText.slice(0, 300)
    throw errorForStatus(response.status, detail)
  }

  const data = payload as {
    error?: { message?: string }
    choices?: {
      finish_reason?: string
      message?: { content?: unknown; refusal?: string; reasoning_content?: string }
    }[]
  } | null
  if (data?.error?.message) throw new AIError(data.error.message)

  const choice = data?.choices?.[0]
  const content = choice?.message?.content
  let text = ''
  if (typeof content === 'string') text = content
  else if (Array.isArray(content)) {
    text = content
      .map((part) => {
        if (typeof part === 'string') return part
        if (part && typeof part === 'object' && 'text' in part) return String((part as { text: unknown }).text)
        return ''
      })
      .join('')
  }
  if (!text.trim()) {
    const reasoning = typeof choice?.message?.reasoning_content === 'string' ? choice.message.reasoning_content : ''
    if (reasoning.trim() || choice?.finish_reason === 'length') {
      throw new AIError('Модель израсходовала лимит на рассуждения и не успела ответить.', {
        hint: 'Это рассуждающая модель. Выберите модель без рассуждений или повторите запрос ещё раз.',
      })
    }
    throw new AIError('Модель вернула пустой ответ.', {
      hint: 'Проверьте, что выбранная модель поддерживает текстовую генерацию и доступна по вашему ключу.',
    })
  }
  return text
}

function extractJson(text: string): unknown {
  const cleaned = text.replace(/^\uFEFF/, '').trim()
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i)
  const source = fenced ? fenced[1].trim() : cleaned
  const firstBrace = source.indexOf('{')
  const firstBracket = source.indexOf('[')
  let start = -1
  if (firstBrace === -1) start = firstBracket
  else if (firstBracket === -1) start = firstBrace
  else start = Math.min(firstBrace, firstBracket)
  if (start === -1) throw new AIError('Модель вернула ответ без JSON.')
  const candidate = source.slice(start).trim()
  try {
    return JSON.parse(candidate)
  } catch {
    try {
      return JSON.parse(jsonrepair(candidate))
    } catch {
      throw new AIError('Не удалось разобрать JSON из ответа модели.', {
        hint: 'Попробуйте ещё раз или выберите более сильную модель.',
      })
    }
  }
}

function isObj(value: unknown): value is Obj {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}

function str(value: unknown, fallback = ''): string {
  if (typeof value === 'string') return value.trim()
  if (typeof value === 'number') return String(value)
  if (value && typeof value === 'object') {
    const obj = value as Obj
    return str(obj.text ?? obj.value ?? obj.name ?? obj.title, fallback)
  }
  return fallback
}

function strList(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => str(item)).filter(Boolean)
  }
  if (typeof value === 'string') {
    return value
      .split(/\n|•/g)
      .map((line) => line.replace(/^\s*[-—–]\s*/, '').trim())
      .filter(Boolean)
  }
  if (isObj(value)) return Object.values(value).map((item) => str(item)).filter(Boolean)
  return []
}

function bool(value: unknown): boolean {
  if (typeof value === 'boolean') return value
  if (typeof value === 'string') return /^(true|да|1|yes)$/i.test(value.trim())
  return false
}

function arr(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function normalizeLesson(payload: unknown, requestedTopic?: string): Lesson {
  if (!isObj(payload)) throw new AIError('Модель вернула урок неверного формата.')
  const root = isObj(payload.lesson) ? payload.lesson : payload

  const defRaw = root.definition ?? root.concept ?? root.key_concept
  let term = ''
  let defText = ''
  if (typeof defRaw === 'string') {
    defText = defRaw.trim()
  } else if (isObj(defRaw)) {
    term = str(defRaw.term ?? defRaw.name ?? defRaw.concept)
    defText = str(defRaw.text ?? defRaw.definition ?? defRaw.meaning)
  }
  if (!term) term = str(root.term ?? root.definition_term, requestedTopic ?? 'Ключевое понятие')

  const signsRaw = arr(root.signs ?? root.features ?? root.characteristics)
  const signs = signsRaw
    .map((item) => {
      if (typeof item === 'string') return { text: item.trim(), note: '' }
      if (isObj(item)) {
        return {
          text: str(item.text ?? item.sign ?? item.feature ?? item.name),
          note: str(item.note ?? item.comment ?? item.explanation ?? item.how ?? ''),
        }
      }
      return { text: '', note: '' }
    })
    .filter((sign) => sign.text.length > 2)

  if (signs.length < 3) {
    throw new AIError('В уроке не хватило обязательных признаков (нужно минимум 3).', {
      hint: 'Модель вернула неполный конспект. Сгенерируйте ещё раз.',
    })
  }

  const traps = arr(root.traps ?? root.mistakes ?? root.errors)
    .map((item) => {
      if (typeof item === 'string') return { trap: item.trim(), why: '', fix: '' }
      if (!isObj(item)) return { trap: '', why: '', fix: '' }
      return {
        trap: str(item.trap ?? item.mistake ?? item.error ?? item.text),
        why: str(item.why ?? item.reason ?? item.explanation),
        fix: str(item.fix ?? item.correct ?? item.right ?? item.solution),
      }
    })
    .filter((trap) => trap.trap.length > 2)
  if (!traps.length) {
    throw new AIError('Модель не описала типичные ловушки ЕГЭ. Попробуйте сгенерировать урок ещё раз.')
  }

  const planRaw = root.plan ?? root.task24 ?? root.complex_plan
  const planObj = isObj(planRaw) ? planRaw : { points: arr(planRaw) }
  const pointsRaw = arr(planObj.points ?? planObj.items ?? planObj.structure)
  let points: PlanPoint[] = pointsRaw
    .map((item) => {
      if (typeof item === 'string') return { text: item.trim(), sub: [], required: false }
      if (!isObj(item)) return { text: '', sub: [], required: false }
      return {
        text: str(item.text ?? item.point ?? item.title ?? item.name),
        sub: strList(item.sub ?? item.subpoints ?? item.children ?? item.details),
        required: bool(item.required ?? item.obligatory ?? item.mandatory),
      }
    })
    .filter((point) => point.text.length > 1)

  if (points.length < 4) {
    throw new AIError('План для задания №24 получился слишком коротким.', {
      hint: 'Нужно минимум 5 пунктов с подпунктами. Сгенерируйте заново.',
    })
  }
  if (!points.some((point) => point.required)) {
    points = points.map((point, index) => ({
      ...point,
      required: index === 0 || /понят|признак|функци|вид|основн/i.test(point.text),
    }))
  }
  const planTitleRaw = str(planObj.title, '')
  const planTitle = planTitleRaw || `План по теме «${str(root.title, requestedTopic ?? term)}»`

  const examples = arr(root.examples ?? root.task19 ?? root.illustrations)
    .map((item) => {
      if (typeof item === 'string') return { sphere: 'Пример', text: item.trim(), link: '' }
      if (!isObj(item)) return { sphere: '', text: '', link: '' }
      return {
        sphere: str(item.sphere ?? item.area ?? item.subject ?? 'Пример'),
        text: str(item.text ?? item.example ?? item.content),
        link: str(item.link ?? item.explanation ?? item.how ?? item.relevance),
      }
    })
    .filter((example) => example.text.length > 3)
  if (examples.length < 2) {
    throw new AIError('В уроке не хватило примеров для задания №19.', {
      hint: 'Попробуйте сгенерировать конспект ещё раз.',
    })
  }

  const terms = arr(root.terms ?? root.glossary ?? root.keywords)
    .map((item) => {
      if (typeof item === 'string') {
        const [head, ...rest] = item.split(/[:—–-]/)
        return { term: head.trim(), definition: rest.join('—').trim() }
      }
      if (!isObj(item)) return { term: '', definition: '' }
      return {
        term: str(item.term ?? item.word ?? item.name),
        definition: str(item.definition ?? item.meaning ?? item.text),
      }
    })
    .filter((item) => item.term && item.definition)

  const title = str(root.title, requestedTopic ?? term ?? 'Урок по обществознанию')
  const summary = str(root.summary ?? root.intro ?? root.description, defText)

  let slides: LessonSlide[] = arr(root.slides ?? root.presentation ?? root.cards)
    .map((item) => {
      if (typeof item === 'string') return { title: '', bullets: [], lead: item }
      if (!isObj(item)) return { title: '', bullets: [] }
      return {
        title: str(item.title ?? item.heading ?? item.name),
        lead: str(item.lead ?? item.subtitle ?? item.intro ?? ''),
        bullets: strList(item.bullets ?? item.points ?? item.items ?? item.content),
        note: str(item.note ?? item.footer ?? item.comment ?? ''),
      }
    })
    .filter((slide) => slide.title || slide.bullets.length)

  const baseLesson: Lesson = {
    title,
    section: str(root.section ?? root.razdel, 'Обществознание'),
    summary,
    definition: { term, text: defText || `Определение понятия «${term}».` },
    signs,
    traps,
    plan: { title: planTitle, points },
    examples,
    terms,
    slides,
  }

  if (slides.length < 4) {
    const generated = fallbackSlides(baseLesson)
    baseLesson.slides = generated
  } else {
    baseLesson.slides = slides.slice(0, 12)
  }

  return baseLesson
}

function fallbackSlides(lesson: Lesson): LessonSlide[] {
  const slides: LessonSlide[] = [
    {
      title: lesson.title,
      lead: lesson.summary,
      bullets: lesson.signs.slice(0, 3).map((sign) => sign.text),
      note: 'Раздел: ' + lesson.section,
    },
    {
      title: 'Ключевое понятие',
      lead: lesson.definition.term,
      bullets: [lesson.definition.text],
    },
    {
      title: 'Обязательные признаки',
      bullets: lesson.signs.map((sign, index) => `${index + 1}. ${sign.text}`),
      note: 'Минимум три признака — основа задания №18.',
    },
    {
      title: 'Ловушки ЕГЭ',
      bullets: lesson.traps.map((trap) => trap.trap),
      note: 'Проверьте, что не путаете близкие понятия.',
    },
    {
      title: 'План №24',
      bullets: lesson.plan.points.map((point) => point.text),
      note: 'Обязательные пункты отмечены в конспекте.',
    },
    {
      title: 'Примеры №19',
      bullets: lesson.examples.map((example) => example.text),
    },
    {
      title: 'Словарь темы',
      bullets: lesson.terms.map((term) => `${term.term}: ${term.definition}`),
    },
    {
      title: 'Проверка',
      lead: 'Готовы закрепить тему?',
      bullets: ['Сформулируйте три признака по памяти.', 'Соберите план из пяти пунктов.', 'Приведите три примера с субъектом и результатом.'],
    },
  ]
  return slides
}

function stripOptionPrefix(text: string, type: 'option' | 'left' | 'right'): string {
  let value = text.trim()
  if (type === 'left') value = value.replace(/^[А-ГA-D][).]\s*/i, '')
  else value = value.replace(/^\d+[).]\s*/, '')
  return value.trim()
}

const LETTERS = 'абвгдеёжзиклмн'

function letterToIndex(letter: string): number {
  const clean = letter.toLowerCase().replace('ё', 'е')
  const cyr = 'абвгдежзиклмн'
  const lat = 'abcdefghijklmn'
  const cyrIndex = cyr.indexOf(clean)
  if (cyrIndex >= 0) return cyrIndex
  return lat.indexOf(clean)
}

function toIndexList(value: unknown, max: number): number[] {
  const rawItems: unknown[] = []
  if (Array.isArray(value)) rawItems.push(...value)
  else if (typeof value === 'string') {
    const matches = value.match(/[0-9]+|[A-Za-zА-Яа-я]/g) ?? []
    rawItems.push(...matches)
  } else rawItems.push(value)

  const values: number[] = []
  for (const item of rawItems) {
    if (typeof item === 'number' && Number.isFinite(item)) values.push(Math.trunc(item))
    else if (typeof item === 'string') {
      const trimmed = item.trim()
      if (/^\d+$/.test(trimmed)) values.push(Number(trimmed))
      else if (/^[A-Za-zА-Яа-я]$/.test(trimmed)) values.push(letterToIndex(trimmed))
    }
  }

  let result = values
  if (result.some((n) => n > max)) {
    result = result.map((n) => n - 1)
  }
  return [...new Set(result)].filter((n) => Number.isInteger(n) && n >= 0 && n < max)
}

function parseMatchAnswer(value: unknown, left: string[], right: string[]): number[] {
  if (isObj(value)) {
    const keys = Object.keys(value)
    const byLetter = new Map<number, number>()
    for (const key of keys) {
      const letter = key.replace(/[^A-Za-zА-Яа-я]/g, '').slice(0, 1)
      const leftIndex = letterToIndex(letter)
      const numberValue = toIndexList(value[key], right.length)
      if (leftIndex >= 0 && leftIndex < left.length && numberValue.length) byLetter.set(leftIndex, numberValue[0])
    }
    if (byLetter.size === left.length) {
      return left.map((_, index) => byLetter.get(index) ?? -1)
    }
  }
  if (typeof value === 'string' && /[А-ГA-D]/i.test(value) && /\d/.test(value)) {
    const pairs = [...value.matchAll(/([А-ГA-D])\s*[-—:.)]?\s*(\d+)/gi)]
    if (pairs.length === left.length) {
      const byLetter = new Map<number, number>()
      for (const pair of pairs) {
        const leftIndex = letterToIndex(pair[1])
        const target = Number(pair[2]) - 1
        if (leftIndex >= 0 && target >= 0 && target < right.length) byLetter.set(leftIndex, target)
      }
      if (byLetter.size === left.length) return left.map((_, index) => byLetter.get(index) ?? -1)
    }
  }
  return toIndexList(value, right.length)
}

function normalizeClosed(item: unknown, index: number): ClosedQuestion | null {
  if (!isObj(item)) return null
  const rawKind = str(item.kind ?? item.type ?? item.questionType).toLowerCase()
  let kind: ClosedQuestion['kind']
  if (/match|соответств/.test(rawKind)) kind = 'match'
  else if (/odd|лишн|extra/.test(rawKind)) kind = 'odd'
  else if (/multi|несколько|multiple|select/.test(rawKind)) kind = 'multi'
  else if (/single|один|choice|выбор/.test(rawKind)) kind = 'single'
  else if (Array.isArray(item.left) || Array.isArray(item.right)) kind = 'match'
  else kind = 'single'

  const stem = str(item.stem ?? item.question ?? item.prompt ?? item.task ?? item.text)
  if (!stem) return null

  if (kind === 'match') {
    const left = strList(item.left ?? item.columnA).map((s) => stripOptionPrefix(s, 'left'))
    const right = strList(item.right ?? item.columnB).map((s) => stripOptionPrefix(s, 'right'))
    if (left.length < 2 || right.length < left.length) return null
    let answer = parseMatchAnswer(item.answer ?? item.correct ?? item.correctAnswer ?? item.key, left, right)
    if (answer.length !== left.length || answer.some((n) => n < 0 || n >= right.length)) return null
    return {
      id: str(item.id, `q${index + 1}`),
      kind,
      stem,
      left,
      right,
      answer,
      explanation: str(item.explanation ?? item.rationale ?? item.comment, ''),
    }
  }

  const options = strList(item.options ?? item.choices ?? item.variants).map((s) =>
    stripOptionPrefix(s, 'option'),
  )
  if (options.length < 3) return null
  let answer = toIndexList(item.answer ?? item.correct ?? item.correctAnswer ?? item.key, options.length)
  answer = [...new Set(answer)].sort((a, b) => a - b)
  if (!answer.length) return null
  if (kind === 'single' || kind === 'odd') {
    if (answer.length !== 1) return null
  } else if (answer.length < 2) {
    return null
  }
  return {
    id: str(item.id, `q${index + 1}`),
    kind,
    stem,
    options,
    answer,
    explanation: str(item.explanation ?? item.rationale ?? item.comment, ''),
  }
}

function normalizeOpen(item: unknown, index: number): OpenQuestion | null {
  if (!isObj(item)) return null
  const prompt = str(item.prompt ?? item.question ?? item.task ?? item.stem ?? item.text)
  if (!prompt) return null
  const criteria = strList(item.criteria ?? item.criterions ?? item.requirements)
  if (!criteria.length) return null
  const reference = str(
    item.reference ?? item.modelAnswer ?? item.model_answer ?? item.sampleAnswer ?? item.answer ?? item.key,
  )
  if (!reference) return null
  const scoreRaw = Number(item.maxScore ?? item.max_score ?? item.points ?? item.score ?? 3)
  const maxScore = Number.isFinite(scoreRaw) ? Math.min(6, Math.max(1, Math.round(scoreRaw))) : 3
  return {
    id: str(item.id, `p${index + 1}`),
    kind: 'open',
    prompt,
    maxScore,
    criteria,
    reference,
    explanation: str(item.explanation ?? item.description ?? ''),
  }
}

function normalizeQuiz(payload: unknown): Quiz {
  if (!isObj(payload)) throw new AIError('Модель вернула тест неверного формата.')
  const root = isObj(payload.quiz) ? payload.quiz : payload
  const allQuestions = arr(root.questions ?? root.items)
  let part1Raw = arr(root.part1 ?? root.part_1 ?? root.partOne)
  let part2Raw = arr(root.part2 ?? root.part_2 ?? root.partTwo)

  if (!part1Raw.length && !part2Raw.length && allQuestions.length) {
    part1Raw = allQuestions.filter((q) => !isObj(q) || !/open|text|развёрн|разверн/i.test(str((q as Obj).kind ?? (q as Obj).type)))
    part2Raw = allQuestions.filter((q) => isObj(q) && /open|text|развёрн|разверн/i.test(str((q as Obj).kind ?? (q as Obj).type)))
  }

  const usedIds = new Set<string>()
  const uniqueId = (raw: string, fallback: string) => {
    let id = raw || fallback
    if (usedIds.has(id)) id = `${fallback}_${usedIds.size + 1}`
    usedIds.add(id)
    return id
  }

  const part1 = part1Raw
    .map((item, index) => normalizeClosed(item, index))
    .filter((q): q is ClosedQuestion => !!q)
    .map((q) => ({ ...q, id: uniqueId(q.id, `q${usedIds.size + 1}`) }))
  const part2 = part2Raw
    .map((item, index) => normalizeOpen(item, index))
    .filter((q): q is OpenQuestion => !!q)
    .map((q) => ({ ...q, id: uniqueId(q.id, `p${usedIds.size + 1}`) }))

  const total = part1.length + part2.length
  if (part1.length < 7 || part2.length < 2 || total < 10) {
    throw new AIError('Модель собрала неполный тест.', {
      hint: `Получено заданий: часть 1 — ${part1.length}, часть 2 — ${part2.length}. Нужно 7–8 в части 1 и 2–3 в части 2. Попробуйте сгенерировать ещё раз.`,
    })
  }

  return {
    title: str(root.title, 'Тренировочный вариант ЕГЭ'),
    part1,
    part2,
  }
}

async function generateJson<T = unknown>(
  settings: Settings,
  messages: ChatMessage[],
  options: ChatOptions,
  transform?: (payload: unknown) => T,
): Promise<T> {
  let lastError: unknown
  for (let attempt = 0; attempt < 2; attempt++) {
    const attemptMessages = [...messages]
    if (attempt === 1) {
      attemptMessages.push({
        role: 'user',
        content:
          'Предыдущий ответ не прошёл проверку формата. Сгенерируй результат заново строго по схеме. Верни только валидный JSON без Markdown, без комментариев и без текста до или после него.',
      })
    }
    const text = await chat(settings, attemptMessages, options)
    try {
      const payload = extractJson(text)
      return transform ? transform(payload) : (payload as T)
    } catch (error) {
      lastError = error
    }
  }
  throw lastError instanceof Error ? lastError : new AIError('Не удалось получить JSON от модели.')
}

export interface LessonGenerationResult {
  lesson: Lesson
}

export async function generateLesson(
  settings: Settings,
  input: LessonInput,
  images: string[],
  signal?: AbortSignal,
): Promise<Lesson> {
  const text = buildLessonUser(input)
  let userContent: string | ContentPart[]
  if (images.length) {
    userContent = [
      { type: 'text', text },
      ...images.slice(0, 8).map((url) => ({ type: 'image_url' as const, image_url: { url } })),
    ]
  } else {
    userContent = text
  }

  return generateJson(
    settings,
    [
      { role: 'system', content: LESSON_SYSTEM },
      { role: 'user', content: userContent },
    ],
    { temperature: 0.45, maxTokens: 9000, timeoutMs: 300_000, signal },
    (payload) => normalizeLesson(payload, input.topic),
  )
}

export async function generateQuiz(settings: Settings, topic: Topic, signal?: AbortSignal): Promise<Quiz> {
  return generateJson(
    settings,
    [
      { role: 'system', content: QUIZ_SYSTEM },
      { role: 'user', content: buildQuizUser(topic) },
    ],
    { temperature: 0.55, maxTokens: 8000, timeoutMs: 240_000, signal },
    normalizeQuiz,
  )
}

export async function gradeOpenAnswers(
  settings: Settings,
  pairs: OpenAnswerPair[],
  signal?: AbortSignal,
): Promise<Record<string, OpenGrade>> {
  if (!pairs.length) return {}
  return generateJson(
    settings,
    [
      { role: 'system', content: GRADER_SYSTEM },
      { role: 'user', content: buildGraderUser(pairs) },
    ],
    { temperature: 0.2, maxTokens: 4000, timeoutMs: 180_000, signal },
    (payload) => {
      const root = isObj(payload) ? payload : {}
      const list = arr(root.grades ?? root.results ?? root.answers)
      if (!list.length) throw new AIError('Модель не вернула результаты проверки.')

      const result: Record<string, OpenGrade> = {}
      for (const item of list) {
        if (!isObj(item)) continue
        const id = str(item.id)
        const pair = pairs.find((p) => p.id === id)
        if (!pair) continue
        const scoreRaw = Number(item.score ?? item.points ?? 0)
        const score = Number.isFinite(scoreRaw) ? Math.min(pair.maxScore, Math.max(0, Math.round(scoreRaw))) : 0
        const hitsRaw = arr(item.criteriaHits ?? item.criteria_hits ?? item.criteria)
        const criteriaHits: CriterionHit[] = pair.criteria.map((criterion, index) => {
          const hitRaw = hitsRaw[index]
          const hit = isObj(hitRaw) ? hitRaw : null
          return {
            criterion: str(hit?.criterion, criterion),
            met: hit ? bool(hit.met ?? hit.satisfied ?? hit.done) : score > 0,
            comment: str(hit?.comment ?? hit?.feedback, ''),
          }
        })
        result[id] = {
          score,
          maxScore: pair.maxScore,
          feedback: str(item.feedback ?? item.comment ?? item.explanation, ''),
          criteriaHits,
          improved: str(item.improved ?? item.idealAnswer ?? item.reference, ''),
        }
      }

      if (!Object.keys(result).length) throw new AIError('Модель не смогла проверить ответы по критериям.')
      return result
    },
  )
}

export async function testConnection(settings: Settings): Promise<{ model: string; ms: number }> {
  const started = performance.now()
  await chat(
    settings,
    [{ role: 'user', content: CONNECTION_PROMPT }],
    { temperature: 0, maxTokens: 400, timeoutMs: 60_000 },
  )
  return { model: settings.model, ms: Math.round(performance.now() - started) }
}

export function friendlyError(error: unknown): { message: string; hint?: string } {
  if (error instanceof AIError) return { message: error.message, hint: error.hint }
  if (error instanceof Error) return { message: error.message }
  return { message: 'Что-то пошло не так. Попробуйте ещё раз.' }
}

export function newAttemptId(): string {
  return uid('attempt')
}

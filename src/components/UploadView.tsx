import { useEffect, useRef, useState, type DragEvent, type KeyboardEvent } from 'react'
import {
  FileText,
  FileUp,
  Image as ImageIcon,
  KeyRound,
  Loader2,
  Presentation,
  Sparkles,
  UploadCloud,
  X,
} from 'lucide-react'
import clsx from 'clsx'
import { useApp } from '../store'
import { generateLesson, friendlyError } from '../lib/ai'
import { kindOf, fileSizeLabel, parseUserFile, totalTextLength, type ParsedFile } from '../lib/parseFiles'
import { pluralRu } from '../lib/format'
import { uid } from '../lib/storage'
import { Badge, Button, Callout, IconButton, Spinner } from './ui'
import { GenerationPanel, LessonSkeleton } from './Loading'

const MAX_FILES = 12
const MAX_MATERIAL = 60_000

function fileIcon(kind: ParsedFile['kind']) {
  if (kind === 'pptx') return <Presentation className="size-4.5" />
  if (kind === 'pdf') return <FileText className="size-4.5" />
  if (kind === 'image') return <ImageIcon className="size-4.5" />
  return <FileText className="size-4.5" />
}

function fileMeta(file: ParsedFile): string {
  if (file.status === 'parsing') return 'Читаем файл…'
  if (file.status === 'error') return fileSizeLabel(file.size)
  if (file.kind === 'image') return `${fileSizeLabel(file.size)} · изображение для модели`
  if (file.text) {
    const pages = file.slides ? `${file.slides} ${pluralRu(file.slides, ['слайд', 'слайда', 'слайдов'])} · ` : ''
    return `${pages}${file.text.length.toLocaleString('ru-RU')} знаков`
  }
  return fileSizeLabel(file.size)
}

export function UploadView() {
  const { data, addTopic, requireKey, openSettings, toast } = useApp()
  const [files, setFiles] = useState<ParsedFile[]>([])
  const [dragging, setDragging] = useState(false)
  const [topicHint, setTopicHint] = useState('')
  const [generating, setGenerating] = useState(false)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState<{ message: string; hint?: string } | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const abortRef = useRef<AbortController | null>(null)

  const ready = files.filter((file) => file.status === 'ready')
  const readyText = ready.filter((file) => file.text)
  const readyImages = ready.filter((file) => file.image)
  const hasMaterial = readyText.length > 0 || readyImages.length > 0
  const chars = totalTextLength(files)
  const parsing = files.some((file) => file.status === 'parsing')
  const stages = [
    'Читаем материал',
    'Сверяем с кодификатором',
    'Собираем признаки и ловушки',
    'Пишем план №24 и слайды',
    'Проверяем формат конспекта',
  ]
  const stageIndex = elapsed < 3 ? 0 : elapsed < 10 ? 1 : elapsed < 24 ? 2 : elapsed < 45 ? 3 : 4

  useEffect(() => {
    if (!generating) return
    const started = Date.now()
    setElapsed(0)
    const timer = window.setInterval(() => {
      setElapsed(Math.floor((Date.now() - started) / 1000))
    }, 1000)
    return () => window.clearInterval(timer)
  }, [generating])

  const addFiles = async (incoming: FileList | File[]) => {
    const list = Array.from(incoming)
    if (!list.length) return
    const room = MAX_FILES - files.length
    if (room <= 0) {
      toast(`Можно загрузить не больше ${MAX_FILES} файлов за один урок`, 'error')
      return
    }
    const accepted = list.slice(0, room)
    if (list.length > room) {
      toast(`Добавлены первые ${room} файла из ${list.length}`, 'info')
    }
    const placeholders: ParsedFile[] = accepted.map((file) => ({
      id: uid('file'),
      file,
      name: file.name,
      size: file.size,
      kind: kindOf(file),
      status: 'parsing',
    }))
    setFiles((prev) => [...prev, ...placeholders])
    await Promise.all(
      placeholders.map(async (placeholder) => {
        const parsed = await parseUserFile(placeholder.file)
        setFiles((prev) =>
          prev.map((file) => (file.id === placeholder.id ? { ...parsed, id: placeholder.id } : file)),
        )
      }),
    )
  }

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setDragging(false)
    void addFiles(event.dataTransfer.files)
  }

  const openPicker = () => inputRef.current?.click()

  const onDropzoneKey = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      openPicker()
    }
  }

  const removeFile = (id: string) => setFiles((prev) => prev.filter((file) => file.id !== id))

  const startGeneration = async () => {
    if (!hasMaterial) {
      toast('Добавьте презентацию, PDF или скриншот слайдов', 'error')
      return
    }
    if (!requireKey()) return

    setError(null)
    setGenerating(true)
    const controller = new AbortController()
    abortRef.current = controller

    let remaining = MAX_MATERIAL
    const chunks: string[] = []
    for (const file of readyText) {
      if (remaining <= 0) break
      const text = (file.text ?? '').slice(0, remaining)
      remaining -= text.length
      chunks.push(`Файл: ${file.name}\n${text}`)
    }
    const material = chunks.join('\n\n')
    const images = readyImages.map((file) => file.image!).filter(Boolean)
    const sourceLabel = ready.map((file) => file.name).join(', ')

    try {
      const lesson = await generateLesson(
        data.settings,
        {
          topic: topicHint.trim() || undefined,
          material,
          imageCount: images.length,
          files: ready.map((file) => ({ name: file.name, slides: file.slides, kind: file.kind })),
        },
        images,
        controller.signal,
      )
      addTopic({
        id: uid('topic'),
        title: lesson.title,
        section: lesson.section,
        createdAt: Date.now(),
        source: 'file',
        sourceLabel,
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

  const cancelGeneration = () => {
    abortRef.current?.abort()
    setGenerating(false)
  }

  return (
    <div>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-[32px] leading-[1.05] font-semibold tracking-[-0.04em] text-ink sm:text-[38px]">
            Из файла в конспект
          </h1>
          <p className="mt-2.5 max-w-[62ch] text-[14.5px] leading-relaxed text-ink-2">
            Загрузите презентацию, PDF или скриншоты слайдов. ИИ соберёт конспект по стандартам ЕГЭ: признаки,
            ловушки, план №24 и примеры.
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
            <Button variant="secondary" size="sm" onClick={startGeneration}>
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
            title="Собираем конспект и слайды"
            stages={stages}
            stageIndex={stageIndex}
            elapsed={elapsed}
            onCancel={cancelGeneration}
            note={
              files.length
                ? `Материалы: ${files.map((file) => file.name).join(', ')}`
                : undefined
            }
          />
          <LessonSkeleton />
        </div>
      ) : (
        <div className="mt-8 grid gap-7 lg:grid-cols-[minmax(0,1fr)_310px]">
          <div className="min-w-0">
            <div
              role="button"
              tabIndex={0}
              aria-label="Загрузить файлы: презентация, PDF или изображения"
              onClick={openPicker}
              onKeyDown={onDropzoneKey}
              onDragOver={(event) => {
                event.preventDefault()
                setDragging(true)
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={clsx(
                'group relative flex min-h-[240px] cursor-pointer flex-col items-center justify-center rounded-[20px] border-2 border-dashed px-6 py-9 text-center transition-colors',
                dragging
                  ? 'border-accent bg-accent-soft'
                  : 'border-line-strong bg-surface hover:border-ink-3 hover:bg-raised',
              )}
            >
              <input
                ref={inputRef}
                type="file"
                multiple
                accept=".pptx,.pdf,.png,.jpg,.jpeg,.webp,.txt,.md,image/png,image/jpeg,image/webp,application/pdf"
                className="sr-only"
                onChange={(event) => {
                  if (event.target.files) void addFiles(event.target.files)
                  event.target.value = ''
                }}
              />
              <span
                className={clsx(
                  'grid size-12 place-items-center rounded-[14px] transition-colors',
                  dragging ? 'bg-accent text-accent-ink' : 'bg-accent-soft text-accent group-hover:bg-accent group-hover:text-accent-ink',
                )}
              >
                <UploadCloud className="size-6" />
              </span>
              <p className="mt-4 text-[16px] font-medium text-ink">Перетащите файлы сюда</p>
              <p className="mt-1 text-[13px] text-ink-3">или нажмите, чтобы выбрать — можно несколько сразу</p>
              <div className="mt-4 flex flex-wrap justify-center gap-1.5">
                {['PPTX', 'PDF', 'PNG', 'JPG', 'TXT'].map((format) => (
                  <span
                    key={format}
                    className="rounded-[5px] border border-line bg-raised px-1.5 py-0.5 text-[10px] font-semibold tracking-[0.04em] text-ink-3"
                  >
                    {format}
                  </span>
                ))}
              </div>
              <p className="mt-3 text-[11.5px] text-ink-3">До {MAX_FILES} файлов · скриншоты читаются как изображения</p>
            </div>

            {files.length > 0 && (
              <section className="mt-6">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-[14px] font-semibold text-ink">
                    Материалы <span className="ml-1 text-[12px] font-normal text-ink-3 tabular">{files.length}</span>
                  </h2>
                  <span className="text-[11.5px] text-ink-3 tabular">
                    {chars > 0 ? `${chars.toLocaleString('ru-RU')} знаков текста` : 'текст ещё не извлечён'}
                  </span>
                </div>
                <ul className="mt-2 border-t border-line">
                  {files.map((file) => (
                    <li key={file.id} className="flex items-start gap-3 border-b border-line py-3">
                      {file.kind === 'image' && file.image ? (
                        <img
                          src={file.image}
                          alt=""
                          className="size-10 shrink-0 rounded-[8px] border border-line object-cover"
                        />
                      ) : (
                        <span className="grid size-10 shrink-0 place-items-center rounded-[8px] border border-line bg-surface text-ink-3">
                          {fileIcon(file.kind)}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="max-w-full truncate text-[13.5px] font-medium text-ink">{file.name}</p>
                          {file.status === 'parsing' && <Spinner className="size-3.5 text-accent" />}
                          {file.status === 'error' && <Badge tone="bad">ошибка</Badge>}
                          {file.status === 'ready' && file.kind !== 'image' && <Badge tone="ok">текст готов</Badge>}
                        </div>
                        <p className="mt-0.5 text-[11.5px] text-ink-3">{fileMeta(file)}</p>
                        {file.error && <p className="mt-1 text-[11.5px] leading-relaxed text-bad">{file.error}</p>}
                        {file.status === 'ready' && file.text && (
                          <details className="group mt-1.5">
                            <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-[11.5px] font-medium text-accent hover:underline">
                              <span className="group-open:hidden">Показать извлечённый текст</span>
                              <span className="hidden group-open:inline">Скрыть текст</span>
                            </summary>
                            <pre className="mt-2 max-h-36 overflow-y-auto rounded-[8px] border border-line bg-sunken px-3 py-2 text-[11.5px] leading-relaxed whitespace-pre-wrap text-ink-2">
                              {file.text.slice(0, 4000)}
                              {file.text.length > 4000 ? '\n…' : ''}
                            </pre>
                          </details>
                        )}
                      </div>
                      <IconButton label={`Удалить ${file.name}`} onClick={() => removeFile(file.id)} className="size-8">
                        <X className="size-4" />
                      </IconButton>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="mt-6">
              <label htmlFor="topic-hint" className="label mb-2 block">
                Уточнить тему <span className="normal-case tracking-normal text-ink-3">(необязательно)</span>
              </label>
              <input
                id="topic-hint"
                value={topicHint}
                onChange={(event) => setTopicHint(event.target.value)}
                placeholder="Например: Политическая элита"
                className="field max-w-xl"
              />
              <p className="mt-1.5 text-[11.5px] text-ink-3">
                Если не указывать, модель определит тему по материалу и назовёт её по кодификатору.
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-5">
              <p className="max-w-[42ch] text-[12px] leading-relaxed text-ink-3">
                {parsing
                  ? 'Дождитесь, пока файлы прочитаются.'
                  : hasMaterial
                    ? `Готово к отправке: ${readyText.length ? `${readyText.length} ${pluralRu(readyText.length, ['файл', 'файла', 'файлов'])} с текстом` : ''}${readyText.length && readyImages.length ? ' и ' : ''}${readyImages.length ? `${readyImages.length} ${pluralRu(readyImages.length, ['изображение', 'изображения', 'изображений'])}` : ''}.`
                    : 'Добавьте хотя бы один файл с текстом или изображение.'}
              </p>
              <Button
                variant="primary"
                size="lg"
                onClick={startGeneration}
                disabled={!hasMaterial || parsing}
                loading={false}
                icon={<Sparkles className="size-4" />}
                trailing={<FileUp className="size-4 opacity-60" />}
              >
                Собрать конспект
              </Button>
            </div>
          </div>

          <aside className="grid content-start gap-4">
            <section className="rounded-[16px] border border-line bg-surface p-5">
              <p className="label">Что попадёт в урок</p>
              <ul className="mt-3.5 grid gap-4">
                {[
                  ['№18', 'Обязательные признаки', 'Минимум 3 — с пояснением, как отвечать.'],
                  ['Ловушки', 'Частые ошибки ЕГЭ', 'Как теряют баллы и как формулировать верно.'],
                  ['№24', 'Готовый сложный план', 'С пометками обязательных пунктов.'],
                  ['№19', 'Примеры для второй части', 'С субъектом, действием и результатом.'],
                  ['Слайды', 'Мини-презентация', '8–10 карточек для быстрого повторения.'],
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
              </ul>
            </section>

            <section className="rounded-[16px] border border-line bg-surface p-5">
              <p className="label">Чтобы конспект был точнее</p>
              <ul className="mt-3 grid gap-2.5 text-[12px] leading-relaxed text-ink-2">
                <li className="flex gap-2">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-3" />
                  PPTX с текстом на слайдах обрабатывается лучше, чем скан.
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-3" />
                  Если слайды — картинки, приложите 3–8 чётких скриншотов.
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-3" />
                  Один урок — одна тема. Разные темы лучше загружать отдельно.
                </li>
                <li className="flex gap-2">
                  <span className="mt-2 size-1 shrink-0 rounded-full bg-ink-3" />
                  Для PDF без текстового слоя нужны изображения страниц.
                </li>
              </ul>
            </section>

            <section className="rounded-[16px] border border-line bg-sunken p-4">
              <div className="flex items-center gap-2 text-ink-3">
                <Loader2 className="size-3.5" />
                <p className="text-[11.5px] font-medium">Обычно генерация занимает 20–60 секунд</p>
              </div>
            </section>
          </aside>
        </div>
      )}
    </div>
  )
}

import { uid } from './storage'

export type FileKind = 'pptx' | 'pdf' | 'image' | 'text' | 'other'

export interface ParsedFile {
  id: string
  file: File
  name: string
  size: number
  kind: FileKind
  status: 'parsing' | 'ready' | 'error'
  text?: string
  image?: string
  slides?: number
  error?: string
}

export function kindOf(file: File): FileKind {
  const name = file.name.toLowerCase()
  if (name.endsWith('.pptx')) return 'pptx'
  if (name.endsWith('.pdf')) return 'pdf'
  if (file.type.startsWith('image/')) return 'image'
  if (name.endsWith('.txt') || name.endsWith('.md')) return 'text'
  return 'other'
}

export const SUPPORTED_HINT = 'PPTX, PDF, PNG, JPG, WEBP или TXT'

function humanSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} Б`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} КБ`
  return `${(bytes / (1024 * 1024)).toFixed(1)} МБ`
}

export function fileSizeLabel(bytes: number): string {
  return humanSize(bytes)
}

function collectText(node: unknown, out: string[]): void {
  if (node == null) return
  if (typeof node === 'string') return
  if (Array.isArray(node)) {
    for (const item of node) collectText(item, out)
    return
  }
  if (typeof node !== 'object') return
  for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
    if (key === 'a:t') {
      const values = Array.isArray(value) ? value : [value]
      for (const v of values) if (typeof v === 'string' && v.trim()) out.push(v.trim())
    } else {
      collectText(value, out)
    }
  }
}

function naturalCompare(a: string, b: string): number {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' })
}

async function parsePptx(file: File): Promise<{ text: string; slides: number }> {
  const [{ default: JSZip }, { parseStringPromise }] = await Promise.all([
    import('jszip'),
    import('xml2js'),
  ])
  const zip = await JSZip.loadAsync(file)
  const slidePaths = Object.keys(zip.files)
    .filter((path) => /^ppt\/slides\/slide\d+\.xml$/i.test(path))
    .sort(naturalCompare)

  if (!slidePaths.length) {
    throw new Error('В файле не нашлись слайды. Проверьте, что это корректная презентация .pptx.')
  }

  const chunks: string[] = []
  for (let i = 0; i < slidePaths.length; i++) {
    const xml = await zip.files[slidePaths[i]].async('string')
    const parsed = await parseStringPromise(xml, { explicitArray: true })
    const lines: string[] = []
    collectText(parsed, lines)
    if (lines.length) {
      chunks.push(`Слайд ${i + 1}\n${lines.join('\n')}`)
    }
  }

  return { text: chunks.join('\n\n'), slides: slidePaths.length }
}

async function parsePdf(file: File): Promise<{ text: string; pages: number }> {
  const [pdfjs, worker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ])
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default
  const buffer = await file.arrayBuffer()
  const doc = await pdfjs.getDocument({ data: new Uint8Array(buffer) }).promise
  const pageCount = doc.numPages
  const pages: string[] = []

  for (let pageNumber = 1; pageNumber <= pageCount; pageNumber++) {
    const page = await doc.getPage(pageNumber)
    const content = await page.getTextContent()
    const parts: string[] = []
    for (const item of content.items) {
      if ('str' in item && item.str) {
        parts.push(item.str)
        if ('hasEOL' in item && item.hasEOL) parts.push('\n')
      }
    }
    const text = parts
      .join(' ')
      .replace(/[ \t]+\n/g, '\n')
      .replace(/[ \t]{2,}/g, ' ')
      .trim()
    if (text) pages.push(`Страница ${pageNumber}\n${text}`)
  }

  await doc.destroy()

  if (!pages.length) {
    throw new Error(
      'В PDF нет текстового слоя — похоже, это скан или фото. Загрузите скриншоты страниц как изображения, и модель прочитает их.',
    )
  }

  return { text: pages.join('\n\n'), pages: pageCount }
}

async function compressImage(file: File): Promise<string> {
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = () => reject(new Error('Не удалось прочитать изображение.'))
    reader.readAsDataURL(file)
  })

  try {
    const bitmap = await createImageBitmap(file)
    const maxSide = 1600
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Canvas недоступен')
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, width, height)
    context.drawImage(bitmap, 0, 0, width, height)
    bitmap.close()
    return canvas.toDataURL('image/jpeg', 0.9)
  } catch {
    return dataUrl
  }
}

export async function parseUserFile(file: File): Promise<ParsedFile> {
  const base: ParsedFile = {
    id: uid('file'),
    file,
    name: file.name,
    size: file.size,
    kind: kindOf(file),
    status: 'parsing',
  }

  const maxBytes = 32 * 1024 * 1024
  if (file.size > maxBytes) {
    return { ...base, status: 'error', error: 'Файл больше 32 МБ. Разделите его на части.' }
  }
  if (base.kind === 'other') {
    return {
      ...base,
      status: 'error',
      error: 'Формат не поддерживается. Нужен PPTX, PDF, изображение или TXT.',
    }
  }

  try {
    if (base.kind === 'pptx') {
      const { text, slides } = await parsePptx(file)
      if (text.trim().length < 20) {
        throw new Error('На слайдах почти нет текста. Загрузите скриншоты слайдов как изображения.')
      }
      return { ...base, status: 'ready', text, slides }
    }
    if (base.kind === 'pdf') {
      const { text, pages } = await parsePdf(file)
      return { ...base, status: 'ready', text, slides: pages }
    }
    if (base.kind === 'image') {
      const image = await compressImage(file)
      return { ...base, status: 'ready', image }
    }
    const text = (await file.text()).trim()
    if (!text) throw new Error('Файл пустой.')
    return { ...base, status: 'ready', text }
  } catch (error) {
    return {
      ...base,
      status: 'error',
      error: error instanceof Error ? error.message : 'Не удалось прочитать файл.',
    }
  }
}

export function totalTextLength(files: ParsedFile[]): number {
  return files.reduce((sum, file) => sum + (file.text?.length ?? 0), 0)
}

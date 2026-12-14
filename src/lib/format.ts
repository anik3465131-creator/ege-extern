const MONTHS = ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек']

export function pluralRu(n: number, forms: [string, string, string]): string {
  const abs = Math.abs(n) % 100
  const last = abs % 10
  if (abs > 10 && abs < 20) return forms[2]
  if (last > 1 && last < 5) return forms[1]
  if (last === 1) return forms[0]
  return forms[2]
}

export function fmtDate(ts: number): string {
  const date = new Date(ts)
  return `${date.getDate()} ${MONTHS[date.getMonth()]}`
}

export function fmtDateFull(ts: number): string {
  const date = new Date(ts)
  const year = date.getFullYear()
  const now = new Date()
  const sameYear = year === now.getFullYear()
  return sameYear ? fmtDate(ts) : `${fmtDate(ts)} ${year}`
}

export function fmtDateTime(ts: number): string {
  const date = new Date(ts)
  const hh = String(date.getHours()).padStart(2, '0')
  const mm = String(date.getMinutes()).padStart(2, '0')
  return `${fmtDateFull(ts)}, ${hh}:${mm}`
}

export function fmtDuration(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} с`
  const min = Math.floor(seconds / 60)
  const rest = Math.round(seconds % 60)
  return rest ? `${min} мин ${rest} с` : `${min} мин`
}

export function pct(correct: number, total: number): number {
  if (!total) return 0
  return Math.round((correct / total) * 100)
}

export function shortNumber(n: number): string {
  return new Intl.NumberFormat('ru-RU').format(n)
}

export function truncate(text: string, length: number): string {
  if (text.length <= length) return text
  return `${text.slice(0, length).trimEnd()}…`
}

// Small helpers for showing things in plain words.

/** "youtube.com/x" -> "https://youtube.com/x". Leaves real schemes alone. */
export function normalizeUrl(value: string): string {
  const v = value.trim()
  if (!v) return ''
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(v) || /^(mailto|tel):/i.test(v)) return v
  return `https://${v}`
}

/** True when the whole text is one web address (so a paste can become a Link). */
export function looksLikeUrl(value: string): boolean {
  const v = value.trim()
  if (!v || /\s/.test(v)) return false
  if (/^https?:\/\/\S+$/i.test(v)) return true
  return /^(www\.)?[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(:\d+)?([/?#]\S*)?$/i.test(v)
}

/** "github.com" from "https://www.github.com/x" (or the text itself if it isn't a URL). */
export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return url
  }
}

/** Up to two capital letters for an app badge: "Google Drive" -> "GD". */
export function initials(name: string): string {
  const words = name.trim().split(/[\s._-]+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[1][0]).toUpperCase()
}

/** "just now", "5 min ago", "3 h ago", "yesterday", "4 days ago", or a date. */
export function timeAgo(iso: string, now: number = Date.now()): string {
  const then = new Date(iso).getTime()
  const sec = Math.max(0, Math.round((now - then) / 1000))
  if (sec < 60) return 'just now'
  const min = Math.round(sec / 60)
  if (min < 60) return `${min} min ago`
  const h = Math.round(min / 60)
  if (h < 24) return `${h} h ago`
  const days = Math.round(h / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return `${days} days ago`
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })
}

/** "Good morning" / "Good afternoon" / "Good evening" for the hour given. */
export function greeting(hour: number = new Date().getHours()): string {
  if (hour < 5 || hour >= 18) return 'evening'
  if (hour < 12) return 'morning'
  return 'afternoon'
}

/** "2026-12-14" for a Date, in local time. */
export function isoDate(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

/** A Date at local midnight from "2026-12-14". */
export function fromIsoDate(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(d: Date, days: number): Date {
  const copy = new Date(d)
  copy.setDate(copy.getDate() + days)
  return copy
}

/** "Today", "Tomorrow", "Yesterday", "Mon", or "3 Jan", plus "6:00 PM" when there's a time. */
export function dueLabel(date: string | null, time: string | null = null, now: Date = new Date()): string {
  if (!date) return 'No date'
  const day = fromIsoDate(date)
  const today = fromIsoDate(isoDate(now))
  const diff = Math.round((day.getTime() - today.getTime()) / 86_400_000)
  let label: string
  if (diff === 0) label = 'Today'
  else if (diff === 1) label = 'Tomorrow'
  else if (diff === -1) label = 'Yesterday'
  else if (diff > 1 && diff < 7) label = day.toLocaleDateString('en-GB', { weekday: 'short' })
  else label = day.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: day.getFullYear() === today.getFullYear() ? undefined : 'numeric' })
  if (time) {
    const [h, m] = time.split(':').map(Number)
    const t = new Date(day)
    t.setHours(h, m)
    label += `, ${t.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`
  }
  return label
}

/** True when a date is before today. */
export function isPast(date: string | null, now: Date = new Date()): boolean {
  return !!date && date < isoDate(now)
}

/** The browser's time zone name, e.g. "Asia/Kolkata". */
export const timeZone = () => Intl.DateTimeFormat().resolvedOptions().timeZone

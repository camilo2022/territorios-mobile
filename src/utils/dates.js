/**
 * Fechas sin librerías. El backend manda `scheduled_at` como 'AAAA-MM-DD HH:mm:ss' (hora local, sin zona) y las fechas
 * sueltas como 'AAAA-MM-DD'. Todo se trata como hora local para que no haya corrimientos por zona horaria.
 */
const pad = (n) => String(n).padStart(2, '0')

export const DAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const DAYS_SHORT = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
export const MONTHS_SHORT = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export const cap = (text) => (text ? text.charAt(0).toUpperCase() + text.slice(1) : text)

/** 'AAAA-MM-DD HH:mm:ss' | 'AAAA-MM-DD' | ISO → Date local (o null). */
export const parseDate = (value) => {
  if (!value) return null
  if (value instanceof Date) return value
  const text = String(value)
  const match = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?/.exec(text)
  if (!match) return null
  const [, y, m, d, hh = '0', mm = '0', ss = '0'] = match
  return new Date(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), Number(ss))
}

export const toDateString = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
export const toDateTimeString = (date) => `${toDateString(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}:00`
export const today = () => toDateString(new Date())

/** 'dd/mm/aaaa' */
export const formatDate = (value) => {
  const date = parseDate(value)
  return date ? `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}` : '—'
}

/** '9:00 a. m.' en 12 horas */
export const formatTime = (value) => {
  const date = parseDate(value)
  if (!date) return '—'
  const hours = date.getHours()
  return `${hours % 12 === 0 ? 12 : hours % 12}:${pad(date.getMinutes())} ${hours < 12 ? 'a. m.' : 'p. m.'}`
}

/** 'Sábado 12 de diciembre' */
export const formatLongDate = (value) => {
  const date = parseDate(value)
  return date ? `${cap(DAYS[date.getDay()])} ${date.getDate()} de ${MONTHS[date.getMonth()]}` : '—'
}

/** '12 dic' */
export const formatShortDate = (value) => {
  const date = parseDate(value)
  return date ? `${date.getDate()} ${MONTHS_SHORT[date.getMonth()]}` : '—'
}

/* ---------- Semanas ISO (lo que espera `?week=2026-W50`) ---------- */

/** Lunes de la semana de `date` (00:00). */
export const startOfWeek = (date) => {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

export const addDays = (date, days) => {
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate(), date.getHours(), date.getMinutes())
  next.setDate(next.getDate() + days)
  return next
}

/** 'AAAA-Wss' de la semana ISO que contiene `date`. */
export const isoWeek = (date) => {
  const thursday = addDays(startOfWeek(date), 3)
  const firstThursday = new Date(thursday.getFullYear(), 0, 4)
  const week = 1 + Math.round(((thursday - firstThursday) / 86400000 - 3 + ((firstThursday.getDay() + 6) % 7)) / 7)
  return `${thursday.getFullYear()}-W${pad(week)}`
}

/** 'Semana del 7 al 13 de diciembre' */
export const weekLabel = (start) => {
  const end = addDays(start, 6)
  const sameMonth = start.getMonth() === end.getMonth()
  return sameMonth
    ? `${start.getDate()} al ${end.getDate()} de ${MONTHS[end.getMonth()]}`
    : `${start.getDate()} ${MONTHS_SHORT[start.getMonth()]} al ${end.getDate()} ${MONTHS_SHORT[end.getMonth()]}`
}

/* ---------- Tiempo relativo (eventos y notificaciones) ---------- */

/** 'hace un momento', 'hace 5 min', 'hace 2 h', 'ayer', 'hace 9 días', 'hace 3 meses' */
export const relativeTime = (value, now = new Date()) => {
  const date = parseDate(value)
  if (!date) return '—'
  const minutes = Math.floor((now - date) / 60000)
  if (minutes < 1) return 'hace un momento'
  if (minutes < 60) return `hace ${minutes} min`
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const days = Math.round((startToday - startDate) / 86400000)
  if (days === 0) return `hace ${Math.floor(minutes / 60)} h`
  if (days === 1) return 'ayer'
  if (days < 60) return `hace ${days} días`
  if (days < 365) return `hace ${Math.floor(days / 30)} meses`
  const years = Math.floor(days / 365)
  return `hace ${years} ${years === 1 ? 'año' : 'años'}`
}

/** Título del día para agrupar listas: 'Hoy', 'Ayer' o 'Sábado 12 de diciembre' (con el año si no es el actual). */
export const dayLabel = (value, now = new Date()) => {
  const date = parseDate(value)
  if (!date) return '—'
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const startDate = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const days = Math.round((startToday - startDate) / 86400000)
  if (days === 0) return 'Hoy'
  if (days === 1) return 'Ayer'
  const label = formatLongDate(date)
  return date.getFullYear() === now.getFullYear() ? label : `${label} de ${date.getFullYear()}`
}

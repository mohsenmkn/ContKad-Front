export function formatJalaliDate(value) {
  if (!value) return '—'

  const dateOnly = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)
  const date = dateOnly
    ? (() => {
        const [year, month, day] = value.split('-').map(Number)
        return new Date(year, month - 1, day)
      })()
    : new Date(value)

  if (Number.isNaN(date.getTime())) return String(value)
  return new Intl.DateTimeFormat('fa-IR-u-ca-persian-nu-arab', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone: 'Asia/Tehran',
  }).format(date)
}

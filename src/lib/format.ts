export function formatDate(iso: string, locale: string) {
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-LY' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(`${iso}T12:00:00`))
}

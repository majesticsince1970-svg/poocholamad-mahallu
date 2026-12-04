import { differenceInYears, format, parseISO } from 'date-fns'

const inrFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})

const inrExactFormatter = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

const indianNumberFormatter = new Intl.NumberFormat('en-IN')

export function formatINR(amount: number, showDecimals = false): string {
  return showDecimals ? inrExactFormatter.format(amount) : inrFormatter.format(amount)
}

export function formatIndianNumber(n: number): string {
  return indianNumberFormatter.format(n)
}

export function formatDate(dateStr: string | null | undefined, pattern = 'dd MMM yyyy'): string {
  if (!dateStr) return '—'
  try {
    const d = dateStr.length === 10 ? parseISO(`${dateStr}T00:00:00`) : parseISO(dateStr)
    return format(d, pattern)
  } catch {
    return dateStr
  }
}

export function formatMonthPeriod(period: string): string {
  return formatDate(period, 'MMM yyyy')
}

export function formatDateTime(dateStr: string | null | undefined): string {
  if (!dateStr) return '—'
  try {
    return format(parseISO(dateStr), 'dd MMM yyyy, hh:mm a')
  } catch {
    return dateStr
  }
}

export function calculateAge(dob: string | null | undefined): number | null {
  if (!dob) return null
  try {
    return differenceInYears(new Date(), parseISO(dob))
  } catch {
    return null
  }
}

export function normalizeIndianPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '')
  if (digits.length === 10) return `+91${digits}`
  if (digits.length === 12 && digits.startsWith('91')) return `+${digits}`
  return raw.trim()
}

export function formatPhoneDisplay(phone: string | null | undefined): string {
  if (!phone) return '—'
  const digits = phone.replace(/\D/g, '')
  if (digits.length === 12 && digits.startsWith('91')) {
    return `+91 ${digits.slice(2, 7)} ${digits.slice(7)}`
  }
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`
  }
  return phone
}

export function isValidIndianPhone(raw: string): boolean {
  return /^(\+91)?[6-9][0-9]{9}$/.test(raw.replace(/\s+/g, ''))
}

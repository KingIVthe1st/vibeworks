/* Pure helpers for the /audit/ intake: UTM capture, validation, the Google
   Form body and the Calendly hand-off. No DOM here, so it is all testable. */

import { FORM_FIELDS, type FormField, type GoogleFormConfig } from './config'

export const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'] as const
export type UtmKey = (typeof UTM_KEYS)[number]
export type Utms = Record<UtmKey, string>

export const UTM_STORAGE_KEY = 'vw-audit-utms'

interface KeyValueStore {
  getItem(key: string): string | null
  setItem(key: string, value: string): void
}

const emptyUtms = (): Utms => ({ utm_source: '', utm_medium: '', utm_campaign: '', utm_content: '', utm_term: '' })

/** Reads the five UTM params from a query string. utm_source is lowercased. */
export function readUtms(search: string): Utms {
  const params = new URLSearchParams(search)
  const utms = emptyUtms()
  for (const key of UTM_KEYS) utms[key] = (params.get(key) ?? '').trim().slice(0, 200)
  utms.utm_source = utms.utm_source.toLowerCase()
  return utms
}

/**
 * Last-touch attribution: if the URL carries any UTM, all five are written to
 * storage (overwriting). If it carries none, the stored set is used.
 */
export function resolveUtms(search: string, store: KeyValueStore | null): Utms {
  const fromUrl = readUtms(search)
  const present = UTM_KEYS.some((key) => fromUrl[key] !== '')
  try {
    if (present) {
      store?.setItem(UTM_STORAGE_KEY, JSON.stringify(fromUrl))
      return fromUrl
    }
    const saved = store?.getItem(UTM_STORAGE_KEY)
    if (!saved) return fromUrl
    const parsed = JSON.parse(saved) as Partial<Utms>
    const utms = emptyUtms()
    for (const key of UTM_KEYS) utms[key] = typeof parsed[key] === 'string' ? parsed[key] : ''
    return utms
  } catch {
    return fromUrl
  }
}

/** ISO 8601 with the visitor's UTC offset, e.g. 2026-12-16T12:04:11-05:00. */
export function isoWithOffset(date: Date): string {
  const pad = (n: number) => String(Math.trunc(Math.abs(n))).padStart(2, '0')
  const offset = -date.getTimezoneOffset()
  const sign = offset >= 0 ? '+' : '-'
  return (
    `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}` +
    `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}` +
    `${sign}${pad(offset / 60)}:${pad(offset % 60)}`
  )
}

/** Accepts "acme.com" and returns "https://acme.com". Empty string if it isn't a public web address. */
export function normalizeWebsite(raw: string): string {
  let value = raw.trim()
  if (!value) return ''
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`
  try {
    const url = new URL(value)
    const host = url.hostname
    if (!host.includes('.') || host.endsWith('.') || /\s/.test(value)) return ''
    if (host === 'localhost' || /^\d+(\.\d+){3}$/.test(host)) return ''
    return url.origin + (url.pathname === '/' ? '' : url.pathname) + url.search
  } catch {
    return ''
  }
}

export const COMPANY_TYPES = ['agency', 'professional-services', 'home-services', 'consulting', 'child-care', 'other-service', 'not-service']
export const REVENUE_BANDS = ['<50k', '50-100k', '100-250k', '250k-1m', '1m+']
export const TEAM_SIZES = ['solo', '2-10', '11-50', '51+']
export const HEARD_FROM = [
  'yt-video',
  'yt-short',
  'ig-feed',
  'ig-story',
  'li-personal',
  'li-company',
  'x',
  'fb',
  'ivandfero-show',
  'audit-video',
  'demo-line',
  'referral',
  'search',
  'other',
]

export interface IntakeInput {
  first_name: string
  email: string
  website: string
  company_type: string
  revenue_band: string
  team_size: string
  bottlenecks: string
  heard_from: string
  heard_from_other: string
  consent: boolean
}

export type IntakeErrors = Partial<Record<keyof IntakeInput, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export const LIMITS = { first_name: 40, bottlenecksMin: 20, bottlenecksMax: 600, heard_from_other: 80 }

export function validateIntake(input: IntakeInput): IntakeErrors {
  const errors: IntakeErrors = {}
  const name = input.first_name.trim()
  if (!name) errors.first_name = 'Add your first name.'
  else if (name.length > LIMITS.first_name) errors.first_name = `Keep it under ${LIMITS.first_name} characters.`

  const email = input.email.trim()
  if (!email) errors.email = 'Add your work email.'
  else if (!EMAIL.test(email) || email.length > 254) errors.email = 'That email doesn’t look right.'

  if (!input.website.trim()) errors.website = 'Add your company website.'
  else if (!normalizeWebsite(input.website)) errors.website = 'Use your public site, like acme.com.'

  if (!COMPANY_TYPES.includes(input.company_type)) errors.company_type = 'Choose one.'
  if (!REVENUE_BANDS.includes(input.revenue_band)) errors.revenue_band = 'Choose one.'
  if (!TEAM_SIZES.includes(input.team_size)) errors.team_size = 'Choose one.'

  const week = input.bottlenecks.trim()
  if (!week) errors.bottlenecks = 'Tell us what eats your week.'
  else if (week.length < LIMITS.bottlenecksMin) errors.bottlenecks = `A little more, please: at least ${LIMITS.bottlenecksMin} characters.`
  else if (week.length > LIMITS.bottlenecksMax) errors.bottlenecks = `Keep it under ${LIMITS.bottlenecksMax} characters.`

  if (!HEARD_FROM.includes(input.heard_from)) errors.heard_from = 'Choose one.'
  if (input.heard_from === 'other' && input.heard_from_other.trim().length > LIMITS.heard_from_other)
    errors.heard_from_other = `Keep it under ${LIMITS.heard_from_other} characters.`

  if (!input.consent) errors.consent = 'Tick this so we can send your audit.'
  return errors
}

export type IntakeRecord = Record<FormField, string>

/** The full row the form store receives, with every field name exact. */
export function buildRecord(input: IntakeInput, utms: Utms, landingTs: string): IntakeRecord {
  return {
    ...utms,
    landing_ts: landingTs,
    first_name: input.first_name.trim(),
    email: input.email.trim(),
    website: normalizeWebsite(input.website),
    company_type: input.company_type,
    revenue_band: input.revenue_band,
    team_size: input.team_size,
    bottlenecks: input.bottlenecks.trim(),
    heard_from: input.heard_from,
    heard_from_other: input.heard_from === 'other' ? input.heard_from_other.trim() : '',
    consent: input.consent ? 'yes' : '',
  }
}

/** True only when the action URL and every entry ID are filled in. */
export function isFormConfigured(config: GoogleFormConfig): boolean {
  return (
    /^https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/formResponse$/.test(config.action) &&
    FORM_FIELDS.every((field) => /^entry\.\d+$/.test(config.entries[field]))
  )
}

/** The urlencoded body Google Forms accepts on formResponse. */
export function buildGoogleFormBody(config: GoogleFormConfig, record: IntakeRecord): URLSearchParams {
  const body = new URLSearchParams()
  for (const field of FORM_FIELDS) body.append(config.entries[field], record[field])
  return body
}

/**
 * Calendly link with UTMs, plus name and email only when given (the
 * confirmation panel). Never uses a1: the home page already sends a brief there.
 */
export function buildCalendlyUrl(base: string, utms: Utms, person?: { name: string; email: string }): string {
  const url = new URL(base)
  if (person?.name) url.searchParams.set('name', person.name)
  if (person?.email) url.searchParams.set('email', person.email)
  for (const key of UTM_KEYS) if (utms[key]) url.searchParams.set(key, utms[key])
  return url.href
}

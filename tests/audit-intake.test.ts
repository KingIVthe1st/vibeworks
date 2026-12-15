import { describe, expect, it } from 'vitest'
import { FORM_FIELDS, GOOGLE_FORM, type GoogleFormConfig } from '../src/audit/config'
import {
  buildCalendlyUrl,
  buildGoogleFormBody,
  buildRecord,
  isFormConfigured,
  isoWithOffset,
  normalizeWebsite,
  readUtms,
  resolveUtms,
  UTM_STORAGE_KEY,
  validateIntake,
  type IntakeInput,
} from '../src/audit/intake'

const memory = () => {
  const data = new Map<string, string>()
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => void data.set(key, value),
    data,
  }
}

const valid: IntakeInput = {
  first_name: ' Dana ',
  email: 'dana@acme.com',
  website: 'acme.com',
  company_type: 'home-services',
  revenue_band: '100-250k',
  team_size: '11-50',
  bottlenecks: 'chasing estimates, after-hours calls, the Friday report',
  heard_from: 'ivandfero-show',
  heard_from_other: 'ignored unless other',
  consent: true,
}

describe('UTM capture', () => {
  it('reads all five params and lowercases utm_source', () => {
    expect(readUtms('?utm_source=IG&utm_medium=bio&utm_campaign=bio-2026w51&utm_content=bio-2026w51&utm_term=x')).toEqual({
      utm_source: 'ig',
      utm_medium: 'bio',
      utm_campaign: 'bio-2026w51',
      utm_content: 'bio-2026w51',
      utm_term: 'x',
    })
  })

  it('stores a full set when any UTM is present, overwriting the last one (last touch)', () => {
    const store = memory()
    resolveUtms('?utm_source=yt&utm_campaign=a', store)
    const second = resolveUtms('?utm_source=li', store)
    expect(second.utm_source).toBe('li')
    expect(second.utm_campaign).toBe('')
    expect(JSON.parse(store.data.get(UTM_STORAGE_KEY)!)).toEqual(second)
  })

  it('falls back to the stored set when the URL has none', () => {
    const store = memory()
    resolveUtms('?utm_source=x&utm_medium=bio', store)
    expect(resolveUtms('', store)).toMatchObject({ utm_source: 'x', utm_medium: 'bio' })
  })

  it('survives missing or broken storage', () => {
    expect(resolveUtms('', null).utm_source).toBe('')
    const broken = memory()
    broken.setItem(UTM_STORAGE_KEY, '{not json')
    expect(resolveUtms('', broken).utm_source).toBe('')
  })
})

describe('landing timestamp', () => {
  it('is ISO 8601 with an offset', () => {
    expect(isoWithOffset(new Date())).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/)
  })
})

describe('website', () => {
  it('adds https:// and accepts real domains', () => {
    expect(normalizeWebsite('acme.com')).toBe('https://acme.com')
    expect(normalizeWebsite(' https://www.acme.co.uk/about ')).toBe('https://www.acme.co.uk/about')
  })

  it('rejects things that are not public sites', () => {
    for (const bad of ['', 'acme', 'localhost:3000', '192.168.1.4', 'acme .com']) expect(normalizeWebsite(bad)).toBe('')
  })
})

describe('validation', () => {
  it('passes a complete intake', () => {
    expect(validateIntake(valid)).toEqual({})
  })

  it('flags every required field when empty', () => {
    const errors = validateIntake({
      first_name: '',
      email: '',
      website: '',
      company_type: '',
      revenue_band: '',
      team_size: '',
      bottlenecks: '',
      heard_from: '',
      heard_from_other: '',
      consent: false,
    })
    expect(Object.keys(errors).sort()).toEqual(
      ['bottlenecks', 'company_type', 'consent', 'email', 'first_name', 'heard_from', 'revenue_band', 'team_size', 'website'].sort(),
    )
  })

  it('enforces the spec limits', () => {
    expect(validateIntake({ ...valid, first_name: 'x'.repeat(41) }).first_name).toBeTruthy()
    expect(validateIntake({ ...valid, email: 'dana@acme' }).email).toBeTruthy()
    expect(validateIntake({ ...valid, bottlenecks: 'too short' }).bottlenecks).toBeTruthy()
    expect(validateIntake({ ...valid, bottlenecks: 'x'.repeat(601) }).bottlenecks).toBeTruthy()
    expect(validateIntake({ ...valid, heard_from: 'other', heard_from_other: 'x'.repeat(81) }).heard_from_other).toBeTruthy()
    expect(validateIntake({ ...valid, company_type: 'bank' }).company_type).toBeTruthy()
  })

  it('accepts the animated show as a source', () => {
    expect(validateIntake({ ...valid, heard_from: 'ivandfero-show' }).heard_from).toBeUndefined()
  })
})

describe('record and Google Form body', () => {
  const utms = readUtms('?utm_source=ig&utm_medium=bio&utm_campaign=bio-2026w51&utm_content=bio-2026w51')
  const record = buildRecord(valid, utms, '2026-12-16T12:04:11-05:00')

  it('has exactly the spec field names, trimmed and normalized', () => {
    expect(Object.keys(record)).toEqual([...FORM_FIELDS])
    expect(record.first_name).toBe('Dana')
    expect(record.website).toBe('https://acme.com')
    expect(record.heard_from_other).toBe('')
    expect(record.consent).toBe('yes')
  })

  it('maps every field to its entry ID', () => {
    const config: GoogleFormConfig = {
      action: 'https://docs.google.com/forms/d/e/1FAIpQLSdTest/formResponse',
      entries: Object.fromEntries(FORM_FIELDS.map((field, i) => [field, `entry.${1000 + i}`])) as GoogleFormConfig['entries'],
    }
    expect(isFormConfigured(config)).toBe(true)
    const body = buildGoogleFormBody(config, record)
    expect(body.get('entry.1000')).toBe('ig')
    expect(body.get('entry.1006')).toBe('Dana')
    expect(Array.from(body.keys())).toHaveLength(FORM_FIELDS.length)
  })

  it('treats a partly filled config as test mode', () => {
    expect(isFormConfigured({ ...GOOGLE_FORM, action: 'https://docs.google.com/forms/d/e/abc/formResponse' })).toBe(false)
  })
})

describe('Calendly hand-off', () => {
  const utms = readUtms('?utm_source=li&utm_medium=bio&utm_campaign=bio-2026w51&utm_content=featured-2026w51')

  it('carries UTMs only on header and hero buttons', () => {
    const url = new URL(buildCalendlyUrl('https://calendly.com/ndburton/30min', utms))
    expect(url.origin + url.pathname).toBe('https://calendly.com/ndburton/30min')
    expect(url.searchParams.get('utm_content')).toBe('featured-2026w51')
    expect(url.searchParams.has('name')).toBe(false)
    expect(url.searchParams.has('utm_term')).toBe(false)
    expect(url.searchParams.has('a1')).toBe(false)
  })

  it('adds name and email after the intake', () => {
    const url = new URL(buildCalendlyUrl('https://calendly.com/ndburton/30min', utms, { name: 'Dana', email: 'dana+x@acme.com' }))
    expect(url.searchParams.get('name')).toBe('Dana')
    expect(url.searchParams.get('email')).toBe('dana+x@acme.com')
  })

  it('is a bare link with no attribution', () => {
    expect(buildCalendlyUrl('https://calendly.com/ndburton/30min', readUtms(''))).toBe('https://calendly.com/ndburton/30min')
  })
})

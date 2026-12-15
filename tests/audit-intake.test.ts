import { describe, expect, it } from 'vitest'
import { FORM_FIELDS } from '../src/audit/config'
import {
  buildCalendlyUrl,
  buildRecord,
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

describe('intake record', () => {
  const utms = readUtms('?utm_source=ig&utm_medium=bio&utm_campaign=bio-2026w51&utm_content=bio-2026w51')
  const record = buildRecord(valid, utms, '2026-12-16T12:04:11-05:00')

  it('has exactly the spec field names, trimmed and normalized', () => {
    expect(Object.keys(record)).toEqual([...FORM_FIELDS])
    expect(record.first_name).toBe('Dana')
    expect(record.website).toBe('https://acme.com')
    expect(record.heard_from_other).toBe('')
    expect(record.consent).toBe('yes')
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

describe('audit Worker', () => {
  const origin = 'https://vibeworksstudio.ai'
  const payload = {
    ...buildRecord(valid, readUtms('?utm_source=ig'), '2026-12-16T12:04:11-05:00'),
    referrer: 'https://example.org/page',
    company_site: '',
  }

  async function send(body: unknown, source = origin, method = 'POST') {
    const { default: worker } = await import('../workers/audit-intake/src/index')
    const writes: string[][] = []
    const DB = {
      prepare: () => ({
        bind: (...values: string[]) => ({
          async run() {
            writes.push(values)
            return { success: true }
          },
        }),
      }),
    }
    const response = await worker.fetch(new Request(origin + '/api/audit', {
      method,
      headers: { Origin: source, 'Content-Type': 'application/json' },
      body: method === 'POST' ? JSON.stringify(body) : undefined,
    }), { DB })
    return { response, writes }
  }

  it('acknowledges an inserted lead', async () => {
    const { response, writes } = await send(payload)
    expect(response.status).toBe(201)
    expect(await response.json()).toMatchObject({ id: expect.any(String) })
    expect(writes).toHaveLength(1)
    expect(writes[0]).toContain(payload.email)
  })

  it('allows a preflight without writing', async () => {
    const { response, writes } = await send(null, origin, 'OPTIONS')
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(origin)
    expect(writes).toHaveLength(0)
  })

  it.each(['https://example.org', 'http://localhost:5173'])('denies %s on production', async source => {
    const { response, writes } = await send(payload, source)
    expect(response.status).toBe(403)
    expect(response.headers.has('Access-Control-Allow-Origin')).toBe(false)
    expect(writes).toHaveLength(0)
  })

  it.each([{ consent: 'no' }, { email: 'bad' }, { first_name: 42 }, { team_size: '' },
    { landing_ts: 'invalid' }, { bottlenecks: 'x'.repeat(17000) }])('rejects invalid input %#', async patch => {
    const { response, writes } = await send({ ...payload, ...patch })
    expect(response.status).toBeGreaterThanOrEqual(400)
    expect(writes).toHaveLength(0)
  })

  it('drops honeypot submissions', async () => {
    expect((await send({ ...payload, company_site: 'filled' })).writes).toHaveLength(0)
  })
})

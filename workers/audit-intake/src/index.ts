import { FORM_FIELDS, type FormField } from '../../../src/audit/config'
import { buildRecord, readUtms, validateIntake, UTM_KEYS, type IntakeInput, type IntakeRecord } from '../../../src/audit/intake'

/** Structural D1 shape: keeps the Worker type-checkable without @cloudflare/workers-types. */
interface D1Like {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown> } }
}

interface Env {
  DB: D1Like
}

const PATH = '/api/audit'
const MAX_BODY_BYTES = 16 * 1024
const PROD_HOSTS = new Set(['vibeworksstudio.ai', 'www.vibeworksstudio.ai'])
const LOOPBACK_HOSTS = new Set(['localhost', '127.0.0.1'])
const EXTRA_FIELDS = ['company_site', 'referrer'] as const
const ALLOWED_KEYS = new Set<string>([...FORM_FIELDS, ...EXTRA_FIELDS])
const LANDING_TS = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}[+-]\d{2}:\d{2}$/
const COLUMNS = ['id', 'created_at', ...FORM_FIELDS, 'referrer']
const INSERT_SQL = `INSERT INTO audit_submissions (${COLUMNS.join(', ')}) VALUES (${COLUMNS.map(() => '?').join(', ')})`

/**
 * Production: the Origin must equal the request's own origin on an allowed host.
 * Dev: only when the Worker itself runs on loopback, any http loopback origin is allowed.
 */
function allowedOrigin(request: Request): string | null {
  const origin = request.headers.get('Origin')
  if (!origin) return null
  const self = new URL(request.url)
  if (PROD_HOSTS.has(self.hostname)) return self.protocol === "https:" && !self.port && origin === self.origin ? origin : null
  if (LOOPBACK_HOSTS.has(self.hostname)) {
    try {
      const o = new URL(origin)
      return o.protocol === 'http:' && LOOPBACK_HOSTS.has(o.hostname) && o.origin === origin ? origin : null
    } catch {
      return null
    }
  }
  return null
}

function json(status: number, body: unknown, origin: string | null): Response {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    Vary: 'Origin',
  }
  if (origin) headers['Access-Control-Allow-Origin'] = origin
  return new Response(JSON.stringify(body), { status, headers })
}

/** Reads at most `limit` bytes from the stream; null if it is larger. */
async function readBounded(request: Request, limit = MAX_BODY_BYTES): Promise<string | null> {
  const declared = Number(request.headers.get('Content-Length') ?? '0')
  if (declared > limit) return null
  if (!request.body) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.byteLength
    if (size > limit) {
      await reader.cancel().catch(() => {})
      return null
    }
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let offset = 0
  for (const chunk of chunks) {
    bytes.set(chunk, offset)
    offset += chunk.byteLength
  }
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes)
}

/** Keeps origin + path of an http(s) referrer; drops query and hash. */
function cleanReferrer(raw: string): string {
  try {
    const url = new URL(raw)
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return ''
    return (url.origin + url.pathname).slice(0, 500)
  } catch {
    return ''
  }
}

type Payload = IntakeRecord & { company_site: string; referrer: string }

/** Flat object, exactly the 16 record fields plus company_site and referrer, all strings. */
function parsePayload(value: unknown): Payload | null {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return null
  const obj = value as Record<string, unknown>
  const keys = Object.keys(obj)
  if (keys.length !== ALLOWED_KEYS.size || !keys.every((k) => ALLOWED_KEYS.has(k))) return null
  if (!keys.every((k) => typeof obj[k] === 'string')) return null
  return obj as Payload
}

/** Re-runs the page's own validation and requires the record to be exactly what buildRecord makes. */
function validateRecord(p: Payload): Record<string, string> | null {
  if (p.consent !== 'yes') return { consent: 'invalid' }
  if (!LANDING_TS.test(p.landing_ts) || !Number.isFinite(Date.parse(p.landing_ts))) return { landing_ts: 'invalid' }
  const input: IntakeInput = {
    first_name: p.first_name,
    email: p.email,
    website: p.website,
    company_type: p.company_type,
    revenue_band: p.revenue_band,
    team_size: p.team_size,
    bottlenecks: p.bottlenecks,
    heard_from: p.heard_from,
    heard_from_other: p.heard_from_other,
    consent: true,
  }
  const errors = validateIntake(input)
  if (Object.keys(errors).length) return errors as Record<string, string>
  const utms = readUtms(new URLSearchParams(UTM_KEYS.map((k) => [k, p[k]])).toString())
  const expected = buildRecord(input, utms, p.landing_ts)
  const mismatch = FORM_FIELDS.filter((f: FormField) => expected[f] !== p[f])
  return mismatch.length ? Object.fromEntries(mismatch.map((f) => [f, 'not normalized'])) : null
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url)
    if (url.pathname !== PATH) return json(404, { error: 'not_found' }, null)
    const origin = allowedOrigin(request)
    if (!origin) return json(403, { error: 'forbidden_origin' }, null)

    if (request.method === 'OPTIONS') {
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Origin': origin,
          'Access-Control-Allow-Methods': 'POST',
          'Access-Control-Allow-Headers': 'Content-Type',
          'Access-Control-Max-Age': '600',
          Vary: 'Origin',
        },
      })
    }
    if (request.method !== 'POST') return json(405, { error: 'method_not_allowed' }, origin)

    const type = (request.headers.get('Content-Type') ?? '').split(';')[0].trim().toLowerCase()
    if (type !== 'application/json') return json(415, { error: 'unsupported_media_type' }, origin)

    let text: string | null
    try {
      text = await readBounded(request)
    } catch {
      return json(400, { error: 'invalid_body' }, origin)
    }
    if (text === null) return json(413, { error: 'too_large' }, origin)

    let parsed: unknown
    try {
      parsed = JSON.parse(text)
    } catch {
      return json(400, { error: 'invalid_json' }, origin)
    }
    const payload = parsePayload(parsed)
    if (!payload) return json(400, { error: 'invalid_shape' }, origin)

    const id = crypto.randomUUID()
    // Honeypot filled: look successful, store nothing.
    if (payload.company_site !== '') return json(201, { id }, origin)

    const fields = validateRecord(payload)
    if (fields) return json(422, { error: 'invalid_fields', fields }, origin)

    const createdAt = new Date().toISOString()
    try {
      await env.DB.prepare(INSERT_SQL)
        .bind(id, createdAt, ...FORM_FIELDS.map((f) => payload[f]), cleanReferrer(payload.referrer))
        .run()
    } catch {
      return json(500, { error: 'storage_failed' }, origin)
    }
    return json(201, { id }, origin)
  },
}

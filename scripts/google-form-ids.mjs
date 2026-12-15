// Turns a Google Form pre-filled link into the GOOGLE_FORM block for
// src/audit/config.ts. See the HOOKUP notes at the top of that file.
//
//   node scripts/google-form-ids.mjs "https://docs.google.com/forms/d/e/<ID>/viewform?usp=pp_url&entry.111=utm_source&..."
//
// In the pre-filled link, each question's answer must be its own field name
// (utm_source, first_name, ...). For the consent question, answer "consent".

const FIELDS = [
  'utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'landing_ts',
  'first_name', 'email', 'website', 'company_type', 'revenue_band', 'team_size',
  'bottlenecks', 'heard_from', 'heard_from_other', 'consent',
]

const raw = process.argv[2]
if (!raw) {
  console.error('Usage: node scripts/google-form-ids.mjs "<pre-filled link>"')
  process.exit(1)
}

const url = new URL(raw)
const match = url.pathname.match(/\/forms\/d\/e\/([\w-]+)\//)
if (!match) {
  console.error('That is not a public Google Form link (expected /forms/d/e/<ID>/viewform).')
  process.exit(1)
}

const entries = {}
for (const [key, value] of url.searchParams) {
  if (!/^entry\.\d+$/.test(key)) continue
  const name = value.trim()
  if (FIELDS.includes(name)) entries[name] = key
}

const missing = FIELDS.filter((field) => !entries[field])
if (missing.length) {
  console.error(`Missing from the link: ${missing.join(', ')}. Answer each question with its own field name and copy the link again.`)
  process.exit(1)
}

console.log(`export const GOOGLE_FORM: GoogleFormConfig = {
  action: 'https://docs.google.com/forms/d/e/${match[1]}/formResponse',
  entries: {
${FIELDS.map((field) => `    ${field}: '${entries[field]}',`).join('\n')}
  },
}`)

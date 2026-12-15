/* ==========================================================================
   /audit/ intake: where submissions go.

   The page posts its own styled form into a free Google Form (decision #2,
   Q-61ddd5). Until GOOGLE_FORM.action and every entry ID below are filled in,
   the page runs in TEST MODE: it validates, logs the payload to the console,
   shows the confirmation panel with a visible "Test mode" chip, and posts
   nothing anywhere.

   HOOKUP (about 5 minutes, $0):
   1. Create the Google Form: one short-answer question per field below, titled
      with the exact field name (bottlenecks can be a paragraph question).
      Leave every question optional. Do not turn on "Collect email addresses"
      or "Restrict to users", or outside visitors cannot submit.
   2. In the form editor: ⋮ menu → "Get pre-filled link". Type each question's
      own title as its answer (utm_source → "utm_source", and so on), then
      "Get link" → "Copy link".
   3. Run:  node scripts/google-form-ids.mjs "<the copied link>"
      It prints the finished GOOGLE_FORM block. Paste it over the one below.
   ========================================================================== */

/** The intake fields the Google Form stores, in column order. */
export const FORM_FIELDS = [
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'landing_ts',
  'first_name',
  'email',
  'website',
  'company_type',
  'revenue_band',
  'team_size',
  'bottlenecks',
  'heard_from',
  'heard_from_other',
  'consent',
] as const

export type FormField = (typeof FORM_FIELDS)[number]

export interface GoogleFormConfig {
  /** https://docs.google.com/forms/d/e/<FORM_ID>/formResponse */
  action: string
  /** Our field name → the Google Form's entry ID, e.g. 'entry.1234567890'. */
  entries: Record<FormField, string>
}

export const GOOGLE_FORM: GoogleFormConfig = {
  action: '',
  entries: {
    utm_source: '',
    utm_medium: '',
    utm_campaign: '',
    utm_content: '',
    utm_term: '',
    landing_ts: '',
    first_name: '',
    email: '',
    website: '',
    company_type: '',
    revenue_band: '',
    team_size: '',
    bottlenecks: '',
    heard_from: '',
    heard_from_other: '',
    consent: '',
  },
}

/** Natasha's 30-minute fit call (decision #3). */
export const CALENDLY_URL = 'https://calendly.com/ndburton/30min'

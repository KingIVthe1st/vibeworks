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

/** Natasha's 30-minute fit call (decision #3). */
export const CALENDLY_URL = 'https://calendly.com/ndburton/30min'

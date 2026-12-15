import { CALENDLY_URL, GOOGLE_FORM } from './audit/config'
import {
  buildCalendlyUrl,
  buildGoogleFormBody,
  buildRecord,
  isFormConfigured,
  isoWithOffset,
  LIMITS,
  resolveUtms,
  validateIntake,
  type IntakeErrors,
  type IntakeInput,
} from './audit/intake'

/* -------------------------------------------------------------------------
   Attribution: UTMs (last touch, kept for the session) and landing time
   ---------------------------------------------------------------------- */

function sessionStore(): Storage | null {
  try {
    return window.sessionStorage
  } catch {
    return null
  }
}

const utms = resolveUtms(location.search, sessionStore())
const landingTs = isoWithOffset(new Date())

/* Header and hero Calendly buttons carry UTMs only, never name or email. */
document.querySelectorAll<HTMLAnchorElement>('a[data-calendly]').forEach((link) => {
  link.href = buildCalendlyUrl(CALENDLY_URL, utms)
})

/* -------------------------------------------------------------------------
   Reading progress bar (same as the home page)
   ---------------------------------------------------------------------- */

const progress = document.getElementById('progress')
const onScroll = () => {
  const max = document.documentElement.scrollHeight - innerHeight
  if (progress) progress.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`
}
addEventListener('scroll', onScroll, { passive: true })
onScroll()

/* -------------------------------------------------------------------------
   FAQ: one answer open at a time
   ---------------------------------------------------------------------- */

const answers = document.querySelectorAll<HTMLDetailsElement>('[data-faq] details')
answers.forEach((answer) =>
  answer.addEventListener('toggle', () => {
    if (answer.open) answers.forEach((other) => other !== answer && (other.open = false))
  }),
)

/* -------------------------------------------------------------------------
   The intake form
   ---------------------------------------------------------------------- */

const form = document.getElementById('intake-form') as HTMLFormElement | null
const done = document.getElementById('intake-done')
const status = document.getElementById('au-status')
const book = document.getElementById('au-book') as HTMLAnchorElement | null
const configured = isFormConfigured(GOOGLE_FORM)

if (!configured) {
  document.querySelectorAll<HTMLElement>('[data-test-chip]').forEach((chip) => (chip.hidden = false))
  console.info('[audit] Test mode: GOOGLE_FORM in src/audit/config.ts is not filled in. Submissions are logged, not stored.')
}

if (form && done && status && book) {
  const field = <T extends HTMLElement = HTMLInputElement>(name: string) =>
    form.querySelector<T>(`[name="${name}"]`)

  for (const [key, value] of Object.entries(utms)) {
    const input = field(key)
    if (input) input.value = value
  }
  const landing = field('landing_ts')
  if (landing) landing.value = landingTs

  /* "Other" reveals "Tell us where". */
  const heard = field<HTMLSelectElement>('heard_from')
  const otherWrap = form.querySelector<HTMLElement>('[data-field="heard_from_other"]')
  heard?.addEventListener('change', () => {
    if (!otherWrap) return
    otherWrap.hidden = heard.value !== 'other'
    if (!otherWrap.hidden) field('heard_from_other')?.focus()
  })

  /* Character counter on the bottlenecks box. */
  const week = field<HTMLTextAreaElement>('bottlenecks')
  const count = document.getElementById('c-bottlenecks')
  const updateCount = () => {
    if (!week || !count) return
    const length = week.value.trim().length
    count.textContent = `${week.value.length} / ${LIMITS.bottlenecksMax}`
    count.classList.toggle('is-short', length > 0 && length < LIMITS.bottlenecksMin)
  }
  week?.addEventListener('input', updateCount)
  updateCount()

  const read = (): IntakeInput => {
    const data = new FormData(form)
    const text = (name: string) => String(data.get(name) ?? '')
    return {
      first_name: text('first_name'),
      email: text('email'),
      website: text('website'),
      company_type: text('company_type'),
      revenue_band: text('revenue_band'),
      team_size: text('team_size'),
      bottlenecks: text('bottlenecks'),
      heard_from: text('heard_from'),
      heard_from_other: text('heard_from_other'),
      consent: data.get('consent') === 'yes',
    }
  }

  const wraps = Array.from(form.querySelectorAll<HTMLElement>('[data-field]'))
  let attempted = false

  const paint = (errors: IntakeErrors, only?: string) => {
    for (const wrap of wraps) {
      const name = wrap.dataset.field as keyof IntakeErrors
      if (only && name !== only) continue
      const message = errors[name] ?? ''
      wrap.classList.toggle('is-invalid', Boolean(message))
      const slot = wrap.querySelector('.au-err')
      if (slot) slot.textContent = message
      wrap.querySelectorAll('input, select, textarea').forEach((control) => {
        if (message) control.setAttribute('aria-invalid', 'true')
        else control.removeAttribute('aria-invalid')
      })
    }
  }

  /* Before the first submit, a field is checked when the visitor leaves it.
     After, every change re-checks it, so errors clear as soon as they're fixed. */
  const recheck = (event: Event) => {
    const target = event.target as HTMLInputElement
    const wrap = target.closest<HTMLElement>('[data-field]')
    if (!wrap?.dataset.field) return
    if (!attempted && event.type !== 'focusout') return
    if (!attempted && !target.value) return
    paint(validateIntake(read()), wrap.dataset.field)
  }
  form.addEventListener('focusout', recheck)
  form.addEventListener('input', recheck)
  form.addEventListener('change', recheck)

  const submit = form.querySelector<HTMLButtonElement>('.au-submit')!
  const submitLabel = submit.querySelector<HTMLElement>('[data-submit-label]')!

  const showDone = (input: IntakeInput) => {
    book.href = buildCalendlyUrl(CALENDLY_URL, utms, { name: input.first_name.trim(), email: input.email.trim() })
    form.hidden = true
    done.hidden = false
    document.getElementById('au-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    done.focus({ preventScroll: true })
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault()
    attempted = true
    status.textContent = ''
    status.classList.remove('is-error')

    const input = read()
    const errors = validateIntake(input)
    paint(errors)
    const firstBad = wraps.find((wrap) => errors[wrap.dataset.field as keyof IntakeErrors])
    if (firstBad) {
      firstBad.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea')?.focus()
      firstBad.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    /* Honeypot filled: a bot. Look successful, send nothing. */
    if (field('company_site')?.value) {
      showDone(input)
      return
    }

    const record = buildRecord(input, utms, landingTs)

    if (!configured) {
      console.info('[audit] Test mode submission (not stored):', record)
      showDone(input)
      return
    }

    submit.setAttribute('aria-busy', 'true')
    submit.disabled = true
    submitLabel.textContent = 'Sending…'
    try {
      /* Google Forms doesn't send CORS headers, so the response is opaque.
         A resolved fetch means the request reached Google. */
      await fetch(GOOGLE_FORM.action, {
        method: 'POST',
        mode: 'no-cors',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: buildGoogleFormBody(GOOGLE_FORM, record),
      })
      showDone(input)
    } catch {
      status.classList.add('is-error')
      status.innerHTML =
        'That didn’t go through. Check your connection and try again, or email <a href="mailto:info@vibeworksstudio.ai">info@vibeworksstudio.ai</a>.'
    } finally {
      submit.removeAttribute('aria-busy')
      submit.disabled = false
      submitLabel.textContent = 'Send my audit request'
    }
  })
}

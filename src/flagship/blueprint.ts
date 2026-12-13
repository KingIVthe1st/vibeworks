import { get, buttons, icon, press, pop } from './ui'
import { estimate } from './model'

const plans = [
  {
    name: 'Custom AI CRM',
    input: 'Forms + inbox',
    task: 'Match records',
    outputs: ['My pipeline', 'Team pipeline', 'Sales queues', 'Office pipelines'],
    gate: 'Approve outreach',
    weeks: 3,
  },
  {
    name: 'Your AI Chief of Staff',
    input: 'Email + calendar',
    task: 'Rank priorities',
    outputs: ['My daily brief', 'Shared brief', 'Team briefs', 'Office briefs'],
    gate: 'Review replies',
    weeks: 2,
  },
  {
    name: 'Autonomous Ops & Intake',
    input: 'Calls + forms',
    task: 'Qualify request',
    outputs: ['Route to me', 'Route to owner', 'Route by team', 'Route by office'],
    gate: 'Confirm bookings',
    weeks: 3,
  },
  {
    name: 'AI Clone & Content Factory',
    input: 'Topics + voice',
    task: 'Script + clone',
    outputs: ['Founder channel', 'Brand channels', 'Team channels', 'Media studio'],
    gate: 'Approve posts',
    weeks: 3,
  },
]
const industry = get<HTMLSelectElement>('#industry')
// Each industry has a first pilot for CRM, chief of staff, intake and content.
const examples = [
  [
    'Flag proposals waiting for a reply.',
    'Prepare a morning brief of client deadlines.',
    'Route new consultation requests by specialty.',
    'Turn a webinar into a week of short clips.',
  ],
  [
    'Follow up on open estimates.',
    'Summarize schedule changes before dispatch.',
    'Route urgent service calls to the on-call team.',
    'Turn a finished project into a before-and-after story.',
  ],
  [
    'Track families from inquiry through enrollment.',
    'Prepare a daily briefing on staffing and tours.',
    'Match tour requests to available times.',
    'Draft a weekly update for families.',
  ],
  [
    'Track payment promises by account.',
    'Prioritize disputes for manager review.',
    'Route incoming disputes to a specialist.',
    'Draft a plain-language payment guide.',
  ],
  [
    'Follow up with open house visitors.',
    'Summarize offer deadlines before the first showing.',
    'Match a showing request to an available agent.',
    'Turn a listing walkthrough into short videos.',
  ],
]
const needs = buttons('#needs button')
const sizes = buttons('#sizes button')
const hours = get<HTMLInputElement>('#hours')
const copy = get('#copy')
const selected = new Set([0])
let size = 1
let brief = ''
let copied: number | undefined
function resetCopy() {
  clearTimeout(copied)
  copy.innerHTML = icon('copy') + 'Copy plan'
  document.querySelector('#manual-copy')?.remove()
}
function plan(animate = true) {
  const modules = Array.from(selected, (i) => plans[i])
  const [pilot, ...later] = modules
  needs.forEach((b, i) => {
    b.setAttribute('aria-pressed', String(selected.has(i)))
    b.setAttribute('aria-disabled', String(selected.has(i) && selected.size === 1))
  })
  press('#sizes button', size)
  const team = size ? sizes[size].textContent + ' people' : 'a solo founder'
  const weeks = Math.max(3, pilot.weeks + [0, 1, 2, 4][size])
  const flow = [pilot.input, pilot.task, pilot.outputs[size], pilot.gate]
  const next = later.length ? 'Then add ' + later.map((p) => p.name).join(' → ') + '.' : ''
  const example = examples[industry.selectedIndex][plans.indexOf(pilot)]
  const timeline = `${weeks}–${weeks + 1} weeks`
  const scope = ['One owner', 'Shared queue', 'Team queues', 'Office queues'][size]
  if (animate) {
    get('#arch').innerHTML = `<h3>${pilot.name}</h3>
   <div class="diagram">${flow.map((s, i) => `<div>${icon(['inbox', 'cpu', 'layers', 'shield'][i])}<span>${s}</span></div>`).join('')}</div>
   <p id="pilot-example"><b>${industry.value}</b> · ${example}</p><div class="scope row"><span>${icon('users')}${scope}</span><span>Pilot in ${timeline}</span></div>
   <div class="timeline"><span>Map<small>1 wk</small></span><span style="flex:${weeks - 2}">Build<small>${weeks - 2}–${weeks - 1} wks</small></span><span>Pilot<small>1 wk</small></span></div>
   ${next ? `<p class="guidance">${next}</p>` : ''}`
    pop(get('#arch'))
  }
  const { weekly, fourWeeks, percent } = estimate(hours.valueAsNumber, modules.length)
  get('#hours-value').textContent = hours.value + ' h'
  get('#saved').textContent = `${weekly} h back / week`
  get('#monthly').textContent = `${fourWeeks} h in 4 weeks`
  get('.meter i').style.width = percent + '%'
  get('#assumption').textContent =
    `Illustration assuming ${percent}% of admin time is automated across your selected systems. Actual savings vary.`
  brief = `${pilot.name} for ${team} in ${industry.value.toLowerCase()}. ${example} ${flow.join(' → ')}. ${scope}. Estimated time to pilot is ${timeline}. ${next} Based on ${hours.value} admin hours per week, automating ${percent}% would save ${weekly} hours per week.`
  get<HTMLAnchorElement>('#take').href = 'https://calendly.com/ndburton/30min?a1=' + encodeURIComponent(brief)
  resetCopy()
}
needs.forEach(
  (b, i) =>
    (b.onclick = () => {
      if (selected.has(i)) {
        if (selected.size === 1) return
        selected.delete(i)
      } else selected.add(i)
      plan()
    }),
)
document.querySelectorAll<HTMLElement>('[data-service]').forEach(
  (a) =>
    (a.onclick = () => {
      selected.clear()
      selected.add(Number(a.dataset.service))
      plan()
    }),
)
sizes.forEach(
  (b, i) =>
    (b.onclick = () => {
      size = i
      plan()
    }),
)
industry.onchange = () => plan()
hours.oninput = () => plan(false)
copy.onclick = async () => {
  resetCopy()
  try {
    await navigator.clipboard.writeText(brief)
    copy.innerHTML = icon('check') + 'Copied'
    copied = window.setTimeout(resetCopy, 2400)
  } catch {
    const field = document.createElement('textarea')
    field.id = 'manual-copy'
    field.value = brief
    field.readOnly = true
    field.setAttribute('aria-label', 'Copy your blueprint manually')
    get('#arch').before(field)
    field.select()
  }
}
plan()

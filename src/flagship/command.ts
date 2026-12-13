import { get, buttons, press, icon, reduced, reveal } from './ui'

type Agent = 'CRM' | 'Intake' | 'Content'
type Decision = 'Approved' | 'Held'
export interface Approval {
  agent: Agent
  title: string
  detail: string
  decide?: (decision: Decision) => void
}

const queue: Approval[] = []
const feed = get('#feed')
const activity: { agent: Agent; text: string; time: string }[] = []
const filters = buttons('#agent-filters button')
let filter = 0
let decisions = 0
let paused = reduced.matches
let onScreen = false

function renderFeed() {
  press('#agent-filters button', filter)
  feed.innerHTML =
    activity
      .filter((e) => !filter || e.agent === filters[filter].textContent)
      .slice(0, 5)
      .map((e) => `<li><time>${e.time}</time><b>${e.agent}</b><span>${e.text}</span></li>`)
      .join('') || '<li>No recent activity.</li>'
}
export function log(agent: Agent, text: string) {
  const time = new Date().toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  })
  activity.unshift({ agent, text, time })
  activity.length = Math.min(60, activity.length)
  renderFeed()
}
filters.forEach(
  (b, i) =>
    (b.onclick = () => {
      filter = i
      feed.scrollTop = 0
      renderFeed()
    }),
)

function renderQueue() {
  get('#pending').textContent = `${queue.length} pending`
  get('#counts').textContent = `${decisions} reviewed`
  get('#queue').innerHTML =
    queue
      .map(
        (r) => `<article>
  <div class="micro">${r.agent}</div><strong>${r.title}</strong><p>${r.detail}</p>
  <div class="controls"><button class="black">${icon('check')}Approve</button><button>${icon('hold')}Hold</button></div>
  </article>`,
      )
      .join('') ||
    `<p class="clear">${icon('check')} All caught up. Simulate a call to try another approval.</p>`
  buttons('#queue button').forEach(
    (b, i) =>
      (b.onclick = () => {
        resolveRequest(queue[Math.floor(i / 2)], i % 2 === 0 ? 'Approved' : 'Held')
        ;(buttons('#queue button')[0] ?? get('#simulate')).focus({ preventScroll: true })
      }),
  )
}

export function resolveRequest(r: Approval, result: Decision) {
  const index = queue.indexOf(r)
  if (index === -1) return
  queue.splice(index, 1)
  decisions++
  filter = 0
  feed.scrollTop = 0
  log(r.agent, `${result} · ${r.title}`)
  r.decide?.(result)
  renderQueue()
}
export function requestApproval(r: Approval) {
  queue.unshift(r)
  filter = 0
  feed.scrollTop = 0
  log(r.agent, 'Awaiting review · ' + r.title)
  renderQueue()
  get('#queue').scrollTop = 0
}

const updates: [Agent, string][] = [
  ['Intake', 'Captured a callback number for Oak Dental.'],
  ['CRM', 'Matched Oak Dental to its Atlanta office.'],
  ['Content', 'Cut three clips from the founder interview.'],
  ['Intake', 'Checked the calendar for morning openings.'],
  ['CRM', 'Added a call summary to the Harbor account.'],
  ['Content', 'Prepared captions for review.'],
]
let eventIndex = 0
function advance() {
  log(...updates[eventIndex++ % updates.length])
}
advance()
advance()
advance()
requestApproval({
  agent: 'Content',
  title: 'Publish the founder interview?',
  detail: 'The final cut and captions are ready for your review.',
})

const pause = get('#pause')
const simulate = get<HTMLButtonElement>('#simulate')
function showShift() {
  get('#shift').textContent = paused ? 'Activity paused' : 'Agents online'
  get('.toolbar').classList.toggle('paused', paused)
  pause.innerHTML = paused ? icon('play') + 'Resume feed' : icon('hold') + 'Pause feed'
}
pause.onclick = () => {
  paused = !paused
  showShift()
}
showShift()
new IntersectionObserver(([entry]) => {
  onScreen = entry.isIntersecting
}).observe(feed)
setInterval(() => {
  if (onScreen && !paused && !document.hidden && feed.scrollTop === 0) advance()
}, 4800)

const callers = ['Buckhead Dental', 'Piedmont Freight', 'Summit HVAC']
let calls = 0
simulate.onclick = () => {
  const name = callers[calls++ % callers.length]
  filter = 0
  simulate.disabled = true
  log('Intake', `Answered a new call from ${name}.`)
  setTimeout(
    () => {
      log('CRM', `Created a follow-up for ${name}.`)
      requestApproval({
        agent: 'Intake',
        title: `Confirm a call with ${name}?`,
        detail: `Request #${calls} · The caller asked for a 30-minute consultation tomorrow morning.`,
      })
      simulate.disabled = false
      reveal(get('#approvals'))
    },
    reduced.matches ? 0 : 650,
  )
}

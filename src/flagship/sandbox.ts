import { buttons, get, icon, press, reduced, reveal } from './ui'
import { evaluate, type Task } from './model'

const scenarios: Task[][] = [
  [
    { title: 'Read the campaign brief', kind: 'routine' },
    { title: 'Prepare the ad copy', kind: 'routine' },
    { title: 'Buy a $400 ad placement', kind: 'purchase', amount: 400 },
    { title: 'Publish the campaign', kind: 'publish' },
    { title: 'Email the client', kind: 'email' },
  ],
  [
    { title: 'Review the project notes', kind: 'routine' },
    { title: 'Prepare the report', kind: 'routine' },
    { title: 'Buy a $49 license', kind: 'purchase', amount: 49 },
    { title: 'Send the client update', kind: 'email' },
    { title: 'Log the handoff', kind: 'routine' },
  ],
  [
    { title: 'Check the account list', kind: 'routine' },
    { title: 'Prepare a weekly summary', kind: 'routine' },
    { title: 'Export to a personal drive', kind: 'export' },
    { title: 'Email the download link', kind: 'email' },
  ],
]
const switches = buttons('#switches button')
const slider = get<HTMLInputElement>('#limit')
const test = get<HTMLButtonElement>('#test')
const note = get('#stopped')
const ruling = get('#ruling')
const log = get('#log')
let scenario = 0
let index = 0
let timer: number | undefined
let run = 0
function verdict(task: Task) {
  const [spending, email, publish] = switches.map((b) => b.getAttribute('aria-checked') === 'true')
  return evaluate(task, { limit: slider.valueAsNumber, spending, email, publish })
}
function reset() {
  clearTimeout(timer)
  index = 0
  ruling.hidden = true
  test.disabled = false
  press('#cases button', scenario)
  get('#cap').textContent = '$' + slider.value
  slider.disabled = switches[0].getAttribute('aria-checked') !== 'true'
  log.innerHTML = scenarios[scenario]
    .map(
      (job, i) =>
        `<li><i>0${i + 1}</i><span>${job.title}</span><small>${{ auto: 'Auto', review: 'Review', blocked: 'Blocked' }[verdict(job).status]}</small></li>`,
    )
    .join('')
  note.innerHTML = icon('play') + 'Ready for a test run'
  note.className = ''
}
function record(action: string) {
  const ledger = get('#history ol')
  const line = document.createElement('li')
  line.textContent = `Run ${run} · ${scenarios[scenario][index].title} · ${action}`
  ledger.prepend(line)
  get('#history summary').textContent = `Decision log (${ledger.childElementCount})`
}
function mark(status: string, passed: boolean) {
  const row = log.children[index]
  row.className = passed ? 'passed' : 'blocked'
  row.querySelector('small')!.textContent = status
  row.querySelector('i')!.innerHTML = icon(passed ? 'check' : 'lock')
}
function stop(reason: string) {
  for (const row of Array.from(log.children).slice(index + 1))
    row.querySelector('small')!.textContent = 'Skipped'
  note.className = 'blocked'
  note.textContent = reason
  test.disabled = false
}
function advance() {
  if (index === scenarios[scenario].length) {
    note.className = 'passed'
    note.innerHTML = icon('check') + 'All demo actions completed.'
    test.disabled = false
    return
  }
  note.className = ''
  note.textContent = 'Checking your rules…'
  timer = window.setTimeout(
    () => {
      const { status, reason } = verdict(scenarios[scenario][index])
      if (status === 'blocked') {
        mark('Blocked', false)
        record('Blocked')
        stop(reason)
      } else if (status === 'review') {
        mark('Paused', false)
        note.className = 'blocked'
        note.textContent = reason
        ruling.hidden = false
        reveal(ruling)
      } else {
        mark('Done', true)
        record('Automatic')
        index++
        advance()
      }
    },
    reduced.matches ? 0 : 450,
  )
}
get('#allow').onclick = () => {
  ruling.hidden = true
  mark('Approved', true)
  record('Approved once')
  index++
  advance()
}
get('#reject').onclick = () => {
  ruling.hidden = true
  mark('Declined', false)
  record('Declined')
  stop('Declined. The remaining actions were skipped.')
}
switches.forEach(
  (b) =>
    (b.onclick = () => {
      b.setAttribute('aria-checked', String(b.getAttribute('aria-checked') !== 'true'))
      reset()
    }),
)
slider.oninput = reset
buttons('#cases button').forEach(
  (b, i) =>
    (b.onclick = () => {
      scenario = i
      reset()
    }),
)
test.onclick = () => {
  reset()
  run++
  test.disabled = true
  reveal(get('.terminal'))
  advance()
}
reset()

import { buttons, get, icon, press, pop } from './ui'
import { views, type Entry } from './records'
import { requestApproval, log } from './command'

const dialog = get<HTMLDialogElement>('#detail')
const search = get<HTMLInputElement>('#search')
const board = views[3]
const original = board.records.map((row) => ({ ...row }))
let current = 0
let filter = -1
let callTimer: number | undefined
const history = new Map<Entry, string[]>()
const outreach = new Map<Entry, string>()
function recordEvent(row: Entry, text: string) {
  history.set(row, [text, ...(history.get(row) ?? [])])
}

function moveRecord(index: number) {
  const row = board.records[index]
  if (row.stage === 2) Object.assign(row, original[index])
  else {
    row.stage++
    row.info = row.stage === 1 ? 'In transit' : 'Paid today'
    row.note =
      row.stage === 1
        ? 'Submitted for processing. Settlement is pending.'
        : 'Payment settled. The recovered total now includes this account.'
  }
  recordEvent(row, 'Moved to ' + board.labels[row.stage])
  board.labels.forEach((_, j) => {
    const dollars = board.records
      .filter((r) => r.stage === j)
      .reduce((sum, r) => sum + Number(r.value.replace(/[$,]/g, '')), 0)
    board.metrics[2 * j + 1] = '$' + dollars.toLocaleString('en-US')
  })
  dialog.close()
  view(3)
  const item = buttons('.record')[index]
  item.classList.add('changed')
  item.focus({ preventScroll: true })
}

function showDetail(html: string, wide = false) {
  dialog.classList.toggle('wide', wide)
  get('#inside').innerHTML = html
  if (!dialog.open) dialog.showModal()
  dialog.scrollTop = 0
}
dialog.onclose = () => clearInterval(callTimer)
get('.x').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target !== dialog) return
  const r = dialog.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) dialog.close()
}
get('#product').onclick = () =>
  showDetail(
    '<div class="micro">Atomicity · Original product UI</div><img alt="Original Atomicity dashboard" src="/images/atomicity-dashboard.webp">',
    true,
  )

function simulateCall(row: Entry) {
  const button = get('#dial')
  const started = performance.now()
  const elapsed = () => Math.floor((performance.now() - started) / 1000)
  function tick() {
    const seconds = elapsed()
    button.textContent =
      'End demo call · ' + Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0')
  }
  tick()
  callTimer = window.setInterval(tick, 1000)
  button.onclick = () => {
    clearInterval(callTimer)
    recordEvent(row, 'Demo call ended · ' + elapsed() + 's')
    log('CRM', 'Logged a call with ' + row.name + '.')
    button.textContent = 'Call ended · Close'
    button.onclick = () => dialog.close()
    renderHistory(row)
  }
}

function renderHistory(row: Entry) {
  get('#timeline').innerHTML = (history.get(row) ?? []).map((t) => `<li>${t}</li>`).join('')
}
function draftMessage(row: Entry, index: number) {
  const blocked = row.stage === 1
  const purpose = [
    'confirm the next installment dates for Northline Dental',
    'review the two disputed accounts before resuming outreach',
    'verify Monday’s statement batch for Harbor Utilities',
    'obtain the missing signed agreement for Elm Financial',
  ][index]
  const messages = [
    `Hi team, could you please ${purpose}? Thanks for taking a look.`,
    `Please ${purpose}. Confirm when complete.`,
  ]
  const title = (blocked ? 'Manager review' : 'Portfolio follow-up') + ' · ' + row.name
  const draft = get('#draft')
  if (outreach.has(row)) {
    draft.innerHTML = `<strong>${outreach.get(row)}</strong> <a href="#approvals">View Command Center ↗</a>`
    get('#draft a').onclick = () => dialog.close()
    return
  }
  draft.innerHTML = `<div class="row"><b>${blocked ? 'Internal review only' : 'AI follow-up'}</b><div class="chips"><button>Warm</button><button>Direct</button></div></div>
    <p></p><button class="btn black" id="queue-draft">Queue for approval ${icon('right')}</button>`
  let tone = 0
  function changeTone(i: number) {
    tone = i
    press('#draft .chips button', i)
    get('#draft p').textContent = messages[tone]
    pop(get('#draft p'))
  }
  buttons('#draft .chips button').forEach((button, i) => (button.onclick = () => changeTone(i)))
  changeTone(0)
  get('#queue-draft').onclick = () => {
    outreach.set(row, 'Awaiting review')
    recordEvent(row, 'Draft queued · ' + messages[tone])
    requestApproval({
      agent: 'CRM',
      title,
      detail: messages[tone],
      decide(result) {
        outreach.set(row, result)
        recordEvent(row, result + ' in Command Center')
        list(filter)
      },
    })
    renderHistory(row)
    draftMessage(row, index)
    list(filter)
    get('#draft a').focus()
  }
}

function openRecord(index: number) {
  const v = views[current],
    r = v.records[index]
  const canMove = current === 3 && original[index].stage !== 2
  const dial = current === 1 && r.stage === 0
  const action = canMove
    ? `<button class="btn black" id="move">${['Start processing', 'Mark recovered', 'Reset entry'][r.stage]} ${icon('right')}</button>`
    : dial
      ? `<button class="btn black" id="dial">${icon('phone')}Simulate call</button>`
      : `<button class="txt" id="next">Next record ${icon('right')}</button>`
  showDetail(`<div class="micro">${v.title} · Demo</div><h3>${r.name}</h3><div class="row"><strong>${r.info}</strong><strong>${r.value}</strong></div><p>${r.note}</p><div class="row"><span class="tag status${r.stage}">${v.labels[r.stage]}</span>${action}</div>
  ${current === 0 ? '<div id="draft"></div>' : ''}<ol id="timeline"></ol>`)
  if (current === 0) draftMessage(r, index)
  renderHistory(r)
  if (canMove) get('#move').onclick = () => moveRecord(index)
  else if (dial) get('#dial').onclick = () => simulateCall(r)
  else {
    const visible = buttons('.record').map((el) => Number(el.dataset.index))
    if (visible.length === 1) get('#next').textContent = 'Back to list'
    get('#next').onclick = () =>
      visible.length === 1
        ? dialog.close()
        : openRecord(visible[(visible.indexOf(index) + 1) % visible.length])
  }
}
function list(n: number) {
  filter = n
  press('#filters button', n + 1)
  const v = views[current]
  const query = search.value.trim().toLowerCase()
  get('#rows').innerHTML =
    v.records
      .map((r, i) => {
        const state = outreach.get(r) ?? v.labels[r.stage]
        if (
          (n !== -1 && r.stage !== n) ||
          ![r.name, r.info, r.value, state, v.labels[r.stage]].join(' ').toLowerCase().includes(query)
        )
          return ''
        return `<button class="record" data-index="${i}"><b>${r.name}</b><span>${r.info}</span><strong>${r.value}</strong><span class="tag status${r.stage}">${state}</span>${icon('arrow')}<span class="hint">${r.note}</span></button>`
      })
      .join('') || '<p class="empty">No matching records. Try another search or filter.</p>'
  buttons('.record').forEach((b) => (b.onclick = () => openRecord(Number(b.dataset.index))))
  press('.lane', n)
}
search.oninput = () => list(filter)
function view(i: number) {
  search.value = ''
  current = i
  press('#views button', i)
  const v = views[i]
  get('#viewTitle').textContent = v.name
  get('#metrics').innerHTML = Array.from(
    { length: 3 },
    (_, j) => `<div><span>${v.metrics[2 * j]}</span><b>${v.metrics[2 * j + 1]}</b></div>`,
  ).join('')
  get('#listTitle').textContent = v.title
  get('#filters').innerHTML = ['All', ...v.labels].map((t) => '<button>' + t + '</button>').join('')
  buttons('#filters button').forEach((b, j) => (b.onclick = () => list(j - 1)))
  const mid = get('#workspace')
  if (i === 0) {
    const values = [16, 35, 24, 48, 63, 57, 76, 65, 82],
      months = 'Jan Feb Mar Apr May Jun Jul Aug Sep'.split(' '),
      d = values.map((x, j) => (j ? 'L' : 'M') + j * 100 + ' ' + (94 - x)).join(' ')
    mid.innerHTML = `<div class="trend row"><b>Recovery trend</b><span id="reading"></span></div><div class="plot"><svg viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#34d399" stop-opacity=".34"/><stop offset="1" stop-color="#34d399" stop-opacity=".01"/></linearGradient></defs><path fill="url(#fade)" d="${d}V100H0Z"/><path d="${d}" fill="none" stroke="#34d399" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>${months.map((m, j) => `<button aria-label="${m} recovery" style="left:${j * 12.5}%;--y:${94 - values[j]}%"><span>${m}</span></button>`).join('')}</div>`
    function read(j: number) {
      get('#reading').textContent = months[j] + ' · $' + values[j] + ',000'
      press('.plot button', j)
    }
    buttons('.plot button').forEach((b, j) => (b.onclick = b.onpointerenter = b.onfocus = () => read(j)))
    read(8)
  } else if (i === 3) {
    mid.innerHTML =
      '<div class="lanes">' +
      v.labels
        .map(
          (t, j) =>
            `<button class="lane" aria-pressed="false"><span>${t}</span>${
              v.records
                .filter((r) => r.stage === j)
                .map((r) => '<b>' + r.name.split(' ')[0] + ' ' + r.value + '</b>')
                .join('') || '<small>Empty</small>'
            }</button>`,
        )
        .join('') +
      '</div>'
    buttons('.lane').forEach((b, j) => (b.onclick = () => list(filter === j ? -1 : j)))
  } else
    mid.innerHTML =
      i === 1
        ? '<div class="notice">' +
          icon('phone') +
          '<span><b>Next call · Alex Rivera</b>9:30 AM · Morning callback</span><button id="openCall">Open dialer <svg class="ic" aria-hidden="true"><use href="#i-right"/></svg></button></div>'
        : '<div class="notice">' +
          icon('shield') +
          '<span><b>Two exceptions need review</b>Inspect flagged entries before posting.</span><button id="flagged">Review <svg class="ic" aria-hidden="true"><use href="#i-right"/></svg></button></div>'
  if (i === 1) get('#openCall').onclick = () => openRecord(0)
  if (i === 2) get('#flagged').onclick = () => list(1)
  list(-1)
  pop(get('#desk'))
}
buttons('#views button').forEach((b, i) => (b.onclick = () => view(i)))
view(0)

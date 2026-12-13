import { get, buttons, pop, press, reveal, reduced } from './ui'
import { requestApproval, resolveRequest, type Approval } from './command'
const pending: Partial<Record<number, Approval>> = {}
const reasons = [
  'Three open quotes have gone unanswered for seven days.',
  'Five leads completed discovery. Review the pipeline change.',
  'A new client requested the first available appointment.',
]
const tasks = [
  [
    'Finding unanswered quotes…',
    'Checking the last conversation…',
    'Reviewing the follow-up drafts…',
    'Send 3 overdue follow-up emails?',
    '3 follow-ups sent in the demo.',
    '3 drafts held for your review.',
  ],
  [
    'Reading new deal notes…',
    'Matching leads to account owners…',
    'Checking for duplicate records…',
    'Move 5 leads to the proposal stage?',
    '5 demo opportunities moved.',
    'All 5 leads remain in discovery.',
  ],
  [
    'Picking up an after-hours inquiry…',
    'Checking the team calendar…',
    'Verifying the requested time…',
    'Confirm a 9 AM client consultation?',
    '9 AM demo booking confirmed.',
    'Booking held. No invite sent.',
  ],
]
const graph = get<HTMLCanvasElement>('#signal'),
  g = graph.getContext('2d')!,
  nodes = Array.from(document.querySelectorAll('.node')),
  card = get('.approval')
let scenario = 0,
  phase = -1,
  started = 0,
  visible = true,
  anim = 0
function step(n: number) {
  phase = n
  nodes.forEach((el, i) => (el.className = 'node n' + (i + 1) + (i < n ? ' done' : i === n ? ' active' : '')))
  get('#message').textContent = tasks[scenario][n]
  get('#phase').textContent =
    n < 3 ? ['Intake', 'Research', 'QA'][n] : ['Awaiting tap', 'Approved', 'On hold'][n - 3]
  get('#phase').style.cssText = n === 4 ? 'color:#066449;background:#34d3992b' : ''
  get<HTMLButtonElement>('#approve').disabled = get<HTMLButtonElement>('#hold').disabled = n !== 3
  get('#decide').style.display = n > 3 ? 'none' : ''
  get('#replay').hidden = n <= 3
  if (n === 3 && !pending[scenario]) {
    const id = scenario
    const request: Approval = {
      agent: id === 2 ? 'Intake' : 'CRM',
      title: tasks[id][3],
      detail: reasons[id],
      decide(result) {
        delete pending[id]
        if (scenario === id) step(result === 'Approved' ? 4 : 5)
      },
    }
    pending[id] = request
    requestApproval(request)
  }
  if (n >= 3) pop(card)
}
function run(i: number) {
  scenario = i
  press('.scenarios button', i)
  started = performance.now()
  step(0)
  startFrame()
}
buttons('.scenarios button').forEach(
  (b, i) =>
    (b.onclick = () => {
      run(i)
      reveal(card)
    }),
)
get<HTMLButtonElement>('#approve').onclick = () => decide('Approved')
get<HTMLButtonElement>('#hold').onclick = () => decide('Held')
function decide(result: 'Approved' | 'Held') {
  const request = pending[scenario]
  if (request) resolveRequest(request, result)
}
get('#replay').onclick = () => run(scenario)
function fit() {
  let k = Math.min(devicePixelRatio, 2)
  graph.width = Math.round(graph.clientWidth * k)
  graph.height = Math.round(graph.clientHeight * k)
  startFrame()
}
const wires: [number, number][][] = [
  [
    [-65, 23],
    [17, 23],
    [88, 94],
    [88, 164],
    [145, 221],
    [260, 221],
  ],
  [
    [390, 116],
    [475, 116],
    [545, 186],
    [599, 186],
    [599, 251],
    [546, 304],
    [465, 304],
  ],
  [
    [225, 286],
    [122, 286],
    [82, 326],
    [82, 389],
    [173, 480],
    [300, 480],
    [320, 500],
  ],
  [
    [505, 349],
    [554, 349],
    [620, 415],
    [757, 415],
  ],
  [
    [280, 56],
    [280, -5],
    [231, -54],
  ],
  [
    [414, 465],
    [488, 465],
    [543, 520],
    [740, 520],
  ],
  [
    [120, 224],
    [50, 224],
    [-60, 114],
  ],
  [
    [473, 102],
    [521, 54],
    [705, 54],
  ],
  [
    [31, 451],
    [67, 451],
    [150, 534],
    [250, 534],
  ],
]
function draw(now: number) {
  anim = 0
  let t = (now - started) / (reduced.matches ? 150 : 640)
  if (phase < 3 && t >= phase + 1) step(Math.min(3, Math.floor(t)))
  g.setTransform(
    graph.width / 884,
    0,
    0,
    graph.height / 684.4,
    (graph.width * 0.15) / 1.3,
    (graph.height * 0.08) / 1.16,
  )
  g.clearRect(-105, -50, 890, 695)
  for (let [x, y] of [
    [61, 20],
    [641, 60],
    [50, 490],
    [538, 565],
    [691, 347],
    [174, 369],
  ]) {
    g.fillStyle = '#6c685a66'
    g.fillRect(x - 5, y, 11, 1)
    g.fillRect(x, y - 5, 1, 11)
  }
  wires.forEach((pts, j) => {
    const path = new Path2D()
    let dist = 0
    path.moveTo(...pts[0])
    pts.slice(1).forEach(([x, y], i) => {
      let a = pts[i]
      dist += Math.hypot(x - a[0], y - a[1])
      path.lineTo(x, y)
    })
    let on = j === phase && j < 3,
      done = j < 3 && phase > j
    g.lineWidth = j < 3 ? 1.45 : 1
    g.strokeStyle = on ? '#fa4c1a' : done ? '#fa4c1a99' : '#857e6a49'
    g.stroke(path)
    const [x, y] = pts[pts.length - 1]
    g.fillStyle = '#fa4c1a'
    g.beginPath()
    g.arc(x, y, 2.4, 0, 7)
    g.fill()
    if (reduced.matches) return
    let v = (on ? t % 1 : (now / (j < 3 ? 3400 : 6100) + 0.176 * j) % 1) * dist
    g.save()
    g.lineWidth = on ? 3 : 2
    g.strokeStyle = j < 3 ? '#fa4c1a' : '#cfb39c'
    g.setLineDash([on ? 34 : 10, dist + 40])
    g.lineDashOffset = -v + (on ? 34 : 10)
    g.stroke(path)
    g.restore()
    for (let i = 1; i < pts.length; i++) {
      let [a, b] = pts[i - 1],
        dx = pts[i][0] - a,
        dy = pts[i][1] - b,
        d = Math.hypot(dx, dy)
      if (v <= d) {
        g.beginPath()
        g.arc(a + (dx * v) / d, b + (dy * v) / d, on ? 5 : j < 3 ? 3.5 : 2, 0, 7)
        g.fill()
        break
      }
      v -= d
    }
  })
  if (!reduced.matches || phase < 3) startFrame()
}
function startFrame() {
  if ((visible || phase < 3) && !anim) anim = requestAnimationFrame(draw)
}
new ResizeObserver(fit).observe(graph)
new IntersectionObserver(([e]) => {
  visible = e.isIntersecting
  if (visible) startFrame()
}).observe(graph)
run(0)

import { get, icon, reduced } from './flagship/ui'
import './flagship/hero'
import './flagship/atomicity'
import './flagship/blueprint'
import './flagship/sandbox'

const menu = get('#menu')
const nav = get('#nav')
function setMenu(open: boolean) {
  nav.classList.toggle('open', open)
  menu.setAttribute('aria-expanded', String(open))
  menu.innerHTML = icon(open ? 'close' : 'menu')
}
menu.onclick = () => setMenu(!nav.classList.contains('open'))
document.addEventListener('click', (event) => {
  if (nav.classList.contains('open') && !event.composedPath().includes(menu)) setMenu(false)
})
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav.classList.contains('open')) {
    setMenu(false)
    menu.focus()
  }
})
const progress = get('#progress')
const engine = get('.engine')
function scrollMotion() {
  progress.style.transform = `scaleX(${scrollY / (document.documentElement.scrollHeight - innerHeight)})`
  if (scrollY < 1400 && !reduced.matches)
    engine.style.setProperty('--drift', Math.min(13, scrollY * 0.029) + 'px')
}
addEventListener('scroll', scrollMotion, { passive: true })
scrollMotion()

// Keep existing bookmarks and redirects from the static landing pages working.
const aliases: Record<string, string> = {
  studio: 'founders',
  platforms: 'atomicity',
  agents: 'rules',
  design: 'solutions',
  support: 'start',
}
function followAlias() {
  const target = aliases[location.hash.slice(1)]
  if (target) document.getElementById(target)?.scrollIntoView({ behavior: 'instant' })
}
addEventListener('hashchange', followAlias)
void document.fonts.ready.then(followAlias)

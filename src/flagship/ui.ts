export function get<T extends HTMLElement = HTMLElement>(selector: string) {
  const node = document.querySelector<T>(selector)
  if (!node) throw new Error(`Missing element ${selector}`)
  return node
}
export const buttons = (selector: string) =>
  Array.from(document.querySelectorAll<HTMLButtonElement>(selector))
export const icon = (name: string) => `<svg class="ic" aria-hidden="true"><use href="#i-${name}"/></svg>`
export const reduced = matchMedia('(prefers-reduced-motion: reduce)')
export function press(selector: string, index: number) {
  buttons(selector).forEach((el, i) => el.setAttribute('aria-pressed', String(i === index)))
}
export function pop(el: HTMLElement) {
  el.classList.remove('pop')
  void el.offsetWidth
  el.classList.add('pop')
}
export function reveal(el: HTMLElement) {
  if (innerWidth <= 760 && el.getBoundingClientRect().bottom > innerHeight - 18)
    el.scrollIntoView({ block: 'nearest' })
}

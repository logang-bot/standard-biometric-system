/// <reference types="node" />
import { readFileSync } from 'node:fs'
import { expect, it } from 'vitest'

const css = readFileSync('src/index.css', 'utf8')
const colors = new Map([...css.matchAll(/--([\w-]+): (#[0-9a-f]{6});/g)].map(([, name, value]) => [name!, value!]))

/** WCAG relative luminance. */
function luminance(name: string): number {
  const hex = colors.get(name)
  if (!hex) throw new Error(`${name} is not a colour of the theme`)
  const [red, green, blue] = [1, 3, 5].map((start) => {
    const share = parseInt(hex.slice(start, start + 2), 16) / 255
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red! + 0.7152 * green! + 0.0722 * blue!
}

/** WCAG contrast ratio. */
function contrast(one: string, other: string): number {
  const [darker, lighter] = [luminance(one), luminance(other)].sort((a, b) => a - b)
  return (lighter! + 0.05) / (darker! + 0.05)
}

const TEXTS = ['foreground', 'muted-foreground', 'success-text', 'warning-text', 'destructive-text']
const SHAPES = ['success', 'warning', 'destructive', 'input', 'ring']

/** Text that is only used on its own surface. */
const PAIRS = [
  ['menu-foreground', 'menu'],
  ['menu-foreground', 'menu-hover'],
  ['menu-open-foreground', 'menu-open'],
  ['table-head-foreground', 'table-head'],
  ['foreground', 'accent'],
  ['accent-foreground', 'accent'],
  ['warning-text', 'warning-soft'],
  ['primary-foreground', 'primary'],
  ['primary-foreground', 'primary-hover'],
  ['destructive-foreground', 'destructive'],
  ['destructive-foreground', 'destructive-text'],
  ['foreground', 'secondary'],
  ['primary', 'card'],
  ['muted-foreground', 'accent'],
  ['menu-open-foreground', 'menu'],
] as const

it.each(TEXTS)('the text %s can be read', (text) => {
  for (const surface of ['background', 'card', 'muted']) {
    expect(contrast(text, surface), surface).toBeGreaterThanOrEqual(4.5)
  }
})

it.each(PAIRS)('the text %s can be read on %s', (text, surface) => {
  expect(contrast(text, surface)).toBeGreaterThanOrEqual(4.5)
})

it('the mark and the focus of the menu can be seen', () => {
  for (const surface of ['menu', 'menu-open']) expect(contrast('menu-mark', surface)).toBeGreaterThanOrEqual(3)
})

it.each(SHAPES)('the shape %s can be seen', (shape) => {
  expect(contrast(shape, 'card')).toBeGreaterThanOrEqual(3)
})

it('nothing moves when the system asks for reduced motion', () => {
  const rule = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
  expect(rule).toMatch(/animation: none !important;\s*transition: none !important;/)
})

it('a dialog is solid, and the page behind it sharp, when the system asks for less transparency', () => {
  const motion = readFileSync('src/motion.css', 'utf8')
  const rule = motion.slice(motion.indexOf('@media (prefers-reduced-transparency: reduce)'), motion.indexOf('@keyframes'))
  expect(rule).toMatch(/\.dialog-glass \{\s*background: var\(--popover\);/)
  expect(rule).toMatch(/[^-]backdrop-filter: none;/)
  expect(rule).toMatch(/#root \{\s*filter: none;/)
})

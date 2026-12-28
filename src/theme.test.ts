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

it.each(TEXTS)('the text %s can be read', (text) => {
  for (const surface of ['background', 'card', 'muted']) {
    expect(contrast(text, surface), surface).toBeGreaterThanOrEqual(4.5)
  }
})

it.each(SHAPES)('the shape %s can be seen', (shape) => {
  expect(contrast(shape, 'card')).toBeGreaterThanOrEqual(3)
})

it('nothing moves when the system asks for reduced motion', () => {
  const rule = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'))
  expect(rule).toMatch(/animation: none !important;\s*transition: none !important;/)
})

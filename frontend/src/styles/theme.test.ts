import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { STAGE_LOOKS } from '@/features/deals/stages'

const css = readFileSync(join(import.meta.dirname, 'theme.css'), 'utf8')
const colors = Object.fromEntries(
  [...css.matchAll(/--color-([\w-]+): (#[0-9a-f]{6})/g)].map(([, name, hex]) => [name, hex]),
)

function brightness(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

function contrast(one: string, other: string): number {
  const [dark, light] = [brightness(colors[one]), brightness(colors[other])].sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

const DEEP = ['green-deep', 'marigold-deep', 'coral-deep', 'cerulean-deep', 'raspberry-deep']
const TINTS = ['green-tint', 'marigold-tint', 'coral-tint', 'cerulean-tint', 'raspberry-tint', 'grey-tint']

test.each([
  ...['panel', 'page', 'hover', 'green', 'marigold', 'coral', 'green-hover'].map((back) => ['ink', back]),
  ...['panel', 'page'].map((back) => ['muted', back]),
  ...DEEP.flatMap((text) => ['panel', 'page'].map((back) => [text, back])),
  ['panel', 'raspberry-deep'],
  ['panel', 'raspberry-hover'],
  ['panel', 'ink'],
])('small text in %s can be read on %s', (text, back) => {
  expect(contrast(text, back)).toBeGreaterThanOrEqual(4.5)
})

test.each(TINTS)('chips: ink on %s', (tint) => {
  expect(contrast('ink', tint)).toBeGreaterThan(tint === 'grey-tint' ? 7 : 9)
})

test.each(Object.entries(STAGE_LOOKS))('the %s column name can be read as large text', (_stage, { fill, on }) => {
  expect(contrast(on.replace('text-', ''), fill.replace('bg-', ''))).toBeGreaterThanOrEqual(3)
})

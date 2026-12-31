import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, test } from 'vitest'
import { STAGE_LOOKS } from '@/features/deals/stages'

const css = readFileSync(join(import.meta.dirname, 'theme.css'), 'utf8')

/** The colors set in the block that starts with this text */
function colorsIn(start: string): Record<string, string> {
  const block = css.split(`${start} {`)[1]?.split('\n}')[0] ?? ''
  return Object.fromEntries([...block.matchAll(/--color-([\w-]+): ([^;]+);/g)].map(([, name, value]) => [name, value]))
}

const light = colorsIn('@theme')
const darkChanges = colorsIn(":root[data-theme='dark']")

function brightness(hex: string): number {
  const [red, green, blue] = [1, 3, 5].map((at) => {
    const part = parseInt(hex.slice(at, at + 2), 16) / 255
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue
}

const COLORED_TEXT = ['green-text', 'marigold-text', 'coral-text', 'cerulean-text', 'raspberry-text']
const TINTS = ['green-tint', 'marigold-tint', 'coral-tint', 'cerulean-tint', 'raspberry-tint', 'grey-tint']

test('dark mode only changes colors that light mode has', () => {
  expect(Object.keys(darkChanges)).not.toHaveLength(0)
  expect(Object.keys(light)).toEqual(expect.arrayContaining(Object.keys(darkChanges)))
})

describe.each([
  ['light', light],
  ['dark', { ...light, ...darkChanges }],
])('%s mode', (mode, colors) => {
  function contrast(one: string, other: string): number {
    const [darker, lighter] = [brightness(colors[one]), brightness(colors[other])].sort((a, b) => a - b)
    return (lighter + 0.05) / (darker + 0.05)
  }

  test.each([
    ...['ink', 'muted'].flatMap((text) => ['panel', 'page', 'menu', 'hover'].map((back) => [text, back])),
    ...COLORED_TEXT.flatMap((text) => ['panel', 'page', 'menu'].map((back) => [text, back])),
    ...['green', 'marigold', 'coral', 'green-hover'].map((back) => ['on-bright', back]),
    ...['raspberry-deep', 'raspberry-hover'].map((back) => ['on-deep', back]),
    ['tooltip-text', 'tooltip'],
  ])('small text in %s can be read on %s', (text, back) => {
    expect(contrast(text, back)).toBeGreaterThanOrEqual(4.5)
  })

  test.each(TINTS)('chips: ink on %s', (tint) => {
    expect(contrast('ink', tint)).toBeGreaterThan(tint === 'grey-tint' ? 7 : 9)
  })

  test.each(Object.entries(STAGE_LOOKS))('the %s column name can be read as large text', (_stage, { fill, on }) => {
    expect(contrast(on.replace('text-', ''), fill.replace('bg-', ''))).toBeGreaterThanOrEqual(3)
  })

  test.each(['tooltip-success', 'tooltip-error'])('the %s icon can be seen in a message', (icon) => {
    expect(contrast(icon, 'tooltip')).toBeGreaterThanOrEqual(3)
  })

  // Without this, dark mode would pass with light mode's own values
  test('the page is as light or dark as its name says', () => {
    expect(brightness(colors.page) > brightness(colors.ink)).toBe(mode === 'light')
  })
})

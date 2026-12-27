import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { Meter } from './Meter'

const said = (value: number) => {
  const words = ['flat', 'in tune', 'sharp'] as const
  const html = renderToStaticMarkup(
    createElement(Meter, { value, range: 50, zone: 20, unit: '¢', label: 'Cents', words }),
  )
  return /aria-valuetext="(.*?)"/.exec(html)![1]
}

it('gives a value that rounds to 0 no sign', () => {
  expect([-0.4, 0, 0.4].map(said)).toEqual(Array(3).fill('0 ¢, in tune'))
  expect([-21.6, 12.2].map(said)).toEqual(['−22 ¢, flat', '+12 ¢, in tune'])
})

import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { Icon, ICON_NAMES } from './icons'

describe('Icon', () => {
  it.each(ICON_NAMES)('%s renders a decorative 24×24 svg with a drawing', (name) => {
    const html = renderToStaticMarkup(createElement(Icon, { name }))
    expect(html).toMatch(/^<svg [^>]*viewBox="0 0 24 24"/)
    expect(html).toContain('aria-hidden="true"')
    expect(html).toMatch(/<(path|rect|circle|ellipse) /)
  })

  it('a titled icon is an image with that name', () => {
    const html = renderToStaticMarkup(createElement(Icon, { name: 'mic', title: 'Mic on', size: 32 }))
    expect(html).toContain('role="img"')
    expect(html).toContain('<title>Mic on</title>')
    expect(html).toContain('width="32"')
    expect(html).not.toContain('aria-hidden')
  })
})

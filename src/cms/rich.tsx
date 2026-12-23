import { Fragment, type ReactNode } from 'react'
import { safeHref } from './format'

/**
 * Renders editor HTML as React nodes from an allowlist, so no markup from storage reaches the page as raw HTML.
 * The server must sanitise on write as well.
 */
function walk(node: Node, key: number): ReactNode {
  if (node.nodeType === Node.TEXT_NODE) return node.textContent
  if (!(node instanceof HTMLElement)) return null
  const kids = Array.from(node.childNodes).map(walk)
  switch (node.tagName) {
    case 'B':
    case 'STRONG':
      return <strong key={key}>{kids}</strong>
    case 'I':
    case 'EM':
      return <em key={key}>{kids}</em>
    case 'U':
      return <u key={key}>{kids}</u>
    case 'BR':
      return <br key={key} />
    case 'A': {
      const href = safeHref(node.getAttribute('href') ?? '')
      if (!href) return <Fragment key={key}>{kids}</Fragment>
      const out = /^https?:/i.test(href)
      return (
        <a key={key} href={href} {...(out ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          {kids}
        </a>
      )
    }
    case 'SCRIPT':
    case 'STYLE':
      return null
    case 'DIV':
    case 'P':
      return (
        <Fragment key={key}>
          {key > 0 ? <br /> : null}
          {kids}
        </Fragment>
      )
    default:
      return <Fragment key={key}>{kids}</Fragment>
  }
}

export function Rich({ html }: { html: string }) {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  return <>{Array.from(doc.body.childNodes).map(walk)}</>
}

/** Same allowlist, back to a string, for loading saved text into the editor. */
export function cleanHtml(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  const out = (n: Node): string => {
    if (n.nodeType === Node.TEXT_NODE) return esc(n.textContent ?? '')
    if (!(n instanceof HTMLElement) || /^(SCRIPT|STYLE)$/.test(n.tagName)) return ''
    const kids = Array.from(n.childNodes).map(out).join('')
    const tag = { B: 'strong', STRONG: 'strong', I: 'em', EM: 'em', U: 'u' }[n.tagName]
    if (tag) return `<${tag}>${kids}</${tag}>`
    if (n.tagName === 'BR') return '<br>'
    if (n.tagName === 'A') {
      const href = safeHref(n.getAttribute('href') ?? '')
      return href ? `<a href="${esc(href)}">${kids}</a>` : kids
    }
    return n.tagName === 'DIV' || n.tagName === 'P' ? `${n.previousSibling ? '<br>' : ''}${kids}` : kids
  }
  return Array.from(doc.body.childNodes).map(out).join('')
}

export const plainText = (html: string) => new DOMParser().parseFromString(html, 'text/html').body.textContent ?? ''

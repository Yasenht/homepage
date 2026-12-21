import type { ReactNode } from 'react'
import { ArrowUpLeft, ArrowUpRight } from 'lucide-react'

export function Arrow({ dir, size = 18 }: { dir: 'rtl' | 'ltr'; size?: number }) {
  const Icon = dir === 'rtl' ? ArrowUpLeft : ArrowUpRight
  return <Icon size={size} strokeWidth={1.75} aria-hidden="true" />
}

export function Eyebrow({
  n,
  children,
  as: Tag = 'p',
  id,
}: {
  n: number
  children: ReactNode
  as?: 'p' | 'h2'
  id?: string
}) {
  return (
    <Tag className="eyebrow" id={id}>
      <span className="eyebrow-num" aria-hidden="true">
        {String(n).padStart(2, '0')}
      </span>
      <span>{children}</span>
    </Tag>
  )
}

/** Headline with one accent word, as the brand reference asks. */
export function Accented({ before, accent, after }: { before: string; accent: string; after: string }) {
  return (
    <>
      {before} <span className="accent-word">{accent}</span> {after}
    </>
  )
}

export function PillLink({
  href,
  children,
  dir,
  variant = 'solid',
  external,
  externalLabel,
}: {
  href: string
  children: ReactNode
  dir: 'rtl' | 'ltr'
  variant?: 'solid' | 'outline' | 'light'
  external?: boolean
  externalLabel?: string
}) {
  return (
    <a
      className={`pill pill-${variant}`}
      href={href}
      {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
    >
      <span>{children}</span>
      {external && externalLabel ? <span className="sr-only"> ({externalLabel})</span> : null}
      <span className="pill-icon">
        <Arrow dir={dir} />
      </span>
    </a>
  )
}

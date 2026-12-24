import { useState, type SyntheticEvent } from 'react'
import { Download, ExternalLink, MapPin, Play } from 'lucide-react'
import { Arrow } from '../components/ui'
import { fmtSize, safeHref, thumbnail } from './format'
import { useLang, useSay } from './lang'
import { Rich } from './rich'
import type { Block, Media, Place } from './types'

export type MediaMap = Record<string, Media>

/** Falls back to the original when a smaller copy is missing. */
export const fullSize = (media: Media) => (e: SyntheticEvent<HTMLImageElement>) => {
  if (e.currentTarget.getAttribute('src') !== media.url) e.currentTarget.src = media.url
}

export function Picture({ media, className = '', eager, size = 480 }: { media?: Media; className?: string; eager?: boolean; size?: 480 | 1200 }) {
  const say = useSay()
  if (!media?.url) return <span className={`pic-missing ${className}`} role="img" aria-label={say('الصورة غير متاحة', 'Image not available')} />
  return (
    <img
      className={className}
      src={thumbnail(media, size)}
      onError={fullSize(media)}
      alt={media.alt}
      width={media.width || undefined}
      height={media.height || undefined}
      loading={eager ? 'eager' : 'lazy'}
      style={{ objectPosition: `${media.focal.x}% ${media.focal.y}%` }}
    />
  )
}

function videoEmbed(url: string) {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`
  const vm = url.match(/vimeo\.com\/(\d+)/)
  return vm ? `https://player.vimeo.com/video/${vm[1]}` : ''
}

function Video({ url, caption }: { url: string; caption: string }) {
  const [on, setOn] = useState(false)
  const say = useSay()
  const href = safeHref(url)
  if (!href) return null
  const embed = videoEmbed(url)
  return (
    <figure className="blk-video">
      {embed && on ? (
        <iframe src={`${embed}?autoplay=1`} title={caption || say('فيديو', 'Video')} allow="autoplay; fullscreen" allowFullScreen />
      ) : embed ? (
        <button type="button" onClick={() => setOn(true)}>
          <Play size={28} aria-hidden="true" />
          <span>{say('تشغيل الفيديو', 'Play video')}</span>
        </button>
      ) : (
        <a href={href} target="_blank" rel="noopener noreferrer">
          <Play size={28} aria-hidden="true" />
          <span>{say('شاهد الفيديو على موقعه', 'Watch the video on its website')}</span>
        </a>
      )}
      {caption ? <figcaption>{caption}</figcaption> : null}
    </figure>
  )
}

/** The map loads only on request, so visitors are not sent to a third party by opening the page. */
export function Places({ places }: { places: Place[] }) {
  const ready = places.filter((p) => p.lat !== null && p.lng !== null)
  const [shown, setShown] = useState(-1)
  const say = useSay()
  if (!ready.length) return null
  const p = ready[shown]
  const d = 0.02
  return (
    <div className="blk-map">
      <ul>
        {ready.map((x, i) => (
          <li key={i}>
            <MapPin size={18} strokeWidth={1.75} aria-hidden="true" />
            <span>{x.name}</span>
            <button type="button" onClick={() => setShown(i === shown ? -1 : i)} aria-expanded={i === shown}>
              {i === shown ? say('إخفاء الخريطة', 'Hide map') : say('عرض الخريطة', 'Show map')}
            </button>
            <a href={`https://www.openstreetmap.org/?mlat=${x.lat}&mlon=${x.lng}#map=15/${x.lat}/${x.lng}`} target="_blank" rel="noopener noreferrer">
              {say('فتح في نافذة جديدة', 'Open in a new window')}
            </a>
          </li>
        ))}
      </ul>
      {p ? (
        <iframe
          title={say(`خريطة ${p.name}`, `Map of ${p.name}`)}
          loading="lazy"
          src={`https://www.openstreetmap.org/export/embed.html?bbox=${p.lng! - d},${p.lat! - d},${p.lng! + d},${p.lat! + d}&layer=mapnik&marker=${p.lat},${p.lng}`}
        />
      ) : null}
    </div>
  )
}

export function FileLink({ media, label }: { media?: Media; label: string }) {
  const lang = useLang()
  const say = useSay()
  if (!media) return null
  const text = label || media.name
  return media.url ? (
    <a className="blk-file" href={media.url} download={media.name}>
      <Download size={18} strokeWidth={1.75} aria-hidden="true" />
      <span>{text}</span>
      <small>{fmtSize(media.size, lang)}</small>
    </a>
  ) : (
    <p className="blk-file">
      <span>{text}</span>
      <small>{say('الملف غير متاح للتنزيل الآن', 'This file cannot be downloaded right now')}</small>
    </p>
  )
}

function One({ b, media }: { b: Block; media: MediaMap }) {
  const lang = useLang()
  const say = useSay()
  switch (b.type) {
    case 'paragraph':
      return (
        <p>
          <Rich html={b.html} />
        </p>
      )
    case 'heading':
      return b.level === 2 ? <h2>{b.text}</h2> : <h3>{b.text}</h3>
    case 'list': {
      const Tag = b.ordered ? 'ol' : 'ul'
      return (
        <Tag>
          {b.items.filter(Boolean).map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </Tag>
      )
    }
    case 'quote':
      return (
        <blockquote>
          <p>{b.text}</p>
          {b.cite ? <cite>{b.cite}</cite> : null}
        </blockquote>
      )
    case 'table': {
      const [head, ...rest] = b.rows
      const body = b.header ? rest : b.rows
      return (
        <div className="blk-table" tabIndex={0} role="region" aria-label={say('جدول', 'Table')}>
          <table>
            {b.header && head ? (
              <thead>
                <tr>
                  {head.map((c, i) => (
                    <th key={i} scope="col">
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
            ) : null}
            <tbody>
              {body.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )
    }
    case 'image':
      return media[b.mediaId] ? (
        <figure>
          <Picture media={media[b.mediaId]} size={1200} />
          {b.caption ? <figcaption>{b.caption}</figcaption> : null}
        </figure>
      ) : null
    case 'gallery':
      return (
        <ul className="blk-gallery">
          {b.mediaIds
            .filter((i) => media[i])
            .map((i) => (
              <li key={i}>
                <Picture media={media[i]} />
              </li>
            ))}
        </ul>
      )
    case 'video':
      return <Video url={b.url} caption={b.caption} />
    case 'file':
      return <FileLink media={media[b.mediaId]} label={b.label} />
    case 'button': {
      const href = safeHref(b.href)
      if (!href || !b.label) return null
      const out = /^https?:/i.test(href)
      return (
        <a className="pill pill-solid" href={href} {...(out ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
          <span>{b.label}</span>
          {out ? <span className="sr-only"> ({say('يفتح في نافذة جديدة', 'opens in a new tab')})</span> : null}
          <span className="pill-icon">{out ? <ExternalLink size={16} strokeWidth={1.75} aria-hidden="true" /> : <Arrow dir={lang === 'en' ? 'ltr' : 'rtl'} />}</span>
        </a>
      )
    }
    case 'map':
      return <Places places={b.places} />
  }
}

export function Blocks({ blocks, media }: { blocks: Block[]; media: MediaMap }) {
  return (
    <div className="blocks">
      {blocks.map((b) => (
        <One key={b.id} b={b} media={media} />
      ))}
    </div>
  )
}

/** Every media id a list of blocks refers to. */
export const blockMedia = (blocks: Block[]) =>
  blocks.flatMap((b) => ('mediaId' in b ? [b.mediaId] : b.type === 'gallery' ? b.mediaIds : [])).filter(Boolean)

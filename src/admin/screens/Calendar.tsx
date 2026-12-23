import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { api } from '../../cms/api'
import { dayKey, fmtDateTime, fmtNumber } from '../../cms/format'
import { useQuery } from '../../cms/hooks'
import { TYPE } from '../../cms/labels'
import type { ContentItem } from '../../cms/types'
import { Btn, Failed, Head, IconBtn, Panel, StatusBadge } from '../ui'

const DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة']
const monthName = new Intl.DateTimeFormat('ar-LY', { month: 'long', year: 'numeric', timeZone: 'UTC' })
const pad = (n: number) => String(n).padStart(2, '0')

export function Calendar() {
  const today = dayKey(new Date().toISOString())
  const [ym, setYm] = useState(() => today.slice(0, 7))
  const [y, m] = ym.split('-').map(Number)
  const total = new Date(Date.UTC(y, m, 0)).getUTCDate()
  const lead = (new Date(Date.UTC(y, m - 1, 1)).getUTCDay() + 1) % 7
  const { data, error, reload } = useQuery(() => api.calendar(`${ym}-01`, `${ym}-${pad(total)}`), ym)
  const step = (d: number) => {
    const n = new Date(Date.UTC(y, m - 1 + d, 1))
    setYm(`${n.getUTCFullYear()}-${pad(n.getUTCMonth() + 1)}`)
  }
  const on = new Map<string, ContentItem[]>()
  for (const it of data ?? []) {
    const k = dayKey(it.scheduledAt || it.publishedAt)
    on.set(k, [...(on.get(k) ?? []), it])
  }
  const list = [...(data ?? [])].sort((a, b) => (a.scheduledAt || a.publishedAt).localeCompare(b.scheduledAt || b.publishedAt))
  return (
    <>
      <Head title="تقويم النشر" lead="ما نُشر وما جُدول، بتوقيت طرابلس.">
        <Btn onClick={() => setYm(today.slice(0, 7))} disabled={ym === today.slice(0, 7)}>
          هذا الشهر
        </Btn>
      </Head>
      <div className="a-month">
        <IconBtn icon={ChevronRight} label="الشهر السابق" onClick={() => step(-1)} />
        <h2 aria-live="polite">{monthName.format(new Date(Date.UTC(y, m - 1, 1)))}</h2>
        <IconBtn icon={ChevronLeft} label="الشهر التالي" onClick={() => step(1)} />
      </div>
      {error ? (
        <Failed error={error} retry={reload} />
      ) : (
        <>
          <div className="a-cal" aria-busy={!data}>
            {DAYS.map((d) => (
              <strong key={d}>{d}</strong>
            ))}
            {Array.from({ length: lead }, (_, i) => (
              <i key={i} />
            ))}
            {Array.from({ length: total }, (_, i) => {
              const k = `${ym}-${pad(i + 1)}`
              return (
                <div key={k} className={k === today ? 'is-today' : ''}>
                  <span>{fmtNumber(i + 1)}</span>
                  {on.get(k)?.map((it) => (
                    <a key={it.id} href={`#/${it.type}/${it.id}`} className={it.status === 'scheduled' ? 'is-next' : ''}>
                      {it.fields.title}
                    </a>
                  ))}
                </div>
              )
            })}
            {Array.from({ length: (7 - ((lead + total) % 7)) % 7 }, (_, i) => (
              <i key={`end-${i}`} />
            ))}
          </div>
          <Panel title="قائمة الشهر" flush className="a-cal-list">
            {list.length ? (
              <ul className="a-rows">
                {list.map((it) => (
                  <li key={it.id}>
                    <a href={`#/${it.type}/${it.id}`}>
                      <strong>{it.fields.title}</strong>
                      <small>
                        {TYPE[it.type].one}، {fmtDateTime(it.scheduledAt || it.publishedAt)}
                      </small>
                    </a>
                    <StatusBadge item={it} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="a-soft a-pad">{data ? 'لا يوجد نشر في هذا الشهر.' : 'جارٍ التحميل…'}</p>
            )}
          </Panel>
        </>
      )}
    </>
  )
}

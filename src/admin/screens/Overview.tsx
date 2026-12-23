import { useState } from 'react'
import { Plus } from 'lucide-react'
import { api } from '../../cms/api'
import { fmtAgo, fmtDateTime, fmtNumber, plural } from '../../cms/format'
import { useQuery } from '../../cms/hooks'
import { CONTENT_TYPES, MESSAGE_KIND, TYPE } from '../../cms/labels'
import type { ContentItem, Dashboard } from '../../cms/types'
import { useAdmin } from '../ctx'
import { Btn, Empty, Failed, Head, LinkBtn, Panel, Skeleton, StatusBadge } from '../ui'

const STAGES: [keyof Dashboard['pipeline'], string][] = [
  ['draft', 'مسودات'],
  ['changes_requested', 'أُعيدت للتعديل'],
  ['in_review', 'بانتظار المراجعة'],
  ['scheduled', 'مجدولة'],
  ['published', 'منشورة'],
]

function Row({ it, meta }: { it: ContentItem; meta: string }) {
  return (
    <li>
      <a href={`#/${it.type}/${it.id}`}>
        <strong>{it.fields.title || 'بدون عنوان'}</strong>
        <small>
          {TYPE[it.type].one}، {meta}
        </small>
      </a>
      <StatusBadge item={it} />
    </li>
  )
}

export function Overview() {
  const { session, can, nameOf } = useAdmin()
  const { data, error, reload } = useQuery(api.dashboard, 'dashboard')
  const [stage, setStage] = useState<keyof Dashboard['pipeline']>()
  const addable = CONTENT_TYPES.filter((t) => can(t, 'create'))
  const lead =
    data && (data.waiting.length || data.newMessages)
      ? [
          data.waiting.length ? plural(data.waiting.length, 'عنصر واحد ينتظر مراجعتك', 'عنصران ينتظران مراجعتك', 'عناصر تنتظر مراجعتك', 'عنصرًا ينتظر مراجعتك') : '',
          data.newMessages ? plural(data.newMessages, 'رسالة جديدة', 'رسالتان جديدتان', 'رسائل جديدة', 'رسالة جديدة') : '',
        ]
          .filter(Boolean)
          .join('، و')
      : 'لا شيء ينتظرك الآن.'
  if (error) return <Failed error={error} retry={reload} />
  return (
    <>
      <Head title="الرئيسية" lead={data ? lead : undefined}>
        {addable.slice(0, 3).map((t, i) => (
          <LinkBtn key={t} tone={i ? 'plain' : 'main'} icon={Plus} href={`#/${t}?new=1`}>
            {TYPE[t].add}
          </LinkBtn>
        ))}
      </Head>
      {!data ? (
        <Skeleton rows={6} />
      ) : (
        <>
          {data.counts.length ? (
            <section className="a-pipe" aria-label="مسار النشر">
              <ol>
                {STAGES.map(([k, label]) => (
                  <li key={k} className={data.pipeline[k] ? '' : 'is-zero'}>
                    <button type="button" aria-expanded={stage === k} onClick={() => setStage(stage === k ? undefined : k)}>
                      <strong>{fmtNumber(data.pipeline[k])}</strong>
                      <span>{label}</span>
                    </button>
                  </li>
                ))}
              </ol>
              {stage ? (
                <p className="a-pipe-links">
                  افتح القائمة:
                  {data.counts.map((c) => (
                    <a key={c.type} href={`#/${c.type}?status=${stage}`}>
                      {TYPE[c.type].many}
                    </a>
                  ))}
                </p>
              ) : null}
            </section>
          ) : null}
          <div className="a-cols">
            <div>
              {data.waiting.length ? (
                <Panel title="بانتظار مراجعتك" flush action={<LinkBtn small tone="quiet" href="#/reviews">كل المراجعات</LinkBtn>}>
                  <ul className="a-rows">
                    {data.waiting.slice(0, 5).map((it) => (
                      <Row key={it.id} it={it} meta={`${nameOf(it.updatedBy)}، ${fmtAgo(it.updatedAt)}`} />
                    ))}
                  </ul>
                </Panel>
              ) : null}
              {data.mine.length ? (
                <Panel title="عملك غير المكتمل" flush>
                  <ul className="a-rows">
                    {data.mine.map((it) => (
                      <Row key={it.id} it={it} meta={`آخر تعديل ${fmtAgo(it.updatedAt)}`} />
                    ))}
                  </ul>
                </Panel>
              ) : null}
              {data.messages.length ? (
                <Panel title="رسائل جديدة" flush action={<LinkBtn small tone="quiet" href="#/messages">كل الرسائل</LinkBtn>}>
                  <ul className="a-rows">
                    {data.messages.map((m) => (
                      <li key={m.id}>
                        <a href={`#/messages/${m.id}`}>
                          <strong>{m.subject}</strong>
                          <small>
                            {MESSAGE_KIND[m.kind]} من {m.city || m.name}، {fmtAgo(m.createdAt)}
                          </small>
                        </a>
                      </li>
                    ))}
                  </ul>
                </Panel>
              ) : null}
              {!data.waiting.length && !data.mine.length && !data.messages.length ? (
                <Panel>
                  <Empty title={`أهلًا، ${session.role.name}`}>
                    <p>
                      {addable.length
                        ? 'ابدأ بإضافة محتوى، وستجد هنا ما يحتاج إلى متابعتك.'
                        : 'ستجد هنا ما يحتاج إلى متابعتك. استخدم القائمة للوصول إلى الأقسام المتاحة لك.'}
                    </p>
                  </Empty>
                </Panel>
              ) : null}
            </div>
            <div>
              {data.counts.length ? (
                <Panel title="المحتوى" flush>
                  <table className="a-mini">
                    <thead>
                      <tr>
                        <th scope="col">النوع</th>
                        <th scope="col">الكل</th>
                        <th scope="col">على الموقع</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.counts.map((c) => (
                        <tr key={c.type}>
                          <th scope="row">
                            <a href={`#/${c.type}`}>{TYPE[c.type].many}</a>
                          </th>
                          <td>{fmtNumber(c.total)}</td>
                          <td>{fmtNumber(c.published)}</td>
                        </tr>
                      ))}
                      {data.users !== null ? (
                        <tr>
                          <th scope="row">
                            <a href="#/users">المستخدمون النشطون</a>
                          </th>
                          <td>{fmtNumber(data.users)}</td>
                          <td />
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </Panel>
              ) : null}
              {data.upcoming.length ? (
                <Panel title="سيُنشر قريبًا" flush>
                  <ul className="a-rows">
                    {data.upcoming.slice(0, 4).map((it) => (
                      <Row key={it.id} it={it} meta={fmtDateTime(it.scheduledAt)} />
                    ))}
                  </ul>
                </Panel>
              ) : null}
              {data.activity.length ? (
                <Panel title="آخر النشاط" flush>
                  <ul className="a-rows">
                    {data.activity.map((a) => (
                      <li key={a.id}>
                        <a href={`#${a.href || '/'}`}>
                          <strong>{a.target}</strong>
                          <small>
                            {nameOf(a.by)} {a.action}، {fmtAgo(a.at)}
                          </small>
                        </a>
                      </li>
                    ))}
                  </ul>
                </Panel>
              ) : null}
              {can('settings', 'edit') ? (
                <Panel title="زيارات الموقع">
                  <p className="a-soft">لا توجد أرقام لأن مصدر الإحصاءات غير مربوط.</p>
                  <Btn small onClick={() => (window.location.hash = '/settings?tab=notify')}>
                    إعداد الربط
                  </Btn>
                </Panel>
              ) : null}
            </div>
          </div>
        </>
      )}
    </>
  )
}

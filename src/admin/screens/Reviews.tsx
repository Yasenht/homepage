import { useState } from 'react'
import { api } from '../../cms/api'
import { fmtAgo } from '../../cms/format'
import { useQuery } from '../../cms/hooks'
import { TYPE } from '../../cms/labels'
import type { ContentAction, ContentItem } from '../../cms/types'
import { useAct } from '../actions'
import { useAdmin } from '../ctx'
import { Diff } from '../Diff'
import { available } from '../itemMenu'
import { Preview } from '../Preview'
import { Badge, Btn, Dialog, Empty, Failed, Head, LinkBtn, Panel, Skeleton } from '../ui'

export function Reviews() {
  const { can, nameOf, termName } = useAdmin()
  const act = useAct()
  const { data, error, reload } = useQuery(api.reviews, 'reviews')
  const [preview, setPreview] = useState<ContentItem>()
  const [diff, setDiff] = useState<ContentItem>()
  const run = async (it: ContentItem, a: ContentAction) => {
    if (await act(it, a)) void reload()
  }
  return (
    <>
      <Head title="المراجعة" lead="عاين كل عنصر، ثم اعتمده للنشر أو أعده إلى كاتبه مع ملاحظة." />
      {error ? (
        <Failed error={error} retry={reload} />
      ) : !data ? (
        <Skeleton />
      ) : !data.results.length ? (
        <Panel>
          <Empty title="لا يوجد ما ينتظر المراجعة">
            <p>يصلك إشعار عندما يرسل أحد الكتّاب عنصرًا جديدًا.</p>
          </Empty>
        </Panel>
      ) : (
        <ul className="a-reviews">
          {data.results.map((it) => {
            const a = available(it, can)
            return (
              <li key={it.id} className="a-panel">
                <div>
                  <h2>
                    <a href={`#/${it.type}/${it.id}`}>{it.fields.title}</a>
                  </h2>
                  <p className="a-soft">
                    {TYPE[it.type].one}، أرسله {nameOf(it.history.findLast((h) => h.action === 'submit')?.by ?? it.updatedBy)} {fmtAgo(it.updatedAt)}
                  </p>
                  {it.live ? <Badge tone="info">تعديل على محتوى منشور</Badge> : null}
                  <p>{it.fields.summary}</p>
                </div>
                <div className="a-actions">
                  {a.publish ? (
                    <Btn tone="main" onClick={() => run(it, 'publish')}>
                      اعتمد وانشر
                    </Btn>
                  ) : null}
                  {a.schedule ? <Btn onClick={() => run(it, 'schedule')}>اعتمد وجدوِل</Btn> : null}
                  {a.return ? <Btn onClick={() => run(it, 'return')}>أعِد للتعديل</Btn> : null}
                  <Btn tone="quiet" onClick={() => setPreview(it)}>
                    معاينة
                  </Btn>
                  {it.live ? (
                    <Btn tone="quiet" onClick={() => setDiff(it)}>
                      قارن بالمنشور
                    </Btn>
                  ) : null}
                  <LinkBtn tone="quiet" href={`#/${it.type}/${it.id}`}>
                    افتح في المحرر
                  </LinkBtn>
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {preview ? <Preview src={`/pages/#/${preview.type}/${preview.id}?preview=1`} onClose={() => setPreview(undefined)} /> : null}
      {diff?.live ? (
        <Dialog title="ما الذي تغيّر؟" size="wide" onClose={() => setDiff(undefined)}>
          <Diff before={diff.live} after={diff.fields} term={termName} beforeLabel="المنشور الآن" afterLabel="التعديل المقترح" />
        </Dialog>
      ) : null}
    </>
  )
}

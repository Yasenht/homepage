import { useState } from 'react'
import { api } from '../cms/api'
import { toApiError } from '../cms/hooks'
import type { ContentItem } from '../cms/types'
import { useAdmin } from './ctx'
import { Btn, Dialog } from './ui'

export function Assign({ item, onClose, onDone }: { item: ContentItem; onClose: () => void; onDone: (it: ContentItem) => void }) {
  const { people, toast } = useAdmin()
  const active = people.filter((p) => p.active)
  // The server refuses deactivated accounts, so saving leaves them out.
  const stopped = people.filter((p) => !p.active && item.assigneeIds.includes(p.id))
  const [ids, setIds] = useState(item.assigneeIds.filter((id) => !stopped.some((p) => p.id === id)))
  const [busy, setBusy] = useState(false)
  const save = async () => {
    setBusy(true)
    try {
      onDone(await api.content.act(item.type, item.id, 'assign', { userIds: ids }))
      toast(ids.length ? 'أُسند، ووصل إشعار إلى المكلّفين' : 'أُزيل الإسناد')
      onClose()
    } catch (e) {
      toast(toApiError(e).message, 'bad')
      setBusy(false)
    }
  }
  return (
    <Dialog
      title="إسناد إلى"
      onClose={onClose}
      foot={
        <>
          <Btn tone="main" busy={busy} onClick={save}>
            احفظ الإسناد
          </Btn>
          <Btn onClick={onClose}>إلغاء</Btn>
        </>
      }
    >
      <p>من يُسند إليه العنصر يستطيع تعديله إن كان دوره يسمح بتعديل هذا النوع.</p>
      {stopped.length ? <p className="a-soft">سيُزال من الإسناد عند الحفظ لأن حسابه موقوف: {stopped.map((p) => p.name).join('، ')}.</p> : null}
      <div className="a-checks">
        {active.map((p) => (
          <label key={p.id}>
            <input type="checkbox" checked={ids.includes(p.id)} onChange={(e) => setIds(e.target.checked ? [...ids, p.id] : ids.filter((x) => x !== p.id))} />
            {p.name}
          </label>
        ))}
      </div>
    </Dialog>
  )
}

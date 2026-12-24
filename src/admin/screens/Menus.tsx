import { useState } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { api } from '../../cms/api'
import { safeHref, uid } from '../../cms/format'
import { toApiError, useQuery } from '../../cms/hooks'
import type { MenuLink, Menus as MenusData } from '../../cms/types'
import { useAdmin } from '../ctx'
import { Btn, Failed, Head, IconBtn, move, Panel, Skeleton, TextField, Toggle } from '../ui'

function Links({ title, hint, links, set }: { title: string; hint?: boolean; links: MenuLink[]; set: (l: MenuLink[]) => void }) {
  const edit = (i: number, x: Partial<MenuLink>) => set(links.map((l, k) => (k === i ? { ...l, ...x } : l)))
  return (
    <Panel title={title}>
      {links.map((l, i) => (
        <div key={l.id} className="a-line">
          <TextField label="النص" value={l.label} onChange={(label) => edit(i, { label })} error={l.label.trim() ? undefined : 'اكتب نص الرابط.'} />
          <TextField label="الرابط" dir="ltr" value={l.href} onChange={(href) => edit(i, { href })} error={safeHref(l.href) ? undefined : 'يبدأ بـ https أو / أو #.'} />
          {hint ? <TextField label="وصف قصير" value={l.hint} onChange={(v) => edit(i, { hint: v })} /> : null}
          <Toggle label="ظاهر" checked={l.visible} onChange={(visible) => edit(i, { visible })} />
          <span className="a-line-tools">
            <IconBtn icon={ArrowUp} label={`نقل ${l.label} إلى أعلى`} disabled={i === 0} onClick={() => set(move(links, i, i - 1))} />
            <IconBtn icon={ArrowDown} label={`نقل ${l.label} إلى أسفل`} disabled={i === links.length - 1} onClick={() => set(move(links, i, i + 1))} />
            <IconBtn icon={Trash2} label={`حذف ${l.label}`} onClick={() => set(links.filter((x) => x.id !== l.id))} />
          </span>
        </div>
      ))}
      <Btn small icon={Plus} onClick={() => set([...links, { id: uid(), label: '', hint: '', href: '', visible: true }])}>
        أضف رابطًا
      </Btn>
    </Panel>
  )
}

export function Menus() {
  const { can, toast } = useAdmin()
  const { data, error, reload, setData } = useQuery(api.menus.get, 'menus')
  const [draft, setDraft] = useState<MenusData>()
  const [busy, setBusy] = useState(false)
  if (error) return <Failed error={error} retry={reload} />
  if (!data) return <Skeleton />
  const m = draft ?? data
  const bad = [...m.header, ...m.footer].some((l) => !l.label.trim() || !safeHref(l.href))
  const save = async () => {
    setBusy(true)
    try {
      setData(await api.menus.save(m))
      setDraft(undefined)
      toast('حُفظت القوائم وظهرت على الموقع')
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Head title="القوائم" lead="التغيير هنا يظهر على الموقع فور الحفظ. لأقسام الصفحة الرئيسية اكتب ‎#about، وللصفحات الداخلية ‎#/news أو ‎#/posts أو ‎#/projects أو ‎#/documents أو ‎#/contact.">
        {draft ? <Btn onClick={() => setDraft(undefined)}>تراجع</Btn> : null}
        {can('menus', 'edit') ? (
          <Btn tone="main" busy={busy} disabled={!draft || bad} onClick={save}>
            احفظ القوائم
          </Btn>
        ) : null}
      </Head>
      <fieldset disabled={!can('menus', 'edit')} className="a-plain">
        <Links title="قائمة الصفحة الرئيسية" hint links={m.header} set={(header) => setDraft({ ...m, header })} />
        <Links title="روابط التذييل في كل الصفحات" links={m.footer} set={(footer) => setDraft({ ...m, footer })} />
      </fieldset>
    </>
  )
}

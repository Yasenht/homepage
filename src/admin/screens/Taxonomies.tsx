import { useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { api } from '../../cms/api'
import { isEnglish } from '../../cms/english'
import { setQuery, toApiError, useRoute } from '../../cms/hooks'
import { CONTENT_TYPES, TERM_KIND, TYPE } from '../../cms/labels'
import type { ContentType, Term, TermKind } from '../../cms/types'
import { useAdmin } from '../ctx'
import { Badge, Btn, Dialog, Empty, Head, IconBtn, Panel, SelectField, Tabs, TextField } from '../ui'

function Edit({ t, onClose }: { t: Omit<Term, 'id'> & { id?: string }; onClose: () => void }) {
  const { refreshShared, toast, english } = useAdmin()
  const [v, setV] = useState(t)
  const [error, setError] = useState('')
  const [errorEn, setErrorEn] = useState('')
  const [busy, setBusy] = useState(false)
  // Departments never reach visitors.
  const both = english && v.kind !== 'department'
  const save = async () => {
    setError('')
    const missing = both && !isEnglish(v.nameEn)
    setErrorEn(missing ? 'اكتب الاسم بالإنجليزية.' : '')
    if (missing && v.name.trim()) return
    setBusy(true)
    try {
      await api.terms.save(v)
      refreshShared()
      toast('حُفظ')
      onClose()
    } catch (e) {
      const x = toApiError(e)
      setErrorEn(x.fields.nameEn ?? '')
      setError(x.fields.name ?? (x.fields.nameEn ? '' : x.message))
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={t.id ? `تعديل «${t.name}»` : `إضافة إلى ${TERM_KIND[t.kind]}`}
      onClose={onClose}
      foot={
        <>
          <Btn tone="main" busy={busy} onClick={save}>
            احفظ
          </Btn>
          <Btn onClick={onClose}>إلغاء</Btn>
        </>
      }
    >
      <form
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <TextField label="الاسم" autoFocus value={v.name} onChange={(name) => setV({ ...v, name })} error={error} />
        {both ? <TextField label="الاسم بالإنجليزية" dir="ltr" lang="en" value={v.nameEn ?? ''} onChange={(nameEn) => setV({ ...v, nameEn })} error={errorEn} /> : null}
        {v.kind === 'category' ? (
          <SelectField label="يُستخدم مع" empty="كل أنواع المحتوى" value={v.scope} onChange={(s) => setV({ ...v, scope: s as ContentType | '' })} options={CONTENT_TYPES.map((c) => [c, TYPE[c].many])} />
        ) : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}

export function Taxonomies() {
  const { terms, can, ask, toast, refreshShared, english } = useAdmin()
  const kind = (useRoute().query.get('kind') || 'category') as TermKind
  const [edit, setEdit] = useState<Omit<Term, 'id'> & { id?: string }>()
  const list = terms.filter((t) => t.kind === kind)
  const add = () => setEdit({ kind, name: '', ...(english ? { nameEn: '' } : {}), scope: '' })
  const remove = async (t: Term) => {
    if (!(await ask({ title: `حذف «${t.name}»؟`, confirm: 'احذف', danger: true }))) return
    try {
      await api.terms.remove(t.id)
      refreshShared()
      toast('حُذف')
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  return (
    <>
      <Head title="التصنيفات" lead="القوائم التي يختار منها المحررون، وتظهر للزوار في شروط البحث.">
        {can('taxonomies', 'create') ? (
          <Btn tone="main" icon={Plus} onClick={add}>
            إضافة
          </Btn>
        ) : null}
      </Head>
      <Tabs<TermKind>
        label="نوع القائمة"
        value={kind}
        onChange={(k) => setQuery({ kind: k })}
        tabs={(Object.keys(TERM_KIND) as TermKind[]).map((k) => [k, TERM_KIND[k], terms.filter((t) => t.kind === k).length])}
      />
      <Panel flush>
        {list.length ? (
          <ul className="a-rows">
            {list.map((t) => (
              <li key={t.id}>
                <div>
                  <strong>{t.name}</strong>
                  {english && t.kind !== 'department' ? t.nameEn ? <small lang="en"><bdi>{t.nameEn}</bdi></small> : <Badge tone="warn">بلا اسم إنجليزي</Badge> : null}
                  {t.kind === 'category' ? <small>{t.scope ? TYPE[t.scope].many : 'كل الأنواع'}</small> : null}
                </div>
                {can('taxonomies', 'edit') ? <IconBtn icon={Pencil} label={`تعديل ${t.name}`} onClick={() => setEdit(t)} /> : null}
                {can('taxonomies', 'delete') ? <IconBtn icon={Trash2} label={`حذف ${t.name}`} onClick={() => remove(t)} /> : null}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title={`لا توجد عناصر في ${TERM_KIND[kind]}`} />
        )}
      </Panel>
      {edit ? <Edit t={edit} onClose={() => setEdit(undefined)} /> : null}
    </>
  )
}

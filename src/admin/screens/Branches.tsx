import { useState } from 'react'
import { ArrowDown, ArrowUp, ExternalLink, Eye, MapPin, Pencil, Plus, Trash2 } from 'lucide-react'
import BranchMap from '../../branches/BranchMap'
import '../../branches/branches.css'
import { api, type BranchInput } from '../../cms/api'
import { checkBranch, knowsPages, readPoint } from '../../cms/branches'
import { toApiError, useQuery } from '../../cms/hooks'
import { IS_DEMO } from '../../cms/http'
import type { Branch } from '../../cms/types'
import { useAdmin } from '../ctx'
import { GalleryField } from '../Media'
import { AreaField, Badge, Btn, Dialog, Empty, Failed, Head, IconBtn, LinkBtn, move, NumberField, Panel, SelectField, Skeleton, TextField, Toggle } from '../ui'

type Draft = Omit<BranchInput, 'lat' | 'lng'> & { lat: number | null; lng: number | null }

const blank = (first: boolean, pages: boolean): Draft => ({
  name: '',
  city: '',
  address: '',
  hours: '',
  nameEn: '',
  cityEn: '',
  addressEn: '',
  hoursEn: '',
  group: first ? 'tripoli' : 'outside',
  isMain: first,
  lat: null,
  lng: null,
  phones: [],
  pageHref: '',
  visible: true,
  ...(pages ? { description: '', descriptionEn: '', mediaIds: [] } : {}),
})

const TEXTS = [
  ['name', 'اسم الموقع'],
  ['city', 'المدينة'],
  ['address', 'العنوان'],
] as const

function Edit({ b, onClose, onSaved }: { b: Draft; onClose: () => void; onSaved: () => void }) {
  const { toast, english, ask } = useAdmin()
  const [v, setV] = useState(b)
  const [phones, setPhones] = useState(b.phones.join('\n'))
  const [place, setPlace] = useState('')
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const set = (x: Partial<Draft>) => setV((old) => ({ ...old, ...x }))
  const close = async () => {
    const changed = JSON.stringify(v) !== JSON.stringify(b) || phones !== b.phones.join('\n')
    if (!changed || (await ask({ title: 'إغلاق دون حفظ؟', body: 'ستفقد ما كتبته في هذا الموقع.', confirm: 'أغلق دون حفظ', danger: true }))) onClose()
  }
  const paste = (text: string) => {
    setPlace(text)
    const p = readPoint(text)
    if (p) set(p)
  }
  const save = async () => {
    // Working hours are no longer asked for; the API still has the keys, so an old value is cleared.
    const next = { ...v, hours: '', hoursEn: '', phones: phones.split('\n').map((p) => p.trim()).filter(Boolean), pageHref: v.pageHref.trim() }
    const e = checkBranch(next, english)
    setErrors(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      await api.branches.save(next as BranchInput)
      toast(b.id ? 'حُفظ الموقع' : 'أُضيف الموقع')
      onSaved()
      onClose()
    } catch (x) {
      const err = toApiError(x)
      setErrors(err.fields)
      if (!Object.keys(err.fields).length) toast(err.message, 'bad')
      setBusy(false)
    }
  }
  const short = /goo\.gl/.test(place)
  return (
    <Dialog
      size="wide"
      title={b.id ? `تعديل «${b.name}»` : 'موقع جديد'}
      onClose={close}
      foot={
        <>
          <Btn tone="main" busy={busy} onClick={save}>
            احفظ
          </Btn>
          <Btn onClick={close}>إلغاء</Btn>
        </>
      }
    >
      <form
        className="a-branch"
        onSubmit={(e) => {
          e.preventDefault()
          void save()
        }}
      >
        <div className="a-grid">
          {TEXTS.map(([k, label], i) => [
            <TextField key={k} label={label} autoFocus={i === 0} value={v[k]} onChange={(x) => set({ [k]: x })} error={errors[k]} />,
            english ? <TextField key={`${k}En`} label={`${label} بالإنجليزية`} dir="ltr" lang="en" value={v[`${k}En`]} onChange={(x) => set({ [`${k}En`]: x })} error={errors[`${k}En`]} /> : null,
          ])}
        </div>
        {b.mediaIds ? (
          <>
            <AreaField label="الشرح" rows={5} value={v.description ?? ''} onChange={(description) => set({ description })} error={errors.description} hint="ما يقدمه هذا الموقع لمن يزوره. سطر فارغ يبدأ فقرة جديدة." />
            {english ? <AreaField label="الشرح بالإنجليزية" dir="ltr" lang="en" rows={5} value={v.descriptionEn ?? ''} onChange={(descriptionEn) => set({ descriptionEn })} error={errors.descriptionEn} /> : null}
            <GalleryField label="صور الموقع" value={v.mediaIds ?? []} onChange={(mediaIds) => set({ mediaIds })} />
          </>
        ) : null}
        <TextField
          label="المكان من خرائط Google"
          dir="ltr"
          value={place}
          onChange={paste}
          error={place.trim() && !readPoint(place) ? (short ? 'هذا رابط مختصر لا يحمل الإحداثيات. افتحه في المتصفح ثم انسخ الرابط الطويل.' : 'لم نجد إحداثيات في هذا النص.') : undefined}
          hint="افتح خرائط Google على الكمبيوتر، وانقر على المكان بالزر الأيمن، ثم انسخ الإحداثيات والصقها هنا. يصلح أيضًا رابط المكان الطويل."
        />
        <div className="a-grid">
          <NumberField label="خط العرض" step="any" value={v.lat} error={errors.lat} onChange={(lat) => set({ lat })} hint="مثال: 32.8872" />
          <NumberField label="خط الطول" step="any" value={v.lng} error={errors.lng} onChange={(lng) => set({ lng })} hint="مثال: 13.1913" />
        </div>
        {v.lat !== null && v.lng !== null ? (
          <p>
            <LinkBtn small icon={MapPin} href={`https://www.google.com/maps/search/?api=1&query=${v.lat},${v.lng}`} target="_blank" rel="noopener noreferrer">
              تأكد من المكان على الخريطة
            </LinkBtn>
          </p>
        ) : null}
        <div className="a-grid">
          <AreaField label="الهواتف" dir="ltr" rows={2} inputMode="tel" value={phones} onChange={setPhones} error={errors.phones} hint="كل رقم في سطر." />
          <TextField label="رابط إضافي" dir="ltr" value={v.pageHref} onChange={(pageHref) => set({ pageHref })} error={errors.pageHref} hint="اختياري. يظهر في صفحة الموقع." />
          <SelectField
            label="مكانه في القائمة"
            value={v.group}
            onChange={(g) => set({ group: g as Branch['group'] })}
            options={[
              ['tripoli', 'داخل طرابلس'],
              ['outside', 'خارج طرابلس'],
            ]}
          />
        </div>
        <Toggle label="الموقع الرئيسي" hint={b.isMain ? 'لتغييره افتح الموقع الآخر واجعله رئيسيًا.' : 'يُختار أولًا عند فتح الصفحة، ويحل محل الموقع الرئيسي الحالي.'} disabled={b.isMain} checked={v.isMain} onChange={(isMain) => set({ isMain })} />
        <Toggle label="ظاهر للزوار" checked={v.visible} onChange={(visible) => set({ visible })} />
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}

export function Branches() {
  const { can, ask, toast, english } = useAdmin()
  const { data, error, reload, setData } = useQuery(api.branches.list, 'branches')
  const [edit, setEdit] = useState<Draft>()
  const [picked, setPicked] = useState('')
  const [moving, setMoving] = useState(false)
  if (error) return <Failed error={error} retry={reload} />
  const list = data ?? []
  const shown = list.filter((b) => b.visible)
  const current = shown.find((b) => b.id === picked) ?? shown.find((b) => b.isMain) ?? shown[0]
  const mayEdit = can('branches', 'edit')
  const add = can('branches', 'create') ? (
    <Btn tone="main" icon={Plus} onClick={() => setEdit(blank(!list.length, knowsPages(list)))}>
      موقع جديد
    </Btn>
  ) : null
  const remove = async (b: Branch) => {
    if (!(await ask({ title: `حذف «${b.name}»؟`, body: 'يختفي من الموقع فورًا ولا يمكن استرجاعه. لإخفائه مؤقتًا أوقف «ظاهر للزوار».', confirm: 'احذف', danger: true }))) return
    try {
      await api.branches.remove(b.id)
      toast('حُذف الموقع')
      void reload()
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  const reorder = async (from: number, to: number) => {
    const next = move(list, from, to)
    setData(next)
    setMoving(true)
    try {
      setData(await api.branches.order(next.map((b) => b.id)))
    } catch (e) {
      toast(toApiError(e).message, 'bad')
      void reload()
    }
    setMoving(false)
  }
  return (
    <>
      <Head title="مواقع الخدمات" lead="تظهر على خريطة ليبيا تحت قسم الخدمات، ولكل موقع صفحة. يصل كل حفظ إلى الزوار فورًا.">
        {list.length ? (
          <LinkBtn href={IS_DEMO ? '/pages/#/home-preview?live=1' : '/#branches'} target="_blank" rel="noopener" icon={Eye}>
            شاهدها في الموقع
          </LinkBtn>
        ) : null}
        {add}
      </Head>
      {!data ? (
        <Skeleton />
      ) : !list.length ? (
        <Panel>
          <Empty title="لا توجد مواقع بعد">
            <p>أضف أول موقع مع مكانه وهاتفه. لا يظهر القسم للزوار قبل ذلك.</p>
            {add}
          </Empty>
        </Panel>
      ) : (
        <div className="a-branches">
          <Panel flush>
            <ul className="a-rows">
              {list.map((b, i) => (
                <li key={b.id}>
                  <div>
                    <strong>{b.name}</strong>
                    <span className="a-badges">
                      {b.isMain ? <Badge tone="info">الرئيسي</Badge> : null}
                      {b.visible ? null : <Badge>مخفي</Badge>}
                      {english && !b.nameEn ? <Badge tone="warn">بلا اسم إنجليزي</Badge> : null}
                    </span>
                    <small>
                      {b.city}
                      {b.phones.map((p) => (
                        <span key={p}>
                          {' · '}
                          <bdi dir="ltr">{p}</bdi>
                        </span>
                      ))}
                    </small>
                  </div>
                  {b.visible ? <IconBtn icon={ExternalLink} label={`افتح صفحة ${b.name}`} onClick={() => window.open(`/pages/#/branches/${encodeURIComponent(b.id)}`, '_blank', 'noopener')} /> : null}
                  {mayEdit ? (
                    <>
                      <IconBtn icon={ArrowUp} label={`نقل ${b.name} إلى أعلى`} disabled={moving || i === 0} onClick={() => reorder(i, i - 1)} />
                      <IconBtn icon={ArrowDown} label={`نقل ${b.name} إلى أسفل`} disabled={moving || i === list.length - 1} onClick={() => reorder(i, i + 1)} />
                      <IconBtn icon={Pencil} label={`تعديل ${b.name}`} onClick={() => setEdit(b)} />
                    </>
                  ) : null}
                  {can('branches', 'delete') ? <IconBtn icon={Trash2} label={`حذف ${b.name}`} onClick={() => remove(b)} /> : null}
                </li>
              ))}
            </ul>
          </Panel>
          {current ? (
            <Panel title="كما تظهر للزوار">
              <div className="branches a-branch-map">
                <BranchMap branches={shown} selectedId={current.id} onSelect={setPicked} small />
              </div>
            </Panel>
          ) : null}
        </div>
      )}
      {edit ? <Edit b={edit} onClose={() => setEdit(undefined)} onSaved={reload} /> : null}
    </>
  )
}

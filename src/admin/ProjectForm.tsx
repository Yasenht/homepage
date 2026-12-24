import { Plus, Trash2 } from 'lucide-react'
import { isEnglish } from '../cms/english'
import { uid } from '../cms/format'
import { PROJECT_STATUS } from '../cms/labels'
import type { ProjectFields, ProjectStatus } from '../cms/types'
import { PlaceFields } from './BlockEditor'
import { useAdmin } from './ctx'
import { GalleryField, MediaField } from './Media'
import { AreaField, Btn, IconBtn, NumberField, Panel, SelectField, TextField, Toggle } from './ui'

export function ProjectForm({ p, set, english, errors }: { p: ProjectFields; set: (p: ProjectFields) => void; english: boolean; errors: Record<string, string> }) {
  const { terms } = useAdmin()
  const up = (x: Partial<ProjectFields>) => set({ ...p, ...x })
  const edit = <T,>(list: T[], i: number, x: Partial<T>) => list.map((y, k) => (k === i ? { ...y, ...x } : y))
  const drop = <T,>(list: T[], i: number) => list.filter((_, k) => k !== i)
  /** English of one row, next to its Arabic text. */
  const en = (key: string, label: string, arabic: string, value: string | undefined, onChange: (v: string) => void, area = false) => {
    if (!english) return null
    const props = { label: `${label} بالإنجليزية`, dir: 'ltr', lang: 'en', value: value ?? '', onChange, error: arabic.trim() && !isEnglish(value) ? errors[`en.${key}`] : undefined }
    return area ? <AreaField rows={2} {...props} /> : <TextField {...props} />
  }
  const blank = <K extends string>(k: K) => (english ? { [k]: '' } : {}) as Partial<Record<K, string>>
  const done = p.stages.filter((s) => s.done).length
  return (
    <>
      <Panel title="الحالة والإنجاز">
        <div className="a-grid">
          <SelectField label="حالة المشروع" value={p.status} onChange={(v) => up({ status: v as ProjectStatus })} options={Object.entries(PROJECT_STATUS)} />
          <NumberField
            label="نسبة الإنجاز"
            min={0}
            max={100}
            value={p.progress}
            onChange={(v) => up({ progress: v === null ? null : Math.min(100, Math.max(0, Math.round(v))) })}
            hint="اتركها فارغة إن لم تكن معتمدة، فلن تظهر للزوار."
          />
          <TextField type="date" label="تاريخ البدء" value={p.startDate} onChange={(startDate) => up({ startDate })} />
          <TextField
            type="date"
            label="الإنجاز المتوقع"
            value={p.expectedEnd}
            onChange={(expectedEnd) => up({ expectedEnd })}
            error={p.startDate && p.expectedEnd && p.expectedEnd < p.startDate ? 'التاريخ قبل بداية المشروع.' : undefined}
          />
          <TextField type="date" label="الإنجاز الفعلي" value={p.actualEnd} onChange={(actualEnd) => up({ actualEnd })} />
        </div>
      </Panel>
      <Panel title={p.stages.length ? `مراحل التنفيذ (${done} من ${p.stages.length})` : 'مراحل التنفيذ'}>
        {p.stages.map((s, i) => (
          <div key={s.id} className="a-line">
            <TextField label="المرحلة" value={s.title} onChange={(title) => up({ stages: edit(p.stages, i, { title }) })} />
            {en('stages', 'المرحلة', s.title, s.titleEn, (titleEn) => up({ stages: edit(p.stages, i, { titleEn }) }))}
            <TextField type="date" label="التاريخ" value={s.date} onChange={(date) => up({ stages: edit(p.stages, i, { date }) })} />
            <Toggle label="اكتملت" checked={s.done} onChange={(v) => up({ stages: edit(p.stages, i, { done: v }) })} />
            <IconBtn icon={Trash2} label={`حذف المرحلة ${s.title}`} onClick={() => up({ stages: drop(p.stages, i) })} />
          </div>
        ))}
        <Btn small icon={Plus} onClick={() => up({ stages: [...p.stages, { id: uid(), title: '', ...blank('titleEn'), date: '', done: false }] })}>
          أضف مرحلة
        </Btn>
      </Panel>
      <Panel title="آخر التحديثات">
        {p.updates.map((u, i) => (
          <div key={u.id} className="a-line">
            <TextField type="date" label="التاريخ" value={u.date} onChange={(date) => up({ updates: edit(p.updates, i, { date }) })} />
            <AreaField label="التحديث" rows={2} value={u.text} onChange={(text) => up({ updates: edit(p.updates, i, { text }) })} />
            {en('updates', 'التحديث', u.text, u.textEn, (textEn) => up({ updates: edit(p.updates, i, { textEn }) }), true)}
            <IconBtn icon={Trash2} label="حذف التحديث" onClick={() => up({ updates: drop(p.updates, i) })} />
          </div>
        ))}
        <Btn small icon={Plus} onClick={() => up({ updates: [{ id: uid(), date: new Date().toISOString().slice(0, 10), text: '', ...blank('textEn') }, ...p.updates] })}>
          أضف تحديثًا
        </Btn>
      </Panel>
      <Panel title="التعريف والموقع">
        <div className="a-grid">
          <TextField label="نوع العمل" hint="مثل: حفر، صيانة، مضخات غاطسة" value={p.kind} onChange={(kind) => up({ kind })} />
          <TextField label="المدينة أو البلدية" value={p.city} onChange={(city) => up({ city })} />
          <SelectField label="المنطقة" empty="غير محددة" value={p.regionId} onChange={(regionId) => up({ regionId })} options={terms.filter((t) => t.kind === 'region').map((t) => [t.id, t.name])} />
          <TextField label="الجهة المشرفة" value={p.supervisor} onChange={(supervisor) => up({ supervisor })} />
          <TextField label="الجهة المنفذة" value={p.implementer} onChange={(implementer) => up({ implementer })} />
        </div>
        <AreaField label="أهداف المشروع" value={p.objectives} onChange={(objectives) => up({ objectives })} />
        <PlaceFields value={p.location} onChange={(location) => up({ location })} />
      </Panel>
      <Panel title="المواقع والآبار">
        {p.sites.map((s, i) => (
          <div key={i} className="a-line">
            <TextField label="اسم الموقع" value={s.name} onChange={(name) => up({ sites: edit(p.sites, i, { name }) })} />
            {en('sites', 'اسم الموقع', s.name, s.nameEn, (nameEn) => up({ sites: edit(p.sites, i, { nameEn }) }))}
            <TextField label="رقم البئر" value={s.code} onChange={(code) => up({ sites: edit(p.sites, i, { code }) })} />
            <IconBtn icon={Trash2} label={`حذف ${s.name}`} onClick={() => up({ sites: drop(p.sites, i) })} />
          </div>
        ))}
        <Btn small icon={Plus} onClick={() => up({ sites: [...p.sites, { name: '', ...blank('nameEn'), code: '' }] })}>
          أضف موقعًا
        </Btn>
      </Panel>
      <Panel title="قبل العمل وبعده">
        {p.beforeAfter.map((x, i) => (
          <div key={x.id} className="a-line is-top">
            <MediaField label="قبل" value={x.beforeId} onChange={(beforeId) => up({ beforeAfter: edit(p.beforeAfter, i, { beforeId }) })} />
            <MediaField label="بعد" value={x.afterId} onChange={(afterId) => up({ beforeAfter: edit(p.beforeAfter, i, { afterId }) })} />
            <TextField label="تعليق" value={x.caption} onChange={(caption) => up({ beforeAfter: edit(p.beforeAfter, i, { caption }) })} />
            {en('beforeAfter', 'التعليق', x.caption, x.captionEn, (captionEn) => up({ beforeAfter: edit(p.beforeAfter, i, { captionEn }) }))}
            <IconBtn icon={Trash2} label="حذف المقارنة" onClick={() => up({ beforeAfter: drop(p.beforeAfter, i) })} />
          </div>
        ))}
        <Btn small icon={Plus} onClick={() => up({ beforeAfter: [...p.beforeAfter, { id: uid(), beforeId: '', afterId: '', caption: '', ...blank('captionEn') }] })}>
          أضف مقارنة
        </Btn>
      </Panel>
      <Panel title="التقارير والتكلفة">
        <GalleryField kind="document" label="تقارير ومرفقات" value={p.reportIds} onChange={(reportIds) => up({ reportIds })} />
        <NumberField label="التكلفة بالدينار الليبي" min={0} value={p.cost} onChange={(cost) => up({ cost })} />
        <Toggle label="إظهار التكلفة للزوار" hint="فعّله فقط بعد الموافقة على نشر التكلفة." checked={p.costPublic} onChange={(costPublic) => up({ costPublic })} />
      </Panel>
    </>
  )
}

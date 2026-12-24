import { Copy } from 'lucide-react'
import { uid } from '../cms/format'
import type { BlockType, EnglishFields, Fields, Lang } from '../cms/types'
import { BlockEditor } from './BlockEditor'
import { AreaField, Btn, Empty, Panel, Tabs, TextField } from './ui'

/** Which language of the site a screen is editing. */
export function LangTabs({ value, onChange }: { value: Lang; onChange: (l: Lang) => void }) {
  return (
    <Tabs
      label="لغة الموقع"
      value={value}
      onChange={onChange}
      tabs={[
        ['ar', 'العربية'],
        ['en', 'الإنجليزية'],
      ]}
    />
  )
}

/** The frontend may go online before the server learns the English addresses. */
export function NoEnglishYet() {
  return (
    <Empty title="إدارة الإنجليزية غير متاحة بعد">
      <p>يحتاج الخادم إلى تحديث قبل تعديل النسخة الإنجليزية من هنا. إلى ذلك الحين تبقى الصفحة الإنجليزية كما هي.</p>
    </Empty>
  )
}

type TextKey = Exclude<keyof EnglishFields, 'blocks'>

/** The English copy of an item. It is saved, reviewed and published together with the Arabic one. */
export function EnglishForm({ f, set, allowed, disabled, errors }: { f: Fields; set: (e: EnglishFields) => void; allowed: BlockType[]; disabled: boolean; errors: Record<string, string> }) {
  const t = f.en!
  const p = f.project
  const edit = (x: Partial<EnglishFields>) => set({ ...t, ...x })
  const source = f.blocks.filter((b) => b.type !== 'gallery')
  /** Shows the Arabic under each field, so nobody has to switch tabs to translate. */
  const text = (k: TextKey, label: string, arabic: string, more: { area?: boolean; className?: string; hint?: string } = {}) => {
    // A field with no Arabic text has nothing to translate, but English already written stays reachable.
    if (!arabic.trim() && !t[k].trim() && k !== 'title' && k !== 'summary') return null
    const { area, hint, ...rest } = more
    const props = { label, value: t[k], onChange: (v: string) => edit({ [k]: v }), error: errors[`en.${k}`], hint: hint ?? (arabic.trim() ? `بالعربية: ${arabic.length > 160 ? `${arabic.slice(0, 160)}…` : arabic}` : undefined), ...rest }
    return area ? <AreaField {...props} /> : <TextField {...props} />
  }
  return (
    <div className="is-en">
      <Panel>
        {text('title', 'العنوان بالإنجليزية', f.title, { className: 'a-title' })}
        {text('subtitle', 'العنوان الفرعي بالإنجليزية', f.subtitle)}
        {text('summary', 'الملخص بالإنجليزية', f.summary, { area: true })}
        {text('source', 'المصدر بالإنجليزية', f.news?.source ?? '')}
      </Panel>
      {p && [p.kind, p.city, p.location.name, p.supervisor, p.implementer, p.objectives, t.kind, t.city, t.place, t.supervisor, t.implementer, t.objectives].some((x) => x.trim()) ? (
        <Panel title="بيانات المشروع بالإنجليزية">
          <div className="a-grid">
            {text('kind', 'نوع العمل', p.kind)}
            {text('city', 'المدينة أو البلدية', p.city)}
            {text('place', 'اسم الموقع', p.location.name)}
            {text('supervisor', 'الجهة المشرفة', p.supervisor)}
            {text('implementer', 'الجهة المنفذة', p.implementer)}
          </div>
          {text('objectives', 'أهداف المشروع', p.objectives, { area: true })}
          <p className="a-field-hint">المراحل والمواقع والتحديثات والتعليقات تُكتب بالإنجليزية بجانب العربية في «بيانات المشروع».</p>
        </Panel>
      ) : null}
      {errors['en.blocks'] ? (
        <p className="a-field-error" role="alert">
          {errors['en.blocks']}
        </p>
      ) : null}
      {!t.blocks.length && source.length ? (
        <Btn small icon={Copy} disabled={disabled} onClick={() => edit({ blocks: source.map((b) => ({ ...structuredClone(b), id: uid() })) })}>
          انسخ المحتوى العربي لترجمته
        </Btn>
      ) : null}
      <BlockEditor blocks={t.blocks} onChange={(blocks) => edit({ blocks })} allowed={allowed} disabled={disabled} />
      <p className="a-field-hint">الصورة الرئيسية ومعارض الصور والأرقام والتواريخ تُؤخذ من النسخة العربية.</p>
      <Panel title="اختياري">
        {text('author', 'الكاتب بالإنجليزية', f.author, { hint: 'اتركه فارغًا لإخفائه من الصفحة الإنجليزية.' })}
        {text('organization', 'الجهة بالإنجليزية', f.organization)}
        <TextField label="العنوان في محركات البحث" value={t.seoTitle} placeholder={t.title} onChange={(seoTitle) => edit({ seoTitle })} />
        <AreaField label="الوصف في محركات البحث" rows={2} value={t.seoDescription} placeholder={t.summary} onChange={(seoDescription) => edit({ seoDescription })} />
      </Panel>
    </div>
  )
}

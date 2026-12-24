import { useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { api } from '../../cms/api'
import { ENGLISH_SETTINGS, SETTINGS_TEXT } from '../../cms/english'
import { setQuery, toApiError, useQuery, useRoute } from '../../cms/hooks'
import type { ApiError } from '../../cms/http'
import { IS_DEMO } from '../../cms/http'
import { BLOCK, BLOCK_TYPES, CONTENT_TYPES, TYPE } from '../../cms/labels'
import type { Settings, SettingsText } from '../../cms/types'
import { useAdmin } from '../ctx'
import { MediaField } from '../Media'
import { AreaField, Badge, Btn, Empty, Failed, Head, IconBtn, NumberField, Panel, SelectField, Skeleton, Tabs, TextField, Toggle } from '../ui'

type Tab = 'general' | 'contact' | 'seo' | 'editor' | 'notify' | 'redirects' | 'system'
const TABS: [Tab, string][] = [
  ['general', 'عام'],
  ['contact', 'التواصل'],
  ['seo', 'محركات البحث'],
  ['editor', 'المحرر والمراجعة'],
  ['notify', 'الإشعارات والربط'],
  ['redirects', 'تحويل الروابط'],
  ['system', 'الصيانة والنسخ'],
]

function Redirects({ mayEdit }: { mayEdit: boolean }) {
  const { toast } = useAdmin()
  const { data, error, reload } = useQuery(api.settings.redirects, 'redirects')
  const [v, setV] = useState({ from: '', to: '', permanent: true })
  const [bad, setBad] = useState<ApiError>()
  const add = async () => {
    try {
      await api.settings.addRedirect(v)
      setV({ from: '', to: '', permanent: true })
      setBad(undefined)
      toast('أُضيف التحويل')
      void reload()
    } catch (e) {
      setBad(toApiError(e))
    }
  }
  return (
    <>
      <p className="a-soft">عندما يتغيّر رابط صفحة، ينقل التحويل زوار الرابط القديم إلى الجديد. اكتب الجزء الذي يلي <bdi dir="ltr">/pages/#</bdi> من الرابط، مثل <bdi dir="ltr">/news/old-title</bdi>. ويمكن أن يكون الجديد رابطًا كاملًا يبدأ بـ <bdi dir="ltr">https://</bdi>.</p>
      {mayEdit ? (
        <Panel title="تحويل جديد">
          <div className="a-grid">
            <TextField label="المسار القديم" dir="ltr" placeholder="/news/old-title" value={v.from} onChange={(from) => setV({ ...v, from })} error={bad?.fields.from} />
            <TextField label="المسار الجديد" dir="ltr" placeholder="/news/new-title" value={v.to} onChange={(to) => setV({ ...v, to })} error={bad?.fields.to} />
          </div>
          <Toggle label="تحويل دائم" hint="أوقفه إن كان النقل مؤقتًا." checked={v.permanent} onChange={(permanent) => setV({ ...v, permanent })} />
          <Btn icon={Plus} onClick={add}>
            أضف التحويل
          </Btn>
        </Panel>
      ) : null}
      <Panel flush>
        {error ? (
          <Failed error={error} retry={reload} />
        ) : !data ? (
          <Skeleton rows={2} />
        ) : data.length ? (
          <ul className="a-rows">
            {data.map((r) => (
              <li key={r.id}>
                <div>
                  <strong>
                    <bdi>{r.from}</bdi> إلى <bdi>{r.to}</bdi>
                  </strong>
                  <small>{r.permanent ? 'دائم' : 'مؤقت'}</small>
                </div>
                {mayEdit ? (
                  <IconBtn
                    icon={Trash2}
                    label={`حذف تحويل ${r.from}`}
                    onClick={async () => {
                      try {
                        await api.settings.removeRedirect(r.id)
                        void reload()
                      } catch (e) {
                        toast(toApiError(e).message, 'bad')
                      }
                    }}
                  />
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="لا توجد تحويلات" />
        )}
      </Panel>
    </>
  )
}

function Backups() {
  const { ask } = useAdmin()
  const reset = async () => {
    if (!(await ask({ title: 'إعادة ضبط البيانات التجريبية؟', body: 'ستُحذف كل تعديلاتك في هذا المتصفح.', confirm: 'أعد الضبط', danger: true }))) return
    ;(await import('../../cms/mock')).resetDemo()
    window.location.reload()
  }
  return (
    <>
      <Panel title="النسخ الاحتياطي">
        <p className="a-soft">تتولى استضافة قاعدة البيانات إنشاء النسخ واستعادتها، ولا تُدار من هذه اللوحة.</p>
      </Panel>
      {IS_DEMO ? (
        <Panel title="الوضع التجريبي">
          <p className="a-soft">أعد البيانات إلى حالتها الأولى لبدء تجربة جديدة.</p>
          <Btn tone="danger" onClick={reset}>
            أعد ضبط البيانات التجريبية
          </Btn>
        </Panel>
      ) : null}
    </>
  )
}

export function SettingsScreen() {
  const { can, toast, refreshShared } = useAdmin()
  const tab = (useRoute().query.get('tab') || 'general') as Tab
  const { data, error, reload, setData } = useQuery(api.settings.get, 'settings')
  const [draft, setDraft] = useState<Partial<Settings>>({})
  const [draftEn, setDraftEn] = useState<Partial<SettingsText>>({})
  const [bad, setBad] = useState<ApiError>()
  const [busy, setBusy] = useState(false)
  if (error) return <Failed error={error} retry={reload} />
  if (!data) return <Skeleton rows={6} />
  const s = { ...data, ...draft }
  const mayEdit = can('settings', 'edit')
  const set = (x: Partial<Settings>) => setDraft({ ...draft, ...x })
  const dirty = Object.keys(draft).length + Object.keys(draftEn).length > 0
  const both = !!data.en && s.language === 'ar-en'
  /** What the English page shows now: what staff wrote, or the text built into it. */
  const enNow = (k: keyof SettingsText) => draftEn[k] ?? (data.en?.[k] || (s[k].trim() ? ENGLISH_SETTINGS[k] : ''))
  const reset = () => {
    setDraft({})
    setDraftEn({})
    setBad(undefined)
  }
  const save = async () => {
    setBusy(true)
    try {
      // Changing the Arabic also confirms the English next to it.
      const en = both ? Object.fromEntries(SETTINGS_TEXT.filter((k) => k in draft || k in draftEn).map((k) => [k, enNow(k)])) : {}
      setData(await api.settings.save({ ...draft, ...(Object.keys(en).length ? { en } : {}) }))
      reset()
      refreshShared()
      toast('حُفظت الإعدادات')
    } catch (e) {
      const x = toApiError(e)
      setBad(x)
      toast(x.message, 'bad')
    } finally {
      setBusy(false)
    }
  }
  const text = (k: 'siteName' | 'email' | 'phone' | 'address' | 'hours' | 'facebook' | 'youtube' | 'x' | 'rights' | 'seoTitle', label: string, more: { dir?: 'ltr'; hint?: string; type?: string } = {}) => (
    <TextField label={label} value={s[k]} onChange={(v) => set({ [k]: v })} error={bad?.fields[k]} {...more} />
  )
  const english = (k: keyof SettingsText, label: string, area?: boolean) => {
    if (!both) return null
    const props = { label: `${label} بالإنجليزية`, dir: 'ltr', lang: 'en', value: enNow(k), onChange: (v: string) => setDraftEn({ ...draftEn, [k]: v }), error: bad?.fields[`en.${k}`] } as const
    return area ? <AreaField rows={2} {...props} /> : <TextField {...props} />
  }
  return (
    <>
      <Head title="الإعدادات">
        {dirty ? <Btn onClick={reset}>تراجع</Btn> : null}
        {mayEdit ? (
          <Btn tone="main" busy={busy} disabled={!dirty} onClick={save}>
            احفظ الإعدادات
          </Btn>
        ) : null}
      </Head>
      <Tabs label="أقسام الإعدادات" value={tab} onChange={(t) => setQuery({ tab: t })} tabs={TABS} />
      {tab === 'redirects' ? <Redirects mayEdit={mayEdit} /> : null}
      <fieldset disabled={!mayEdit} className="a-plain">
        {tab === 'general' ? (
          <Panel>
            {text('siteName', 'اسم الموقع')}
            {english('siteName', 'اسم الموقع')}
            <AreaField label="وصف الموقع" value={s.siteDescription} onChange={(siteDescription) => set({ siteDescription })} />
            {english('siteDescription', 'وصف الموقع', true)}
            <div className="a-grid">
              <MediaField label="الشعار" hint="PNG بخلفية شفافة. يُستخدم الشعار الحالي إن تُرك فارغًا." value={s.logoId} onChange={(logoId) => set({ logoId })} />
              <MediaField label="أيقونة المتصفح" hint="مربعة، 64×64 على الأقل." value={s.faviconId} onChange={(faviconId) => set({ faviconId })} />
            </div>
            <SelectField
              label="لغات الموقع"
              value={s.language}
              onChange={(v) => set({ language: v as Settings['language'] })}
              options={[
                ['ar-en', 'العربية والإنجليزية'],
                ['ar', 'العربية فقط'],
              ]}
              hint="مع اللغتين، يلزم لكل نص عربي نص إنجليزي قبل النشر."
            />
            {text('rights', 'نص الحقوق في التذييل')}
            {english('rights', 'نص الحقوق')}
            <p className="a-soft">كل المواعيد بتوقيت طرابلس (Africa/Tripoli).</p>
          </Panel>
        ) : null}
        {tab === 'contact' ? (
          <>
            <Panel>
              <div className="a-grid">
                {text('email', 'البريد الإلكتروني', { dir: 'ltr', type: 'email' })}
                {text('phone', 'الهاتف', { dir: 'ltr', type: 'tel' })}
                {text('address', 'العنوان')}
                {english('address', 'العنوان')}
                {text('hours', 'أوقات العمل', { hint: 'لا تظهر للزوار إن تُركت فارغة.' })}
                {english('hours', 'أوقات العمل')}
                <NumberField label="خط العرض للمقر" step="any" value={s.mapLat} onChange={(mapLat) => set({ mapLat })} />
                <NumberField label="خط الطول للمقر" step="any" value={s.mapLng} onChange={(mapLng) => set({ mapLng })} />
              </div>
            </Panel>
            <Panel title="حسابات التواصل الاجتماعي">
              <div className="a-grid">
                {text('facebook', 'فيسبوك', { dir: 'ltr', type: 'url' })}
                {text('youtube', 'يوتيوب', { dir: 'ltr', type: 'url' })}
                {text('x', 'إكس', { dir: 'ltr', type: 'url' })}
              </div>
              <AreaField label="نص المتابعة في التذييل" rows={2} value={s.followNote} onChange={(followNote) => set({ followNote })} />
              {english('followNote', 'نص المتابعة', true)}
            </Panel>
          </>
        ) : null}
        {tab === 'seo' ? (
          <Panel>
            {text('seoTitle', 'العنوان الافتراضي')}
            {english('seoTitle', 'العنوان الافتراضي')}
            <AreaField label="الوصف الافتراضي" value={s.seoDescription} onChange={(seoDescription) => set({ seoDescription })} />
            {english('seoDescription', 'الوصف الافتراضي', true)}
            <Toggle label="السماح لمحركات البحث بفهرسة الموقع" checked={s.indexing} onChange={(indexing) => set({ indexing })} />
          </Panel>
        ) : null}
        {tab === 'editor' ? (
          <>
            <Panel title="المراجعة والأمان">
              <Toggle label="لا يعتمد المحتوى كاتبُه" hint="يشترط أن ينشر المحتوى شخص آخر غير من أرسله." checked={s.separateApprover} onChange={(separateApprover) => set({ separateApprover })} />
              <Toggle label="إلزام الجميع بالدخول بخطوتين" hint="يصل رمز إلى بريد كل مستخدم عند كل دخول. الحسابات الجديدة تتحقق من بريدها في أول دخول دائمًا." checked={s.requireTwoFactor} onChange={(requireTwoFactor) => set({ requireTwoFactor })} />
            </Panel>
            <Panel title="المقاطع المتاحة لكل نوع">
              {CONTENT_TYPES.map((t) => (
                <div key={t} className="a-field" role="group" aria-label={TYPE[t].many}>
                  <span className="a-label">{TYPE[t].many}</span>
                  <div className="a-chips">
                    {BLOCK_TYPES.map((b) => (
                      <label key={b}>
                        <input
                          type="checkbox"
                          checked={s.allowedBlocks[t].includes(b)}
                          onChange={(e) => set({ allowedBlocks: { ...s.allowedBlocks, [t]: BLOCK_TYPES.filter((x) => (x === b ? e.target.checked : s.allowedBlocks[t].includes(x))) } })}
                        />
                        <span>{BLOCK[b]}</span>
                      </label>
                    ))}
                  </div>
                </div>
              ))}
            </Panel>
          </>
        ) : null}
        {tab === 'notify' ? (
          <>
            <Panel title="الإشعارات بالبريد">
              <Toggle label="عند إرسال محتوى إلى المراجعة أو إعادته" checked={s.notifyReview} onChange={(notifyReview) => set({ notifyReview })} />
              <Toggle label="عند وصول رسالة أو شكوى" checked={s.notifyMessages} onChange={(notifyMessages) => set({ notifyMessages })} />
              <dl className="a-meta">
                <dt>البريد المرسِل</dt>
                <dd>{s.mailFrom ? <bdi>{s.mailFrom}</bdi> : 'غير مضبوط'}</dd>
                <dt>خادم البريد</dt>
                <dd>{s.mailHost ? <bdi>{s.mailHost}</bdi> : 'غير مضبوط'}</dd>
              </dl>
              <p className="a-soft">يضبط المسؤول التقني بيانات البريد على الخادم، ولا تُعدّل من هنا.</p>
            </Panel>
            <Panel title="إحصاءات الزيارات" action={<Badge tone={s.analyticsConnected ? 'ok' : 'mute'}>{s.analyticsConnected ? 'مربوطة' : 'غير مربوطة'}</Badge>}>
              <p className="a-soft">يُربط المصدر على الخادم. تبقى الأرقام مخفية في اللوحة إلى أن يكتمل الربط.</p>
            </Panel>
          </>
        ) : null}
        {tab === 'system' ? (
          <Panel title="وضع الصيانة">
            <Toggle label="إغلاق الموقع مؤقتًا أمام الزوار" hint="تبقى اللوحة متاحة للموظفين." checked={s.maintenance} onChange={(maintenance) => set({ maintenance })} />
            <AreaField label="الرسالة التي يراها الزائر" rows={2} value={s.maintenanceMessage} onChange={(maintenanceMessage) => set({ maintenanceMessage })} />
            {english('maintenanceMessage', 'رسالة الصيانة', true)}
          </Panel>
        ) : null}
      </fieldset>
      {tab === 'system' ? <Backups /> : null}
    </>
  )
}

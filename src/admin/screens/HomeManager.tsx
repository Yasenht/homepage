import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ArrowDown, ArrowUp, ChevronDown, Eye, Plus, Trash2 } from 'lucide-react'
import { api } from '../../cms/api'
import { knowsPages } from '../../cms/branches'
import { englishHome, isBlankHome } from '../../cms/english'
import { fmtAgo, safeHref, uid } from '../../cms/format'
import { toApiError, useQuery } from '../../cms/hooks'
import { HOME_SECTION } from '../../cms/labels'
import type { Branch, ContentItem, HomeConfig, HomeEntry, HomeSection, HomeSectionId, HomeState, Lang } from '../../cms/types'
import { useAdmin } from '../ctx'
import { LangTabs, NoEnglishYet } from '../English'
import { GalleryField, MediaField } from '../Media'
import { Preview } from '../Preview'
import { AreaField, Badge, Btn, Dialog, Empty, Failed, Head, IconBtn, move, NumberField, Panel, SearchField, Skeleton, TextField, Toggle } from '../ui'

const ENTRY: Partial<Record<HomeSectionId, { add: string; title: string; body: string; extra: string; media?: boolean; hint?: string }>> = {
  about: { add: 'أضف بندًا', title: 'العنوان', body: 'النص', extra: '' },
  services: { add: 'أضف خدمة', title: 'اسم الخدمة', body: 'الوصف', extra: 'وسوم تفصل بينها فاصلة' },
  process: { add: 'أضف خطوة', title: 'الخطوة', body: 'الوصف', extra: 'مثال من الأعمال' },
  quicklinks: { add: 'أضف رابطًا', title: 'النص', body: 'وصف قصير', extra: 'الرابط' },
  stats: { add: 'أضف رقمًا', title: 'الرقم', body: 'ما يقيسه', extra: 'المصدر وتاريخه', hint: 'أضف فقط الأرقام المعتمدة من الجهاز، واذكر مصدرها.' },
  partners: { add: 'أضف شريكًا', title: 'اسم الجهة', body: '', extra: 'رابط موقعها', media: true, hint: 'أضف الجهات بعد موافقتها على استخدام شعارها.' },
}

function ItemPicker({ type, lang, chosen, onClose, onChoose }: { type: 'news' | 'projects'; lang: Lang; chosen: string[]; onClose: () => void; onChoose: (ids: string[]) => void }) {
  const [ids, setIds] = useState(chosen)
  const [search, setSearch] = useState('')
  const { data, error, reload } = useQuery(() => api.public.list(type, { search, limit: 30, lang: lang === 'en' ? lang : undefined }), search)
  return (
    <Dialog
      title={type === 'news' ? 'اختر الأخبار' : 'اختر المشاريع'}
      onClose={onClose}
      foot={
        <>
          <Btn
            tone="main"
            onClick={() => {
              onChoose(ids)
              onClose()
            }}
          >
            استخدم المحدد
          </Btn>
          <Btn onClick={onClose}>إلغاء</Btn>
        </>
      }
    >
      <SearchField label="ابحث في المنشور" value={search} onChange={setSearch} />
      {error ? (
        <Failed error={error} retry={reload} />
      ) : !data ? (
        <Skeleton rows={4} />
      ) : data.results.length ? (
        <div className="a-checks">
          {data.results.map((x) => (
            <label key={x.id}>
              <input type="checkbox" checked={ids.includes(x.id)} onChange={(e) => setIds(e.target.checked ? [...ids, x.id] : ids.filter((y) => y !== x.id))} />
              {(lang === 'en' && x.fields.en?.title) || x.fields.title}
            </label>
          ))}
        </div>
      ) : (
        <Empty title="لا توجد نتائج">{lang === 'en' ? <p>تظهر هنا العناصر المنشورة التي لها عنوان بالإنجليزية.</p> : null}</Empty>
      )}
    </Dialog>
  )
}

function Source({ s, lang, set, titles, disabled }: { s: HomeSection; lang: Lang; set: (x: Partial<HomeSection>) => void; titles: Map<string, ContentItem>; disabled: boolean }) {
  const [pick, setPick] = useState(false)
  const type = s.id as 'news' | 'projects'
  return (
    <>
      <fieldset className="a-radios">
        <legend>طريقة الاختيار</legend>
        <label>
          <input type="radio" name={`${s.id}-mode`} checked={s.mode === 'auto'} onChange={() => set({ mode: 'auto' })} />
          أحدث ما نُشر تلقائيًا
        </label>
        <label>
          <input type="radio" name={`${s.id}-mode`} checked={s.mode === 'manual'} onChange={() => set({ mode: 'manual' })} />
          أختار العناصر وترتيبها
        </label>
      </fieldset>
      {type === 'projects' && s.mode === 'auto' ? <p className="a-field-hint">إلى أن تنشر أول مشروع من اللوحة، تبقى المشاريع المكتوبة أصلًا في الصفحة. بعده تظهر مشاريع اللوحة وحدها.</p> : null}
      {type === 'news' && s.mode === 'auto' ? <p className="a-field-hint">تظهر الأخبار والمنشورات معًا، والأحدث أولًا.</p> : null}
      {s.mode === 'auto' ? (
        <NumberField label="عدد العناصر" min={1} max={12} value={s.count} onChange={(v) => set({ count: Math.min(12, Math.max(1, v ?? 1)) })} />
      ) : (
        <>
          <ol className="a-order">
            {s.itemIds.map((id, i) => {
              const it = titles.get(id)
              const english = lang === 'en' && !!it?.live
              return (
                <li key={id}>
                  <span>
                    {(english && it?.live?.en?.title) || (it?.live?.title ?? it?.fields.title ?? 'عنصر محذوف')}
                    {!it?.live ? <Badge tone="warn">غير منشور، ولن يظهر</Badge> : null}
                    {english && !it?.live?.en?.title.trim() ? <Badge tone="warn">بلا نسخة إنجليزية، ولن يظهر</Badge> : null}
                  </span>
                  <IconBtn icon={ArrowUp} label="نقل إلى أعلى" disabled={i === 0} onClick={() => set({ itemIds: move(s.itemIds, i, i - 1) })} />
                  <IconBtn icon={ArrowDown} label="نقل إلى أسفل" disabled={i === s.itemIds.length - 1} onClick={() => set({ itemIds: move(s.itemIds, i, i + 1) })} />
                  <IconBtn icon={Trash2} label="إزالة من القسم" onClick={() => set({ itemIds: s.itemIds.filter((x) => x !== id) })} />
                </li>
              )
            })}
          </ol>
          <Btn small icon={Plus} disabled={disabled} onClick={() => setPick(true)}>
            اختر العناصر
          </Btn>
        </>
      )}
      {pick ? <ItemPicker type={type} lang={lang} chosen={s.itemIds} onClose={() => setPick(false)} onChoose={(itemIds) => set({ itemIds })} /> : null}
    </>
  )
}

/** What the page of a service adds to its line on the homepage. */
function ServicePageFields({ e, en, branches, edit }: { e: HomeEntry; en: boolean; branches: Branch[]; edit: (x: Partial<HomeEntry>) => void }) {
  const chosen = e.branchIds ?? []
  return (
    <details className="a-more">
      <summary>صفحة الخدمة: الشرح والصور والمواقع</summary>
      <AreaField label="الشرح الكامل" rows={6} value={e.details ?? ''} onChange={(details) => edit({ details })} hint="يظهر في صفحة الخدمة تحت الوصف. سطر فارغ يبدأ فقرة جديدة." />
      <GalleryField label="صور الخدمة" value={e.mediaIds ?? []} onChange={(mediaIds) => edit({ mediaIds })} />
      {en ? <p className="a-field-hint">اختر الصور والمواقع هنا أيضًا، فالصفحة الإنجليزية تُحفظ وحدها.</p> : null}
      {branches.length ? (
        <fieldset className="a-checks">
          <legend>أين تُقدَّم</legend>
          {branches.map((b) => (
            <label key={b.id}>
              <input type="checkbox" checked={chosen.includes(b.id)} onChange={(x) => edit({ branchIds: x.target.checked ? [...chosen, b.id] : chosen.filter((y) => y !== b.id) })} />
              {b.name}
              {b.visible ? null : <Badge>مخفي</Badge>}
            </label>
          ))}
        </fieldset>
      ) : (
        <p className="a-field-hint">أضف «مواقع الخدمات» أولًا لتحدد هنا أين تُقدَّم هذه الخدمة.</p>
      )}
    </details>
  )
}

const NO_PAGE = { details: '', mediaIds: [], branchIds: [] }

function Entries({ s, en, pages, branches, set }: { s: HomeSection; en: boolean; pages: boolean; branches: Branch[]; set: (x: Partial<HomeSection>) => void }) {
  const c = ENTRY[s.id]
  if (!c) return null
  const edit = (i: number, x: Partial<HomeEntry>) => set({ entries: s.entries.map((e, k) => (k === i ? { ...e, ...x } : e)) })
  const link = s.id === 'quicklinks' || s.id === 'partners'
  return (
    <>
      {c.hint ? <p className="a-field-hint">{c.hint}</p> : null}
      {s.entries.map((e, i) => (
        <div key={e.id} className="a-entry">
          <div className="a-entry-tools">
            <IconBtn icon={ArrowUp} label="نقل إلى أعلى" disabled={i === 0} onClick={() => set({ entries: move(s.entries, i, i - 1) })} />
            <IconBtn icon={ArrowDown} label="نقل إلى أسفل" disabled={i === s.entries.length - 1} onClick={() => set({ entries: move(s.entries, i, i + 1) })} />
            <IconBtn icon={Trash2} label={`حذف ${e.title}`} onClick={() => set({ entries: s.entries.filter((x) => x.id !== e.id) })} />
          </div>
          <TextField label={c.title} value={e.title} onChange={(title) => edit(i, { title })} />
          {c.body ? <AreaField label={c.body} rows={2} value={e.body} onChange={(body) => edit(i, { body })} /> : null}
          {c.extra ? (
            <TextField
              label={c.extra}
              dir={link ? 'ltr' : undefined}
              value={e.extra}
              onChange={(extra) => edit(i, { extra })}
              error={link && e.extra && !safeHref(e.extra) ? 'يبدأ الرابط بـ https أو / أو #.' : undefined}
            />
          ) : null}
          {pages && s.id === 'services' ? <ServicePageFields e={e} en={en} branches={branches} edit={(x) => edit(i, x)} /> : null}
          {c.media ? <MediaField label="الشعار" value={e.mediaId} onChange={(mediaId) => edit(i, { mediaId })} /> : null}
        </div>
      ))}
      <Btn small icon={Plus} onClick={() => set({ entries: [...s.entries, { id: uid(), title: '', body: '', extra: '', mediaId: '', ...(pages ? NO_PAGE : {}) }] })}>
        {c.add}
      </Btn>
    </>
  )
}

const withKeys = (h: HomeConfig, pages: boolean): HomeConfig => (pages ? { ...h, sections: h.sections.map((s) => ({ ...s, entries: s.entries.map((e) => ({ ...e, ...NO_PAGE })) })) } : h)

function emptyNote(s: HomeSection) {
  if (s.id === 'projects' || s.id === 'news') return s.mode === 'manual' && !s.itemIds.length
  return !s.entries.length
}

export function HomeManager() {
  const { ask } = useAdmin()
  const [lang, setLang] = useState<Lang>('ar')
  const unsaved = useRef(false)
  const change = async (l: Lang) => {
    if (l === lang) return
    if (unsaved.current && !(await ask({ title: 'الانتقال دون حفظ؟', body: 'ستفقد تعديلاتك التي لم تُحفظ في هذه الصفحة.', confirm: 'انتقل', danger: true }))) return
    unsaved.current = false
    setLang(l)
  }
  return <Loader key={lang} lang={lang} tabs={<LangTabs value={lang} onChange={change} />} unsaved={unsaved} toEnglish={() => void change('en')} />
}

interface Side {
  lang: Lang
  tabs: ReactNode
  /** Tells the language switch whether leaving loses work. */
  unsaved: RefObject<boolean>
  toEnglish: () => void
}

function Loader(side: Side) {
  const { data, error, reload } = useQuery(async () => {
    const [state, arabic, branches, news, projects] = await Promise.all([
      api.home.get(side.lang),
      side.lang === 'en' ? api.home.get('ar').catch(() => null) : null,
      api.public.branches().catch(() => []),
      api.content.list('news', { limit: 100 }).catch(() => ({ results: [] as ContentItem[] })),
      api.content.list('projects', { limit: 100 }).catch(() => ({ results: [] as ContentItem[] })),
    ])
    // The English side may still be empty; the Arabic one always has entries to tell by.
    return { state, branches, pages: knowsPages((arabic ?? state).draft.sections.flatMap((s) => s.entries)), titles: new Map([...news.results, ...projects.results].map((x) => [x.id, x])) }
  }, 'home')
  if (error || !data)
    return (
      <>
        <Head title="الصفحة الرئيسية" />
        {side.tabs}
        {!error ? <Skeleton rows={8} /> : side.lang === 'en' && error.status === 404 ? <NoEnglishYet /> : <Failed error={error} retry={reload} />}
      </>
    )
  return <Manager key={data.state.version} first={data.state} titles={data.titles} branches={data.branches} pages={data.pages} reload={reload} {...side} />
}

function Manager({ first, titles, branches, pages, reload, lang, tabs, unsaved, toEnglish }: { first: HomeState; titles: Map<string, ContentItem>; branches: Branch[]; pages: boolean; reload: () => void } & Side) {
  const en = lang === 'en'
  const { can, nameOf, toast, ask, english } = useAdmin()
  const [state, setState] = useState(first)
  // The first time, staff start from the text visitors already read on the English page.
  const [start] = useState(() => (en && isBlankHome(first.draft) ? withKeys(englishHome(), pages) : first.draft))
  const [d, setD] = useState(start)
  const [open, setOpen] = useState<string>()
  const [preview, setPreview] = useState(false)
  const [busy, setBusy] = useState(false)
  const said = useRef<HTMLParagraphElement>(null)
  const mayEdit = can('home', 'edit')
  const dirty = JSON.stringify(d) !== JSON.stringify(state.draft)
  const never = en && isBlankHome(state.live)
  useEffect(() => {
    unsaved.current = dirty && d !== start
  }, [dirty, d, start, unsaved])
  const hero = (x: Partial<HomeConfig['hero']>) => setD({ ...d, hero: { ...d.hero, ...x } })
  const section = (id: string, x: Partial<HomeSection>) => setD({ ...d, sections: d.sections.map((s) => (s.id === id ? { ...s, ...x } : s)) })
  const reorder = (i: number, to: number) => {
    setD({ ...d, sections: move(d.sections, i, to) })
    if (said.current) said.current.textContent = `أصبح قسم ${HOME_SECTION[d.sections[i].id]} في الترتيب ${to + 1}`
  }
  const save = async () => {
    if (!dirty) return state
    const out = await api.home.save(lang, d, state.version)
    setState(out)
    return out
  }
  const guard = async (fn: () => Promise<void>) => {
    setBusy(true)
    try {
      await fn()
    } catch (e) {
      const x = toApiError(e)
      toast(x.message, 'bad')
      if (x.status === 409 && (await ask({ title: 'هناك نسخة أحدث', body: `${x.message} تحميلها يلغي تعديلاتك غير المحفوظة.`, confirm: 'حمّل الأحدث' }))) reload()
    } finally {
      setBusy(false)
    }
  }
  const publish = () =>
    guard(async () => {
      if (!(await ask({ title: en ? 'نشر الصفحة الإنجليزية؟' : 'نشر الصفحة الرئيسية؟', body: 'سيرى الزوار هذا الترتيب والنصوص فورًا.', confirm: 'انشر' }))) return
      const s = await save()
      setState(await api.home.publish(lang, s.version))
      toast(en ? 'نُشرت الصفحة الإنجليزية' : 'نُشرت الصفحة الرئيسية')
      if (!en && english && (await ask({ title: 'حدّث الإنجليزية أيضًا', body: 'ما غيّرته هنا لا ينتقل إلى الصفحة الإنجليزية وحده. اكتب مقابله وانشره.', confirm: 'افتح الإنجليزية' }))) {
        unsaved.current = false
        toEnglish()
      }
    })
  const discard = () =>
    guard(async () => {
      if (!(await ask({ title: 'التراجع عن كل التعديلات؟', body: 'ستعود المسودة إلى ما يراه الزوار الآن.', confirm: 'تراجع', danger: true }))) return
      await api.home.discard(lang, state.version)
      reload()
    })

  return (
    <>
      <Head title="الصفحة الرئيسية" lead={never && d === start ? 'هذه نصوص الصفحة الإنجليزية الحالية. عدّلها ثم انشرها لتصبح إدارتها من هنا.' : dirty ? 'لديك تعديلات لم تُحفظ.' : state.dirty ? `مسودة لم تُنشر، عدّلها ${nameOf(state.updatedBy)} ${fmtAgo(state.updatedAt)}.` : 'المسودة مطابقة لما يراه الزوار.'}>
        <Btn
          icon={Eye}
          onClick={() =>
            guard(async () => {
              if (mayEdit) await save()
              setPreview(true)
            })
          }
        >
          معاينة
        </Btn>
        {mayEdit ? (
          <Btn busy={busy} disabled={!dirty} onClick={() => guard(async () => void ((await save()) && toast('حُفظت المسودة')))}>
            احفظ المسودة
          </Btn>
        ) : null}
        {mayEdit && !never && (state.dirty || dirty) ? (
          <Btn tone="quiet" onClick={discard}>
            تراجع
          </Btn>
        ) : null}
        {can('home', 'publish') ? (
          <Btn tone="main" busy={busy} disabled={!dirty && !state.dirty} onClick={publish}>
            انشر
          </Btn>
        ) : null}
      </Head>
      <p className="sr-only" role="status" ref={said} />
      {tabs}
      <fieldset disabled={!mayEdit} className={`a-plain${en ? ' is-en' : ''}`}>
        <Panel title="واجهة الصفحة">
          <div className="a-grid is-3">
            <TextField label="بداية العنوان" value={d.hero.titleBefore} onChange={(titleBefore) => hero({ titleBefore })} />
            <TextField label="الكلمة الملوّنة" value={d.hero.titleAccent} onChange={(titleAccent) => hero({ titleAccent })} />
            <TextField label="نهاية العنوان" value={d.hero.titleAfter} onChange={(titleAfter) => hero({ titleAfter })} />
          </div>
          <AreaField label="النص التعريفي" value={d.hero.lead} onChange={(lead) => hero({ lead })} />
          <div className="a-grid">
            <TextField label="نص الزر الرئيسي" value={d.hero.primaryLabel} onChange={(primaryLabel) => hero({ primaryLabel })} />
            <TextField label="رابطه" dir="ltr" value={d.hero.primaryHref} onChange={(primaryHref) => hero({ primaryHref })} error={safeHref(d.hero.primaryHref) ? undefined : 'يبدأ الرابط بـ https أو / أو #.'} />
            <TextField label="نص الرابط الثاني" value={d.hero.secondaryLabel} onChange={(secondaryLabel) => hero({ secondaryLabel })} />
            <TextField label="رابطه" dir="ltr" value={d.hero.secondaryHref} onChange={(secondaryHref) => hero({ secondaryHref })} error={safeHref(d.hero.secondaryHref) ? undefined : 'يبدأ الرابط بـ https أو / أو #.'} />
          </div>
          <TextField label="مواقع العمل، تفصل بينها فاصلة" value={d.hero.places.join(en ? ', ' : '، ')} onChange={(v) => hero({ places: v.split(/[،,]\s*/) })} onBlur={() => hero({ places: d.hero.places.map((x) => x.trim()).filter(Boolean) })} />
          <div className="a-grid is-3">
            <MediaField label="الصورة الطولية" value={d.hero.workerId} onChange={(workerId) => hero({ workerId })} />
            <MediaField label="الصورة المربعة" value={d.hero.waterId} onChange={(waterId) => hero({ waterId })} />
            <MediaField label="الصورة العرضية" value={d.hero.rigId} onChange={(rigId) => hero({ rigId })} />
          </div>
        </Panel>

        <h2 className="a-h2">أقسام الصفحة</h2>
        <p className="a-soft">الترتيب هنا هو الترتيب على الموقع. القسم الفارغ لا يظهر للزوار حتى لو كان مفعّلًا.</p>
        <ol className="a-sections">
          {d.sections.map((s, i) => {
            const on = open === s.id
            return (
              <li key={s.id} className={s.visible ? '' : 'is-off'}>
                <header>
                  <button type="button" className="a-expand" aria-expanded={on} onClick={() => setOpen(on ? undefined : s.id)}>
                    <ChevronDown size={18} aria-hidden="true" />
                    <strong>{HOME_SECTION[s.id]}</strong>
                    {s.visible && emptyNote(s) ? <Badge tone="warn">فارغ، ولن يظهر</Badge> : null}
                  </button>
                  <Toggle label="ظاهر" checked={s.visible} onChange={(visible) => section(s.id, { visible })} />
                  <IconBtn icon={ArrowUp} label={`نقل ${HOME_SECTION[s.id]} إلى أعلى`} disabled={i === 0} onClick={() => reorder(i, i - 1)} />
                  <IconBtn icon={ArrowDown} label={`نقل ${HOME_SECTION[s.id]} إلى أسفل`} disabled={i === d.sections.length - 1} onClick={() => reorder(i, i + 1)} />
                </header>
                {on ? (
                  <div className="a-section-body">
                    <TextField label="اسم القسم" value={s.label} onChange={(label) => section(s.id, { label })} />
                    {s.id === 'about' ? (
                      <>
                        <AreaField label="النص الكبير" value={s.intro} onChange={(intro) => section(s.id, { intro })} />
                        <TextField label="الكلمة الملوّنة داخله" value={s.titleAccent} onChange={(titleAccent) => section(s.id, { titleAccent })} error={s.titleAccent && !s.intro.includes(s.titleAccent) ? 'هذه الكلمة غير موجودة في النص.' : undefined} />
                      </>
                    ) : (
                      <>
                        <div className="a-grid is-3">
                          <TextField label="بداية العنوان" value={s.titleBefore} onChange={(titleBefore) => section(s.id, { titleBefore })} />
                          <TextField label="الكلمة الملوّنة" value={s.titleAccent} onChange={(titleAccent) => section(s.id, { titleAccent })} />
                          <TextField label="نهاية العنوان" value={s.titleAfter} onChange={(titleAfter) => section(s.id, { titleAfter })} />
                        </div>
                        <AreaField label="نص تمهيدي" rows={2} value={s.intro} onChange={(intro) => section(s.id, { intro })} />
                      </>
                    )}
                    {s.id === 'projects' || s.id === 'news' ? <Source s={s} lang={lang} titles={titles} disabled={!mayEdit} set={(x) => section(s.id, x)} /> : null}
                    {s.id === 'gallery' ? (
                      <GalleryField
                        label="الصور"
                        value={s.entries.map((e) => e.mediaId)}
                        onChange={(ids) => section(s.id, { entries: ids.map((mediaId) => s.entries.find((e) => e.mediaId === mediaId) ?? { id: uid(), title: '', body: '', extra: '', mediaId, ...(pages ? NO_PAGE : {}) }) })}
                      />
                    ) : (
                      <Entries s={s} en={en} pages={pages} branches={branches} set={(x) => section(s.id, x)} />
                    )}
                  </div>
                ) : null}
              </li>
            )
          })}
        </ol>
      </fieldset>
      {preview ? <Preview src={`/pages/#${en ? '/en' : ''}/home-preview`} onClose={() => setPreview(false)} /> : null}
    </>
  )
}

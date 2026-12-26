import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Download, MoreHorizontal, Pin, Plus, Star, Trash2 } from 'lucide-react'
import { api } from '../../cms/api'
import { isEnglish } from '../../cms/english'
import { fmtAgo, fmtDate, fmtNumber } from '../../cms/format'
import { go, setQuery, toApiError, useQuery, useRoute } from '../../cms/hooks'
import { DOC_KIND, PROJECT_STATUS, STATUS, TYPE } from '../../cms/labels'
import type { ContentAction, ContentItem, ContentType } from '../../cms/types'
import { trash, useAct } from '../actions'
import { Assign } from '../Assign'
import { useAdmin } from '../ctx'
import { available, menuItems } from '../itemMenu'
import { Btn, Dialog, Empty, Failed, FilterSelect, Head, IconBtn, MoreMenu, Pager, Panel, SearchField, Skeleton, StatusBadge, Tabs, TextField } from '../ui'

const LIMIT = 15
type View = 'active' | 'archived' | 'trashed'

function csv(rows: string[][]) {
  // Leading =,+,-,@ would run as a formula in Excel.
  const cell = (v: string) => `"${(/^[=+\-@]/.test(v) ? `'${v}` : v).replace(/"/g, '""')}"`
  const blob = new Blob([`\uFEFF${rows.map((r) => r.map(cell).join(',')).join('\r\n')}`], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'export.csv'
  a.click()
  URL.revokeObjectURL(a.href)
}

export function Create({ type, onClose }: { type: ContentType; onClose: () => void }) {
  const { english } = useAdmin()
  const [title, setTitle] = useState('')
  const [titleEn, setTitleEn] = useState('')
  const [error, setError] = useState('')
  const [errorEn, setErrorEn] = useState('')
  const [busy, setBusy] = useState(false)
  const save = async () => {
    const noEnglish = english && !isEnglish(titleEn)
    setError(title.trim() ? '' : 'اكتب العنوان لتبدأ.')
    setErrorEn(noEnglish ? 'اكتب العنوان بالإنجليزية.' : '')
    if (!title.trim() || noEnglish) return
    setBusy(true)
    try {
      const it = await api.content.create(type, { title: title.trim(), ...(english ? { en: { title: titleEn.trim() } } : {}) })
      go(`/${type}/${it.id}`)
    } catch (e) {
      const err = toApiError(e)
      setError(err.fields.slug ? 'يوجد عنصر بهذا العنوان. اكتب عنوانًا مختلفًا.' : err.message)
      setBusy(false)
    }
  }
  return (
    <Dialog
      title={TYPE[type].add}
      onClose={onClose}
      foot={
        <>
          <Btn tone="main" busy={busy} onClick={save}>
            أنشئ المسودة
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
        <TextField label="العنوان" autoFocus value={title} onChange={setTitle} error={error} hint="يمكنك تغييره لاحقًا." />
        {english ? <TextField label="العنوان بالإنجليزية" dir="ltr" lang="en" value={titleEn} onChange={setTitleEn} error={errorEn} /> : null}
        <button type="submit" hidden />
      </form>
    </Dialog>
  )
}

export function ContentList({ type }: { type: ContentType }) {
  const { can, nameOf, terms, termName, toast, ask } = useAdmin()
  const act = useAct()
  const { query } = useRoute()
  const g = (k: string) => query.get(k) ?? ''
  const view = (g('view') || 'active') as View
  const sort = g('sort') || '-updatedAt'
  const offset = Number(g('offset')) || 0
  const filters = {
    view,
    search: g('q'),
    status: g('status'),
    categoryId: g('category'),
    projectStatus: g('pstatus'),
    kind: g('kind'),
    sort,
  }
  const set = (c: Record<string, string>) => setQuery({ offset: '', ...c })
  const { data, error, loading, reload } = useQuery(() => api.content.list(type, { ...filters, offset, limit: LIMIT }), JSON.stringify([type, filters, offset]))
  const [picked, setPicked] = useState<string[]>([])
  const [assign, setAssign] = useState<ContentItem>()
  const [exporting, setExporting] = useState(false)
  const all = useRef<HTMLInputElement>(null)
  const rows = data?.results ?? []
  const chosen = rows.filter((r) => picked.includes(r.id))
  useEffect(() => {
    if (all.current) all.current.indeterminate = chosen.length > 0 && chosen.length < rows.length
  })
  const canCreate = can(type, 'create')
  const filtered = !!(filters.search || filters.status || filters.categoryId || filters.projectStatus || filters.kind)

  const run = async (it: ContentItem, a: ContentAction) => {
    if (await act(it, a)) void reload()
  }
  const bulk = async (a: ContentAction, label: string) => {
    if (a === 'trash') {
      const live = chosen.filter((it) => it.live).length
      const body = live ? `منها ${fmtNumber(live)} ظاهر للزوار وسيختفي من الموقع فورًا. ` : ''
      if (!(await ask({ title: `حذف المحدد (${fmtNumber(chosen.length)})؟`, body: `${body}ستنتقل إلى المحذوفات، ويمكنك استرجاعها منها.`, confirm: 'احذف', danger: true }))) return
    }
    let ok = 0
    let last = ''
    for (const it of chosen) {
      try {
        const left = a === 'trash' ? (await trash(it)).left : void (await api.content.act(it.type, it.id, a))
        if (left) last = left
        else ok++
      } catch (e) {
        last = toApiError(e).message
      }
    }
    toast(`${label}: ${fmtNumber(ok)} من ${fmtNumber(chosen.length)}.${last ? ` ${last}` : ''}`, last ? 'bad' : 'ok')
    setPicked([])
    void reload()
  }
  const purge = async (list: ContentItem[]) => {
    const one = list.length === 1
    const title = one ? `حذف «${list[0].fields.title || 'بدون عنوان'}» نهائيًا؟` : `حذف المحدد نهائيًا (${fmtNumber(list.length)})؟`
    if (!(await ask({ title, body: 'لا يمكن استرجاعه بعد ذلك.', confirm: 'احذف نهائيًا', danger: true }))) return
    let ok = 0
    let last = ''
    for (const it of list) {
      try {
        await api.content.purge(it.type, it.id)
        ok++
      } catch (e) {
        last = toApiError(e).message
      }
    }
    toast(one ? last || 'حُذف نهائيًا' : `حُذف نهائيًا: ${fmtNumber(ok)} من ${fmtNumber(list.length)}.${last ? ` ${last}` : ''}`, last ? 'bad' : 'ok')
    setPicked([])
    void reload()
  }
  const exportAll = async () => {
    setExporting(true)
    try {
      const out: ContentItem[] = []
      for (let o = 0; ; o += 100) {
        const p = await api.content.list(type, { ...filters, offset: o, limit: 100 })
        out.push(...p.results)
        if (!p.results.length || out.length >= p.totalCount) break
      }
      csv([
        ['العنوان', 'الحالة', 'على الموقع', 'التصنيف', 'الكاتب', 'آخر تعديل', 'تاريخ النشر'],
        ...out.map((x) => [
          x.fields.title,
          STATUS[x.status],
          x.live ? 'نعم' : 'لا',
          termName(x.fields.categoryId),
          nameOf(x.ownerId),
          x.updatedAt,
          x.publishedAt,
        ]),
      ])
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    } finally {
      setExporting(false)
    }
  }
  const sortHead = (k: string, children: string) => {
    const on = sort.replace('-', '') === k
    const desc = sort.startsWith('-')
    return (
      <th scope="col" aria-sort={on ? (desc ? 'descending' : 'ascending') : 'none'}>
        <button type="button" onClick={() => set({ sort: on && desc ? k : `-${k}` })}>
          {children}
          {on ? desc ? <ArrowDown size={14} aria-hidden="true" /> : <ArrowUp size={14} aria-hidden="true" /> : null}
        </button>
      </th>
    )
  }

  return (
    <>
      <Head title={TYPE[type].many}>
        {can(type, 'export') && data?.totalCount ? (
          <Btn icon={Download} busy={exporting} onClick={exportAll}>
            تصدير CSV
          </Btn>
        ) : null}
        {canCreate ? (
          <Btn tone="main" icon={Plus} onClick={() => setQuery({ new: '1' })}>
            {TYPE[type].add}
          </Btn>
        ) : null}
      </Head>
      <Tabs<View>
        label="حالة القائمة"
        value={view}
        onChange={(v) => {
          setPicked([])
          set({ view: v === 'active' ? '' : v, status: '' })
        }}
        tabs={[
          ['active', 'النشطة'],
          ['archived', 'الأرشيف'],
          ['trashed', 'المحذوفات'],
        ]}
      />
      <div className="a-toolbar">
        <SearchField label="ابحث في العناوين والنصوص" value={filters.search} onChange={(q) => set({ q })} />
        {view === 'active' ? (
          <FilterSelect
            label="الحالة"
            all="كل الحالات"
            value={filters.status}
            onChange={(status) => set({ status })}
            options={[['live', 'ظاهر على الموقع'], ...(['draft', 'in_review', 'changes_requested', 'scheduled', 'published', 'unpublished'] as const).map((s): [string, string] => [s, STATUS[s]])]}
          />
        ) : null}
        {type === 'news' || type === 'posts' ? (
          <FilterSelect
            label="التصنيف"
            all="كل التصنيفات"
            value={filters.categoryId}
            onChange={(category) => set({ category })}
            options={terms.filter((t) => t.kind === 'category' && (!t.scope || t.scope === type)).map((t) => [t.id, t.name])}
          />
        ) : null}
        {type === 'projects' ? (
          <FilterSelect label="حالة المشروع" all="كل المشاريع" value={filters.projectStatus} onChange={(pstatus) => set({ pstatus })} options={Object.entries(PROJECT_STATUS)} />
        ) : null}
        {type === 'documents' ? <FilterSelect label="نوع الوثيقة" all="كل الأنواع" value={filters.kind} onChange={(kind) => set({ kind })} options={Object.entries(DOC_KIND)} /> : null}
      </div>
      {chosen.length ? (
        <div className="a-bulk" role="region" aria-label="إجراءات على المحدد">
          <span>المحدد: {fmtNumber(chosen.length)}</span>
          {view === 'active' ? (
            can(type, 'archive') ? (
              <Btn small onClick={() => bulk('archive', 'أُرشف')}>
                أرشفة
              </Btn>
            ) : null
          ) : can(type, 'restore') ? (
            <Btn small onClick={() => bulk('restore', 'استُرجع')}>
              استرجاع
            </Btn>
          ) : null}
          {view === 'trashed' && can(type, 'purge') ? (
            <Btn small tone="danger" onClick={() => purge(chosen)}>
              حذف نهائي
            </Btn>
          ) : null}
          {view !== 'trashed' && can(type, 'delete') ? (
            <Btn small tone="danger" onClick={() => bulk('trash', 'نُقل إلى المحذوفات')}>
              حذف
            </Btn>
          ) : null}
          <Btn small tone="quiet" onClick={() => setPicked([])}>
            إلغاء التحديد
          </Btn>
        </div>
      ) : null}
      <Panel flush>
        {error ? (
          <Failed error={error} retry={reload} />
        ) : !data ? (
          <Skeleton rows={7} />
        ) : !rows.length ? (
          filtered ? (
            <Empty title="لا توجد نتائج بهذه الشروط">
              <Btn onClick={() => go(`/${type}${view === 'active' ? '' : `?view=${view}`}`)}>امسح الشروط</Btn>
            </Empty>
          ) : view === 'active' ? (
            <Empty title={`لا توجد عناصر في ${TYPE[type].many}`}>
              <p>{canCreate ? TYPE[type].empty : 'ستظهر هنا عندما تُسند إليك.'}</p>
              {canCreate ? (
                <Btn tone="main" icon={Plus} onClick={() => setQuery({ new: '1' })}>
                  {TYPE[type].add}
                </Btn>
              ) : null}
            </Empty>
          ) : (
            <Empty title={view === 'archived' ? 'الأرشيف فارغ' : 'لا توجد محذوفات'}>
              <p>{view === 'archived' ? 'ما تؤرشفه يبقى هنا ويمكن استرجاعه.' : 'ما تحذفه ينتقل إلى هنا ويمكن استرجاعه.'}</p>
            </Empty>
          )
        ) : (
          <div className="a-tablewrap" aria-busy={loading}>
            <table className="a-table">
              <thead>
                <tr>
                  <th scope="col" className="is-check">
                    <input ref={all} type="checkbox" aria-label="تحديد كل الصفوف" checked={chosen.length === rows.length} onChange={(e) => setPicked(e.target.checked ? rows.map((r) => r.id) : [])} />
                  </th>
                  {sortHead('title', 'العنوان')}
                  <th scope="col">الحالة</th>
                  {type === 'projects' ? <th scope="col">الإنجاز</th> : type === 'documents' ? <th scope="col">الرقم</th> : <th scope="col">الكاتب</th>}
                  {sortHead('updatedAt', 'آخر تعديل')}
                  {sortHead('publishedAt', 'النشر')}
                  <th scope="col">
                    <span className="sr-only">إجراءات</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rows.map((it) => (
                  <tr key={it.id} className={picked.includes(it.id) ? 'is-on' : ''}>
                    <td className="is-check">
                      <input
                        type="checkbox"
                        aria-label={`تحديد ${it.fields.title}`}
                        checked={picked.includes(it.id)}
                        onChange={(e) => setPicked(e.target.checked ? [...picked, it.id] : picked.filter((x) => x !== it.id))}
                      />
                    </td>
                    <th scope="row">
                      <a href={`#/${type}/${it.id}`}>{it.fields.title || 'بدون عنوان'}</a>
                      <small>
                        {it.pinned ? (
                          <span>
                            <Pin size={13} aria-hidden="true" /> مثبّت
                          </span>
                        ) : null}
                        {it.featured ? (
                          <span>
                            <Star size={13} aria-hidden="true" /> مميز
                          </span>
                        ) : null}
                        {type === 'projects' ? <span>{[PROJECT_STATUS[it.fields.project!.status], it.fields.project!.city].filter(Boolean).join('، ')}</span> : null}
                        {type === 'documents' ? <span>{DOC_KIND[it.fields.document!.kind]}</span> : null}
                        {termName(it.fields.categoryId) ? <span>{termName(it.fields.categoryId)}</span> : null}
                      </small>
                    </th>
                    <td data-label="الحالة">
                      <StatusBadge item={it} />
                    </td>
                    {type === 'projects' ? (
                      <td data-label="الإنجاز">{it.fields.project!.progress === null ? <span className="a-soft">لم تُدخل</span> : `${fmtNumber(it.fields.project!.progress)}%`}</td>
                    ) : type === 'documents' ? (
                      <td data-label="الرقم">
                        <bdi>{it.fields.document!.number}</bdi>
                      </td>
                    ) : (
                      <td data-label="الكاتب">{nameOf(it.ownerId)}</td>
                    )}
                    <td data-label="آخر تعديل">{fmtAgo(it.updatedAt)}</td>
                    <td data-label="النشر">{it.publishedAt ? fmtDate(it.publishedAt) : <span className="a-soft">لم يُنشر</span>}</td>
                    <td className="is-end">
                      {available(it, can).trash ? <IconBtn icon={Trash2} label={`حذف ${it.fields.title || 'بدون عنوان'}`} onClick={() => void run(it, 'trash')} /> : null}
                      {it.status === 'trashed' && can(type, 'purge', it) ? <IconBtn icon={Trash2} label={`حذف ${it.fields.title || 'بدون عنوان'} نهائيًا`} onClick={() => void purge([it])} /> : null}
                      <MoreMenu label={`إجراءات ${it.fields.title}`} icon={MoreHorizontal} items={menuItems(it, can, (a) => void run(it, a), () => setAssign(it), ['trash'])} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
      {data ? <Pager total={data.totalCount} offset={offset} limit={LIMIT} onChange={(o) => setQuery({ offset: o ? String(o) : '' })} /> : null}
      {g('new') && canCreate ? <Create type={type} onClose={() => setQuery({ new: '' })} /> : null}
      {assign ? <Assign item={assign} onClose={() => setAssign(undefined)} onDone={() => void reload()} /> : null}
    </>
  )
}

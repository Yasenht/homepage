import { api } from '../../cms/api'
import { fmtDateTime } from '../../cms/format'
import { setQuery, useQuery, useRoute } from '../../cms/hooks'
import { MODULE } from '../../cms/labels'
import { useAdmin } from '../ctx'
import { Empty, Failed, FilterSelect, Head, Pager, Panel, SearchField, Skeleton } from '../ui'

export function ActivityLog() {
  const { nameOf, people } = useAdmin()
  const { query } = useRoute()
  const g = (k: string) => query.get(k) ?? ''
  const f = { search: g('q'), module: g('module'), userId: g('user') }
  const offset = Number(g('offset')) || 0
  const set = (c: Record<string, string>) => setQuery({ offset: '', ...c })
  const { data, error, reload } = useQuery(() => api.activity({ ...f, offset, limit: 25 }), JSON.stringify([f, offset]))
  return (
    <>
      <Head title="سجل النشاط" lead="من فعل ماذا ومتى. لا يمكن تعديل السجل أو حذفه." />
      <div className="a-toolbar">
        <SearchField label="ابحث في السجل" value={f.search} onChange={(q) => set({ q })} />
        <FilterSelect label="القسم" all="كل الأقسام" value={f.module} onChange={(module) => set({ module })} options={Object.entries(MODULE)} />
        <FilterSelect label="المستخدم" all="كل المستخدمين" value={f.userId} onChange={(user) => set({ user })} options={people.map((p) => [p.id, p.name])} />
      </div>
      <Panel flush>
        {error ? (
          <Failed error={error} retry={reload} />
        ) : !data ? (
          <Skeleton />
        ) : data.results.length ? (
          <div className="a-tablewrap">
            <table className="a-table">
              <thead>
                <tr>
                  <th scope="col">العنصر</th>
                  <th scope="col">الإجراء</th>
                  <th scope="col">المستخدم</th>
                  <th scope="col">القسم</th>
                  <th scope="col">الوقت</th>
                </tr>
              </thead>
              <tbody>
                {data.results.map((a) => (
                  <tr key={a.id}>
                    <th scope="row">
                      {a.href ? <a href={`#${a.href}`}>{a.target}</a> : a.target}
                      {a.detail ? <small>{a.detail}</small> : null}
                    </th>
                    <td data-label="الإجراء">{a.action}</td>
                    <td data-label="المستخدم">{nameOf(a.by)}</td>
                    <td data-label="القسم">{MODULE[a.module]}</td>
                    <td data-label="الوقت">{fmtDateTime(a.at)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty title="لا توجد سجلات بهذه الشروط" />
        )}
      </Panel>
      {data ? <Pager total={data.totalCount} offset={offset} limit={25} onChange={(o) => setQuery({ offset: o ? String(o) : '' })} /> : null}
    </>
  )
}

import { useState } from 'react'
import { ArrowRight, Trash2 } from 'lucide-react'
import { api } from '../../cms/api'
import { fmtAgo, fmtDateTime } from '../../cms/format'
import { go, setQuery, toApiError, useQuery, useRoute } from '../../cms/hooks'
import { MESSAGE_KIND, MESSAGE_STATUS } from '../../cms/labels'
import type { Message, MessageStatus } from '../../cms/types'
import { useAdmin } from '../ctx'
import { AreaField, Badge, Btn, Empty, Failed, FilterSelect, Head, IconBtn, Pager, Panel, SearchField, SelectField, Skeleton, Toggle } from '../ui'

const TONE = { new: 'warn', open: 'info', answered: 'ok', closed: 'mute' } as const

/** Asks, then deletes for good. Answers whether it is gone. */
function useRemove() {
  const { ask, toast } = useAdmin()
  return async (m: Message) => {
    if (!(await ask({ title: `حذف «${m.subject}»؟`, body: 'تُحذف الرسالة وردودها وبيانات المرسل نهائيًا، ولن يستطيع متابعتها برقمها. لإنهائها مع الاحتفاظ بها غيّر حالتها إلى «مغلقة».', confirm: 'احذف نهائيًا', danger: true }))) return false
    try {
      await api.messages.remove(m.id)
      toast('حُذفت الرسالة')
      return true
    } catch (e) {
      toast(toApiError(e).message, 'bad')
      return false
    }
  }
}

function One({ id }: { id: string }) {
  const { can, nameOf, people, terms, toast } = useAdmin()
  const { data: m, error, reload, setData } = useQuery(() => api.messages.get(id), id)
  const remove = useRemove()
  const [text, setText] = useState('')
  const [internal, setInternal] = useState(false)
  const [bad, setBad] = useState('')
  const [busy, setBusy] = useState(false)
  if (error) return <Failed error={error} retry={reload} />
  if (!m) return <Skeleton />
  const mayEdit = can('messages', 'edit', m)
  const update = async (x: Partial<Message>) => {
    try {
      setData(await api.messages.update(id, x))
      toast('حُفظ التغيير')
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    }
  }
  const send = async () => {
    setBusy(true)
    setBad('')
    try {
      setData(await api.messages.reply(id, text, internal))
      setText('')
      toast(internal ? 'أُضيفت الملاحظة' : 'سُجّل الرد، ويظهر للمرسل عند متابعة رسالته')
    } catch (e) {
      const x = toApiError(e)
      setBad(x.fields.text ?? x.message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <a className="a-back" href="#/messages">
        <ArrowRight size={18} strokeWidth={1.75} aria-hidden="true" />
        كل الرسائل
      </a>
      <Head title={m.subject} lead={`${MESSAGE_KIND[m.kind]}، وصلت ${fmtDateTime(m.createdAt)}`}>
        {can('messages', 'delete', m) ? (
          <Btn tone="danger" icon={Trash2} onClick={async () => (await remove(m)) && go('/messages')}>
            حذف الرسالة
          </Btn>
        ) : null}
      </Head>
      <div className="a-cols">
        <div>
          <Panel>
            <p className="a-pre">{m.body}</p>
          </Panel>
          {m.thread.map((t) => (
            <Panel key={t.id} className={t.internal ? 'is-note' : ''}>
              <p className="a-soft">
                {t.internal ? 'ملاحظة داخلية من' : 'رد من'} {nameOf(t.by)}، {fmtAgo(t.at)}
              </p>
              <p className="a-pre">{t.text}</p>
            </Panel>
          ))}
          {mayEdit && m.status !== 'closed' ? (
            <Panel title={internal ? 'ملاحظة داخلية' : 'رد على المرسل'}>
              <AreaField label="النص" rows={5} value={text} onChange={setText} error={bad} />
              <Toggle label="ملاحظة داخلية" hint="يراها الموظفون فقط، ولا تظهر للمرسل." checked={internal} onChange={setInternal} />
              <Btn tone="main" busy={busy} onClick={send}>
                {internal ? 'أضف الملاحظة' : 'أرسل الرد'}
              </Btn>
            </Panel>
          ) : null}
        </div>
        <div>
          <Panel title="المتابعة">
            <SelectField label="الحالة" value={m.status} disabled={!mayEdit} onChange={(v) => update({ status: v as MessageStatus })} options={Object.entries(MESSAGE_STATUS)} />
            <SelectField label="المسؤول" empty="لم تُسند" value={m.assigneeId} disabled={!mayEdit} onChange={(assigneeId) => update({ assigneeId })} options={people.filter((p) => p.active || p.id === m.assigneeId).map((p) => [p.id, p.active ? p.name : `${p.name} (حساب موقوف)`])} />
            <SelectField label="الإدارة" value={m.departmentId} disabled={!mayEdit} onChange={(departmentId) => update({ departmentId })} options={terms.filter((t) => t.kind === 'department').map((t) => [t.id, t.name])} />
          </Panel>
          <Panel title="المرسل">
            <dl className="a-meta">
              <dt>رقم المتابعة</dt>
              <dd>
                <bdi>{m.ref}</bdi>
              </dd>
              <dt>الاسم</dt>
              <dd>{m.name}</dd>
              <dt>الهاتف</dt>
              <dd>{m.phone ? <a href={`tel:${m.phone}`} dir="ltr">{m.phone}</a> : 'لم يُكتب'}</dd>
              <dt>البريد</dt>
              <dd>{m.email ? <a href={`mailto:${m.email}`}>{m.email}</a> : 'لم يُكتب'}</dd>
              <dt>المدينة</dt>
              <dd>{m.city || 'لم تُكتب'}</dd>
            </dl>
          </Panel>
        </div>
      </div>
    </>
  )
}

function List() {
  const { nameOf, can } = useAdmin()
  const remove = useRemove()
  const { query } = useRoute()
  const g = (k: string) => query.get(k) ?? ''
  const f = { search: g('q'), status: g('status'), kind: g('kind') }
  const offset = Number(g('offset')) || 0
  const set = (c: Record<string, string>) => setQuery({ offset: '', ...c })
  const { data, error, reload } = useQuery(() => api.messages.list({ ...f, offset, limit: 15 }), JSON.stringify([f, offset]))
  return (
    <>
      <Head title="الرسائل والشكاوى" />
      <div className="a-toolbar">
        <SearchField label="ابحث برقم المتابعة أو النص" value={f.search} onChange={(q) => set({ q })} />
        <FilterSelect label="الحالة" all="كل الحالات" value={f.status} onChange={(status) => set({ status })} options={Object.entries(MESSAGE_STATUS)} />
        <FilterSelect label="النوع" all="كل الأنواع" value={f.kind} onChange={(kind) => set({ kind })} options={Object.entries(MESSAGE_KIND)} />
      </div>
      <Panel flush>
        {error ? (
          <Failed error={error} retry={reload} />
        ) : !data ? (
          <Skeleton />
        ) : data.results.length ? (
          <ul className="a-rows">
            {data.results.map((m) => (
              <li key={m.id}>
                <a href={`#/messages/${m.id}`}>
                  <strong>{m.subject}</strong>
                  <small>
                    <bdi>{m.ref}</bdi>، {MESSAGE_KIND[m.kind]} من {m.name}، {fmtAgo(m.createdAt)}
                    {m.assigneeId ? `، لدى ${nameOf(m.assigneeId)}` : ''}
                  </small>
                </a>
                <Badge tone={TONE[m.status]}>{MESSAGE_STATUS[m.status]}</Badge>
                {can('messages', 'delete', m) ? <IconBtn icon={Trash2} label={`حذف ${m.subject}`} onClick={async () => (await remove(m)) && void reload()} /> : null}
              </li>
            ))}
          </ul>
        ) : (
          <Empty title="لا توجد رسائل">
            <p>تصل هنا الرسائل من نموذج «تواصل معنا» في الموقع.</p>
          </Empty>
        )}
      </Panel>
      {data ? <Pager total={data.totalCount} offset={offset} limit={15} onChange={(o) => setQuery({ offset: o ? String(o) : '' })} /> : null}
    </>
  )
}

export const Messages = ({ id }: { id?: string }) => (id ? <One key={id} id={id} /> : <List />)

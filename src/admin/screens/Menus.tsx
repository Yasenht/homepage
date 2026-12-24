import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react'
import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'
import { api } from '../../cms/api'
import { englishMenus, isBlankMenus } from '../../cms/english'
import { safeHref, uid } from '../../cms/format'
import { toApiError, useQuery } from '../../cms/hooks'
import type { Lang, MenuLink, Menus as MenusData } from '../../cms/types'
import { useAdmin } from '../ctx'
import { LangTabs, NoEnglishYet } from '../English'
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
  const { ask } = useAdmin()
  const [lang, setLang] = useState<Lang>('ar')
  const unsaved = useRef(false)
  const change = async (l: Lang) => {
    if (l === lang) return
    if (unsaved.current && !(await ask({ title: 'الانتقال دون حفظ؟', body: 'ستفقد تعديلاتك التي لم تُحفظ في هذه القوائم.', confirm: 'انتقل', danger: true }))) return
    unsaved.current = false
    setLang(l)
  }
  return <Editor key={lang} lang={lang} tabs={<LangTabs value={lang} onChange={change} />} unsaved={unsaved} toEnglish={() => void change('en')} />
}

function Editor({ lang, tabs, unsaved, toEnglish }: { lang: Lang; tabs: ReactNode; unsaved: RefObject<boolean>; toEnglish: () => void }) {
  const en = lang === 'en'
  const { can, toast, ask, english } = useAdmin()
  const { data, error, reload, setData } = useQuery(async () => {
    const m = await api.menus.get(lang)
    // Until the first save, visitors see the links written into the English page.
    return en && isBlankMenus(m) ? englishMenus() : m
  }, 'menus')
  const [draft, setDraft] = useState<MenusData>()
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    unsaved.current = !!draft
  }, [draft, unsaved])
  if (error || !data)
    return (
      <>
        <Head title="القوائم" />
        {tabs}
        {!error ? <Skeleton /> : en && error.status === 404 ? <NoEnglishYet /> : <Failed error={error} retry={reload} />}
      </>
    )
  const m = draft ?? data
  const bad = [...m.header, ...m.footer].some((l) => !l.label.trim() || !safeHref(l.href))
  const save = async () => {
    setBusy(true)
    try {
      setData(await api.menus.save(lang, m))
      setDraft(undefined)
      toast('حُفظت القوائم وظهرت على الموقع')
      if (!en && english && (await ask({ title: 'حدّث الإنجليزية أيضًا', body: 'قوائم الصفحة الإنجليزية منفصلة. اكتب فيها مقابل ما غيّرته.', confirm: 'افتح الإنجليزية' }))) {
        unsaved.current = false
        toEnglish()
      }
    } catch (e) {
      toast(toApiError(e).message, 'bad')
    } finally {
      setBusy(false)
    }
  }
  return (
    <>
      <Head title="القوائم" lead={`التغيير هنا يظهر على الموقع فور الحفظ. لأقسام الصفحة الرئيسية اكتب ‎#about، وللصفحات الداخلية ‎#/news أو ‎#/posts أو ‎#/projects أو ‎#/documents أو ‎#/contact.`}>
        {draft ? <Btn onClick={() => setDraft(undefined)}>تراجع</Btn> : null}
        {can('menus', 'edit') ? (
          <Btn tone="main" busy={busy} disabled={!draft || bad} onClick={save}>
            احفظ القوائم
          </Btn>
        ) : null}
      </Head>
      {tabs}
      <fieldset disabled={!can('menus', 'edit')} className={`a-plain${en ? ' is-en' : ''}`}>
        <Links title={en ? 'قائمة الصفحة الإنجليزية' : 'قائمة الصفحة الرئيسية'} hint links={m.header} set={(header) => setDraft({ ...m, header })} />
        <Links title={en ? 'روابط تذييل الصفحة الإنجليزية' : 'روابط التذييل في كل الصفحات'} links={m.footer} set={(footer) => setDraft({ ...m, footer })} />
      </fieldset>
    </>
  )
}

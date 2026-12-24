import { fmtDate } from '../cms/format'
import { DOC_KIND, PROJECT_STATUS } from '../cms/labels'
import { plainText } from '../cms/rich'
import type { Block, Fields } from '../cms/types'

function blockText(b: Block): string {
  switch (b.type) {
    case 'paragraph':
      return plainText(b.html)
    case 'heading':
      return b.text
    case 'list':
      return b.items.join('، ')
    case 'quote':
      return `«${b.text}» ${b.cite}`
    case 'table':
      return `جدول: ${b.rows.map((r) => r.join(' | ')).join(' / ')}`
    case 'image':
      return `صورة: ${b.caption || b.mediaId}`
    case 'gallery':
      return `معرض صور (${b.mediaIds.length})`
    case 'video':
      return `فيديو: ${b.url}`
    case 'file':
      return `ملف: ${b.label}`
    case 'button':
      return `زر: ${b.label} ← ${b.href}`
    case 'map':
      return `مواقع: ${b.places.map((p) => p.name).join('، ')}`
  }
}

type Row = { kind: 'same' | 'add' | 'del'; text: string }
function lines(a: string[], b: string[]): Row[] {
  const t = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0))
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) t[i][j] = a[i] === b[j] ? t[i + 1][j + 1] + 1 : Math.max(t[i + 1][j], t[i][j + 1])
  const out: Row[] = []
  let i = 0
  let j = 0
  while (i < a.length || j < b.length) {
    if (i < a.length && j < b.length && a[i] === b[j]) {
      out.push({ kind: 'same', text: a[i++] })
      j++
    } else if (i < a.length && (j >= b.length || t[i + 1][j] >= t[i][j + 1])) out.push({ kind: 'del', text: a[i++] })
    else out.push({ kind: 'add', text: b[j++] })
  }
  return out
}

function flat(f: Fields, term: (id: string) => string): [string, string][] {
  const p = f.project
  const d = f.document
  const rows: [string, unknown][] = [
    ['العنوان', f.title],
    ['العنوان الفرعي', f.subtitle],
    ['الملخص', f.summary],
    ['الرابط', f.slug],
    ['الصورة الرئيسية', f.coverId],
    ['الكاتب', f.author],
    ['الجهة', f.organization],
    ['التصنيف', term(f.categoryId)],
    ['الوسوم', f.tags.map(term).join('، ')],
    ['عنوان محركات البحث', f.seoTitle],
    ['وصف محركات البحث', f.seoDescription],
    ['انتهاء الظهور', f.expiresAt && fmtDate(f.expiresAt)],
  ]
  if (f.news) rows.push(['المصدر', f.news.source], ['خبر عاجل', f.news.breaking ? 'نعم' : 'لا'])
  if (p)
    rows.push(
      ['نوع المشروع', p.kind],
      ['الأهداف', p.objectives],
      ['المدينة', p.city],
      ['المنطقة', term(p.regionId)],
      ['الجهة المشرفة', p.supervisor],
      ['الجهة المنفذة', p.implementer],
      ['الحالة', PROJECT_STATUS[p.status]],
      ['نسبة الإنجاز', p.progress === null ? '' : `${p.progress}%`],
      ['تاريخ البدء', p.startDate],
      ['الإنجاز المتوقع', p.expectedEnd],
      ['الإنجاز الفعلي', p.actualEnd],
      ['المراحل', p.stages.map((s) => `${s.title}${s.done ? ' (اكتملت)' : ''}`).join('، ')],
      ['المواقع', p.sites.map((s) => `${s.name} ${s.code}`.trim()).join('، ')],
      ['التحديثات', p.updates.map((u) => u.text).join('، ')],
      ['التكلفة', p.cost === null ? '' : `${p.cost} (${p.costPublic ? 'تظهر' : 'لا تظهر'} للزوار)`],
    )
  const t = f.en
  if (t) {
    rows.push(
      ['العنوان بالإنجليزية', t.title],
      ['العنوان الفرعي بالإنجليزية', t.subtitle],
      ['الملخص بالإنجليزية', t.summary],
      ['الكاتب بالإنجليزية', t.author],
      ['الجهة بالإنجليزية', t.organization],
      ['عنوان محركات البحث بالإنجليزية', t.seoTitle],
      ['وصف محركات البحث بالإنجليزية', t.seoDescription],
      ['المصدر بالإنجليزية', t.source],
      ['المحتوى الإنجليزي', t.blocks.map(blockText).join('\n')],
    )
    if (p)
      rows.push(
        ['نوع المشروع بالإنجليزية', t.kind],
        ['الأهداف بالإنجليزية', t.objectives],
        ['المدينة بالإنجليزية', t.city],
        ['الموقع بالإنجليزية', t.place],
        ['الجهة المشرفة بالإنجليزية', t.supervisor],
        ['الجهة المنفذة بالإنجليزية', t.implementer],
        ['المراحل بالإنجليزية', p.stages.map((s) => s.titleEn).filter(Boolean).join(', ')],
        ['المواقع بالإنجليزية', p.sites.map((s) => s.nameEn).filter(Boolean).join(', ')],
        ['التحديثات بالإنجليزية', p.updates.map((u) => u.textEn).filter(Boolean).join(', ')],
        ['تعليقات المقارنة بالإنجليزية', p.beforeAfter.map((x) => x.captionEn).filter(Boolean).join(', ')],
      )
  }
  if (d) rows.push(['نوع الوثيقة', DOC_KIND[d.kind]], ['الرقم', d.number], ['تاريخ الإصدار', d.issuedAt], ['الملف', d.fileId])
  return rows.map(([k, v]) => [k, String(v ?? '')])
}

// Files are stored as ids, which mean nothing to an editor.
const show = (k: string, v: string | undefined, which: string) =>
  !v ? 'فارغ' : k === 'الصورة الرئيسية' ? `اختيار ${which} للصورة` : k === 'الملف' ? `ملف ${which}` : v

export function Diff({ before, after, term, beforeLabel, afterLabel }: { before: Fields; after: Fields; term: (id: string) => string; beforeLabel: string; afterLabel: string }) {
  const a = flat(before, term)
  const b = new Map(flat(after, term))
  const changed = a.filter(([k, v]) => b.get(k) !== v)
  const body = lines(before.blocks.map(blockText), after.blocks.map(blockText))
  const bodyChanged = body.some((r) => r.kind !== 'same')
  if (!changed.length && !bodyChanged) return <p>لا توجد فروق بين النسختين.</p>
  return (
    <div className="a-diff">
      <p className="a-diff-key">
        <del>{beforeLabel}</del> <ins>{afterLabel}</ins>
      </p>
      {changed.map(([k, v]) => (
        <section key={k}>
          <h3>{k}</h3>
          <del>{show(k, v, 'سابق')}</del>
          <ins>{show(k, b.get(k), 'حالي')}</ins>
        </section>
      ))}
      {bodyChanged ? (
        <section>
          <h3>المحتوى</h3>
          {body.map((r, i) => (r.kind === 'add' ? <ins key={i}>{r.text || 'مقطع فارغ'}</ins> : r.kind === 'del' ? <del key={i}>{r.text || 'مقطع فارغ'}</del> : <p key={i}>{r.text}</p>))}
        </section>
      ) : null}
    </div>
  )
}

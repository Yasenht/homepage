import { api } from '../cms/api'
import { go, toApiError } from '../cms/hooks'
import type { ApiError } from '../cms/http'
import type { ContentAction, ContentItem } from '../cms/types'
import { useAdmin } from './ctx'

const DONE: Record<ContentAction, string> = {
  submit: 'أُرسل إلى المراجعة',
  withdraw: 'سُحب من المراجعة',
  return: 'أُعيد إلى الكاتب مع ملاحظاتك',
  publish: 'نُشر على الموقع',
  schedule: 'جُدول للنشر',
  unschedule: 'أُلغيت الجدولة وعاد إلى المراجعة',
  unpublish: 'أُلغي النشر ولم يعد ظاهرًا للزوار',
  archive: 'نُقل إلى الأرشيف',
  trash: 'نُقل إلى المحذوفات',
  restore: 'استُرجع',
  duplicate: 'أُنشئت نسخة كمسودة',
  pin: 'ثُبّت في أعلى القائمة',
  unpin: 'أُلغي التثبيت',
  feature: 'أصبح مميزًا',
  unfeature: 'أُلغي التمييز',
  assign: 'أُسند',
}

/** Moves an item to the trash, taking it off the site first when visitors can see it. `left` is what remains when only the first step worked. */
export async function trash(it: ContentItem): Promise<{ item: ContentItem; left?: string }> {
  if (!it.live) return { item: await api.content.act(it.type, it.id, 'trash') }
  const off = await api.content.act(it.type, it.id, 'unpublish')
  try {
    return { item: await api.content.act(it.type, it.id, 'trash') }
  } catch (e) {
    return { item: off, left: `أُلغي نشره لكنه لم يُحذف. ${toApiError(e).message}` }
  }
}

/** Runs a workflow action with the confirmation it needs. Returns the updated item, or null if cancelled or refused. */
export function useAct() {
  const { ask, toast } = useAdmin()
  return async (it: ContentItem, action: ContentAction, onError?: (e: ApiError) => void): Promise<ContentItem | null> => {
    const name = it.fields.title || 'بدون عنوان'
    const payload: Record<string, unknown> = {}
    if (action === 'return') {
      const r = await ask({ title: 'إعادة للتعديل', confirm: 'أعِد مع الملاحظات', note: { label: 'ما الذي يحتاج إلى تعديل؟', required: true } })
      if (r === false) return null
      payload.note = r
    }
    if (action === 'publish') {
      const r = await ask({
        title: `نشر «${name}»؟`,
        body: it.live ? 'ستحل هذه النسخة محل النسخة الظاهرة للزوار الآن.' : 'سيظهر للزوار فورًا.',
        confirm: 'انشر',
      })
      if (!r) return null
    }
    if (action === 'schedule') {
      const r = await ask({ title: `جدولة «${name}»`, confirm: 'جدوِل النشر', when: { label: 'موعد النشر' } })
      if (!r) return null
      payload.at = r
    }
    if (action === 'unpublish') {
      const r = await ask({ title: `إلغاء نشر «${name}»؟`, body: 'سيختفي من الموقع والبحث، ويبقى محفوظًا هنا.', confirm: 'ألغِ النشر', danger: true })
      if (!r) return null
    }
    if (action === 'archive' && it.live) {
      const r = await ask({ title: `أرشفة «${name}»؟`, body: 'سيخرج من القوائم النشطة في اللوحة، ويبقى ظاهرًا للزوار إلى أن تلغي نشره.', confirm: 'أرشِف' })
      if (!r) return null
    }
    if (action === 'trash') {
      const r = await ask({ title: `حذف «${name}»؟`, body: it.live ? 'سيختفي من الموقع فورًا وينتقل إلى المحذوفات. إن استرجعته منها عاد مسودة تحتاج إلى نشر.' : 'سينتقل إلى المحذوفات، ويمكنك استرجاعه منها.', confirm: 'احذف', danger: true })
      if (!r) return null
    }
    try {
      if (action === 'trash') {
        const { item, left } = await trash(it)
        toast(left ?? DONE.trash, left ? 'bad' : 'ok')
        return item
      }
      const out = await api.content.act(it.type, it.id, action, payload)
      toast(DONE[action])
      if (action === 'duplicate') go(`/${out.type}/${out.id}`)
      return out
    } catch (e) {
      const err = toApiError(e)
      toast([err.message, ...Object.values(err.fields).filter((x) => x !== err.message)].join(' '), 'bad')
      onError?.(err)
      return null
    }
  }
}

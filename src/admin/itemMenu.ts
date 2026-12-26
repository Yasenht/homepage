import { Archive, CalendarClock, Copy, EyeOff, Pin, RotateCcw, Send, Star, Trash2, Undo2, UserPlus, Globe } from 'lucide-react'
import type { ContentAction, ContentItem } from '../cms/types'
import type { AdminCtx } from './ctx'
import type { MenuItem } from './ui'

const EDITABLE = ['draft', 'changes_requested', 'unpublished']

/** Which workflow actions make sense now for this item and this person. The server checks again. */
export function available(it: ContentItem, can: AdminCtx['can']) {
  const ok = (a: Parameters<AdminCtx['can']>[1]) => can(it.type, a, it)
  const gone = it.status === 'trashed' || it.status === 'archived'
  const canPublish = ok('publish') && ok('approve')
  return {
    submit: EDITABLE.includes(it.status) && ok('edit'),
    withdraw: it.status === 'in_review' && ok('edit') && !ok('review'),
    return: (it.status === 'in_review' || it.status === 'scheduled') && ok('review'),
    publish: !gone && it.status !== 'published' && canPublish,
    schedule: !gone && it.status !== 'published' && ok('schedule') && ok('approve'),
    unschedule: it.status === 'scheduled' && ok('schedule'),
    unpublish: !gone && !!it.live && ok('publish'),
    archive: !gone && ok('archive'),
    // The server refuses to delete what visitors can see, so a live item is unpublished on the way.
    trash: it.status !== 'trashed' && ok('delete') && (!it.live || ok('publish')),
    restore: gone && (it.status === 'archived' ? ok('archive') || ok('restore') : ok('restore')),
    duplicate: !gone && can(it.type, 'create'),
    pin: !gone && !!it.live && ok('publish'),
    assign: !gone && ok('review'),
  }
}

export function menuItems(it: ContentItem, can: AdminCtx['can'], run: (a: ContentAction) => void, assign: () => void, skip: ContentAction[] = []): (MenuItem | false)[] {
  const a = available(it, can)
  const show = (x: ContentAction, on: boolean, item: Omit<MenuItem, 'onClick'>): MenuItem | false => on && !skip.includes(x) && { ...item, onClick: () => run(x) }
  return [
    show('submit', a.submit, { label: 'إرسال إلى المراجعة', icon: Send }),
    show('publish', a.publish, { label: it.live ? 'نشر التعديل' : 'نشر الآن', icon: Globe }),
    show('schedule', a.schedule, { label: 'جدولة النشر', icon: CalendarClock }),
    show('unschedule', a.unschedule, { label: 'إلغاء الجدولة', icon: Undo2 }),
    show('withdraw', a.withdraw, { label: 'سحب من المراجعة', icon: Undo2 }),
    show('return', a.return, { label: 'إعادة للتعديل', icon: Undo2 }),
    show('restore', a.restore, { label: 'استرجاع', icon: RotateCcw }),
    a.assign && { label: 'إسناد إلى…', icon: UserPlus, onClick: assign },
    show(it.pinned ? 'unpin' : 'pin', a.pin, { label: it.pinned ? 'إلغاء التثبيت' : 'تثبيت في الأعلى', icon: Pin }),
    show(it.featured ? 'unfeature' : 'feature', a.pin, { label: it.featured ? 'إلغاء التمييز' : 'تمييز', icon: Star }),
    show('duplicate', a.duplicate, { label: 'إنشاء نسخة', icon: Copy }),
    show('archive', a.archive, { label: 'أرشفة', icon: Archive }),
    show('unpublish', a.unpublish, { label: 'إلغاء النشر', icon: EyeOff, danger: true }),
    show('trash', a.trash, { label: 'حذف', icon: Trash2, danger: true }),
  ]
}

import type { Content, NavItem } from '../content/types'

export const PAGES_TITLE = { ar: 'صفحات الموقع', en: 'Site pages' }

/** Inner pages that `shown` does not link to already. */
export const otherPages = (t: Content, shown: NavItem[]) => (t.pages ?? []).filter((p) => !shown.some((x) => x.href === p.href))

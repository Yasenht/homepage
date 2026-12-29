import { api } from './api'
import { ApiError } from './http'
import type { ContentType, Page, PublicItem } from './types'

type Query = Parameters<typeof api.public.list>[1]

/** Pinned first, then the latest. */
export const byNewest = (a: PublicItem, b: PublicItem) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt)

/** The most the server gives at a time. */
const MAX = 100

/**
 * Posts used to be a type of their own. The dashboard has only news now; what visitors could already read stays in
 * the news until the server turns it into news (BACKEND_NEWS_ONLY.md). Remove everything that uses this after that.
 */
export const OLD_POSTS = 'posts' as ContentType

export const oldPosts = (q: Query): Promise<Page<PublicItem>> =>
  api.public.list(OLD_POSTS, q).catch((e: unknown) => {
    // The server no longer has the type.
    if (e instanceof ApiError && e.status === 404) return { totalCount: 0, results: [] }
    throw e
  })

async function firstOf(list: (q: Query) => Promise<Page<PublicItem>>, q: Query, limit: number) {
  const parts = Array.from({ length: Math.ceil(limit / MAX) }, (_, i) => list({ ...q, offset: i * MAX, limit: Math.min(MAX, limit - i * MAX) }))
  const pages = await Promise.all(parts)
  return { totalCount: pages[0].totalCount, results: pages.flatMap((p) => p.results) }
}

export async function allNews(q: Query, limit: number) {
  const [news, old] = await Promise.all([firstOf((x) => api.public.list('news', x), q, limit), firstOf(oldPosts, q, limit)])
  return { totalCount: news.totalCount + old.totalCount, results: [...news.results, ...old.results].sort(byNewest).slice(0, limit) }
}

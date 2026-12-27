import { api } from './api'
import type { PublicItem } from './types'

type Query = Parameters<typeof api.public.list>[1]

/** Pinned first, then the latest. */
export const byNewest = (a: PublicItem, b: PublicItem) => Number(b.pinned) - Number(a.pinned) || b.publishedAt.localeCompare(a.publishedAt)

/** The most the server gives at a time. */
const MAX = 100

async function firstOf(type: 'news' | 'posts', q: Query, limit: number) {
  const parts = Array.from({ length: Math.ceil(limit / MAX) }, (_, i) => api.public.list(type, { ...q, offset: i * MAX, limit: Math.min(MAX, limit - i * MAX) }))
  const pages = await Promise.all(parts)
  return { totalCount: pages[0].totalCount, results: pages.flatMap((p) => p.results) }
}

/** Staff write news and posts apart; visitors read them as one list. */
export async function allNews(q: Query, limit: number) {
  const [news, posts] = await Promise.all([firstOf('news', q, limit), firstOf('posts', q, limit)])
  return { totalCount: news.totalCount + posts.totalCount, results: [...news.results, ...posts.results].sort(byNewest).slice(0, limit) }
}

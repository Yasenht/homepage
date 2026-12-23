/** Forwards /api to the server, so that the website and its API share one address. */
const unavailable = () =>
  Response.json(
    { status: false, message: 'تعذر الاتصال بالخادم. حاول بعد قليل.', errors: {} },
    { status: 502, headers: { 'cache-control': 'no-store' } },
  )

export default {
  async fetch(request, env) {
    const { pathname, search } = new URL(request.url)

    if (!pathname.startsWith('/api/')) return env.ASSETS.fetch(request)

    const headers = new Headers(request.headers)
    // Always overwritten: a visitor could send these too
    headers.set('x-client-ip', request.headers.get('cf-connecting-ip') ?? '')
    headers.set('x-proxy-key', env.PROXY_KEY ?? '')

    try {
      return await fetch(env.API_ORIGIN + pathname + search, {
        method: request.method,
        headers,
        body: request.body,
        redirect: 'manual',
      })
    } catch {
      return unavailable()
    }
  },
}

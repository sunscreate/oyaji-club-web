/// <reference lib="webworker" />
import { precacheAndRoute } from 'workbox-precaching'

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: Array<unknown> }

// ビルド時にプリキャッシュ対象が self.__WB_MANIFEST に注入される（このリテラルが必要）
precacheAndRoute(self.__WB_MANIFEST)

self.addEventListener('push', (event) => {
  const e = event as unknown as { data?: { json: () => unknown }; waitUntil: (p: Promise<unknown>) => void }
  let data: { title?: string; body?: string; url?: string } = {}
  try { data = (e.data ? e.data.json() : {}) as { title?: string; body?: string; url?: string } } catch { data = {} }
  const title = data.title || 'おやじ倶楽部'
  const body = data.body || ''
  const url = data.url || '/oyaji-club-web/#/home'
  e.waitUntil((async () => {
    await self.registration.showNotification(title, {
      body,
      icon: '/oyaji-club-web/pwa-192x192.png',
      badge: '/oyaji-club-web/pwa-192x192.png',
      data: { url },
    })
    try {
      await (self.navigator as unknown as { setAppBadge?: (n?: number) => Promise<void> }).setAppBadge?.(1)
    } catch { /* 未対応は無視 */ }
  })())
})

self.addEventListener('notificationclick', (event) => {
  const e = event as unknown as { notification: { close: () => void; data?: { url?: string } }; waitUntil: (p: Promise<unknown>) => void }
  e.notification.close()
  const url = (e.notification.data && e.notification.data.url) || '/oyaji-club-web/#/home'
  e.waitUntil((async () => {
    const list = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
    for (const client of list) {
      try { await (client as WindowClient).navigate(url) } catch { /* ignore */ }
      return (client as WindowClient).focus()
    }
    return self.clients.openWindow(url)
  })())
})

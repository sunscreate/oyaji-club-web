import { supabase } from './supabase'

// VAPID 公開鍵（公開情報なのでクライアントに置いてよい）
const VAPID_PUBLIC = 'BJljYq5XMbUGV0_731IozOELEr_7yxFEyzSlap-p8vXBhBGHNSqhcAWVM_oPtxnIociixsS3c57i5XH3r000iV8'

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const raw = atob(base64)
  const buffer = new ArrayBuffer(raw.length)
  const arr = new Uint8Array(buffer)
  for (let i = 0; i < raw.length; i++) arr[i] = raw.charCodeAt(i)
  return arr
}

export type PushStatus = 'unsupported' | 'denied' | 'subscribed' | 'default'

export function pushSupported(): boolean {
  return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export async function getPushStatus(): Promise<PushStatus> {
  if (!pushSupported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  try {
    const reg = await navigator.serviceWorker.getRegistration()
    const sub = await reg?.pushManager.getSubscription()
    return sub ? 'subscribed' : 'default'
  } catch {
    return 'default'
  }
}

export async function enablePush(profileId: string): Promise<{ ok: boolean; reason?: string }> {
  if (!pushSupported()) return { ok: false, reason: 'unsupported' }
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return { ok: false, reason: 'denied' }
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC),
    })
  }
  const jsonSub = sub.toJSON()
  const endpoint = sub.endpoint
  const p256dh = jsonSub.keys?.p256dh
  const auth = jsonSub.keys?.auth
  if (!endpoint || !p256dh || !auth) return { ok: false, reason: 'subscribe_failed' }
  const { error } = await supabase.from('push_subscriptions').upsert(
    { profile_id: profileId, endpoint, p256dh, auth, user_agent: navigator.userAgent },
    { onConflict: 'endpoint' },
  )
  if (error) return { ok: false, reason: 'save_failed' }
  return { ok: true }
}

/** 全員にプッシュ通知を送る（お世話係のみ・Edge Function 経由）。失敗は致命的でない。 */
export async function notifyAll(title: string, body: string, url: string): Promise<void> {
  try {
    await supabase.functions.invoke('send-push', { body: { title, body, url } })
  } catch {
    /* 通知送信の失敗は投稿/公開の成否に影響させない */
  }
}

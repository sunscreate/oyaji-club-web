import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { enablePush, getPushStatus, type PushStatus } from '../lib/push'

export default function PushButton() {
  const { profile } = useAuth()
  const [status, setStatus] = useState<PushStatus | 'loading'>('loading')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getPushStatus().then(setStatus).catch(() => setStatus('unsupported'))
  }, [])

  if (!profile?.id) return null
  if (status === 'loading' || status === 'unsupported' || status === 'subscribed') return null

  async function onClick() {
    if (!profile?.id) return
    setBusy(true)
    const r = await enablePush(profile.id)
    setBusy(false)
    setStatus(r.ok ? 'subscribed' : r.reason === 'denied' ? 'denied' : 'default')
  }

  if (status === 'denied') {
    return (
      <div className="rounded-2xl bg-gray-100 px-4 py-3 text-sm text-gray-600">
        通知がブロックされています。端末の設定でこのアプリの通知を許可すると、お知らせや新しいイベントをお届けできます。
      </div>
    )
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      className="flex w-full items-center justify-center gap-2 rounded-2xl bg-brand-red px-5 py-4 text-base font-bold text-white shadow-sm active:scale-[0.98] disabled:opacity-50"
    >
      🔔 {busy ? '設定中…' : 'お知らせ・イベントの通知を受け取る'}
    </button>
  )
}

import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { notifyAll } from '../../lib/push'
import { Button, Card, EmptyState, Field, Input, PageTitle, Spinner, Textarea } from '../../components/ui'

interface Ann { id: string; title: string; content: string; created_at: string }

export default function StaffAnnouncements() {
  const { profile } = useAuth()
  const [rows, setRows] = useState<Ann[]>([])
  const [loading, setLoading] = useState(true)
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [busy, setBusy] = useState(false)
  const [posted, setPosted] = useState(false)

  const load = useCallback(async () => {
    const { data } = await supabase.from('announcements').select('*').order('created_at', { ascending: false })
    setRows((data ?? []) as Ann[])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function add(e: React.FormEvent) {
    e.preventDefault()
    const t = title.trim()
    const c = content.trim()
    if (!t || !c) return
    setBusy(true)
    setPosted(false)
    await supabase.from('announcements').insert({ title: t, content: c, created_by: profile?.id ?? null })
    // 公開の瞬間に全員へプッシュ通知
    await notifyAll('新しいお知らせ', t, '/oyaji-club-web/#/news')
    setTitle(''); setContent(''); setBusy(false)
    setPosted(true)
    await load()
  }

  async function remove(id: string) {
    await supabase.from('announcements').delete().eq('id', id)
    await load()
  }

  if (loading) return <Spinner />

  return (
    <div className="space-y-4">
      <Link to="/staff" className="text-sm text-gray-500">← ダッシュボード</Link>
      <PageTitle>お知らせ管理</PageTitle>

      <Card>
        <form onSubmit={add} className="space-y-3">
          <Field label="タイトル"><Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="次回イベントのお知らせ" required /></Field>
          <Field label="内容"><Textarea rows={4} value={content} onChange={(e) => setContent(e.target.value)} required /></Field>
          <Button type="submit" disabled={busy}>{busy ? '…' : '投稿する'}</Button>
          {posted && <p className="rounded-xl bg-yellow-50 px-4 py-3 text-sm font-bold text-gray-800">投稿しました。ホーム上部に表示され、通知をオンにしている人へプッシュ通知を送りました。</p>}
        </form>
      </Card>

      {rows.length === 0 ? (
        <EmptyState>お知らせはまだありません。</EmptyState>
      ) : (
        rows.map((a) => (
          <Card key={a.id}>
            <p className="text-xs text-gray-400">{new Date(a.created_at).toLocaleDateString('ja-JP')}</p>
            <h3 className="font-extrabold">{a.title}</h3>
            <p className="mt-1 whitespace-pre-wrap text-gray-700">{a.content}</p>
            <button onClick={() => remove(a.id)} className="mt-2 text-sm text-gray-400">削除</button>
          </Card>
        ))
      )}
    </div>
  )
}

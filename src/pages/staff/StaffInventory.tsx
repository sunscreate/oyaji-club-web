import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { Button, Card, EmptyState, Field, Input, PageTitle, Spinner, Textarea } from '../../components/ui'

interface Item {
  id: string
  name: string
  quantity: number
  unit: string | null
  location: string | null
  min_quantity: number | null
  note: string | null
}

const isLow = (it: Item) => it.min_quantity != null && it.quantity <= it.min_quantity

export default function StaffInventory() {
  const [items, setItems] = useState<Item[]>([])
  const [loading, setLoading] = useState(true)
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [confirmId, setConfirmId] = useState<string | null>(null)

  const load = useCallback(async () => {
    const { data } = await supabase.from('inventory_items').select('*').order('name')
    setItems((data ?? []) as Item[])
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function adjust(it: Item, delta: number) {
    const next = Math.max(0, it.quantity + delta)
    setItems((cur) => cur.map((x) => (x.id === it.id ? { ...x, quantity: next } : x)))
    await supabase.from('inventory_items').update({ quantity: next, updated_at: new Date().toISOString() }).eq('id', it.id)
  }

  function setQtyLocal(id: string, v: string) {
    const n = v === '' ? 0 : Math.max(0, Math.floor(Number(v) || 0))
    setItems((cur) => cur.map((x) => (x.id === id ? { ...x, quantity: n } : x)))
  }

  async function commitQty(id: string) {
    const it = items.find((x) => x.id === id)
    if (!it) return
    await supabase.from('inventory_items').update({ quantity: it.quantity, updated_at: new Date().toISOString() }).eq('id', id)
  }

  async function remove(id: string) {
    await supabase.from('inventory_items').delete().eq('id', id)
    setConfirmId(null)
    await load()
  }

  if (loading) return <Spinner />

  const filtered = items.filter((it) => {
    const k = q.trim()
    if (!k) return true
    return it.name.includes(k) || (it.location ?? '').includes(k)
  })
  const lowCount = items.filter(isLow).length

  return (
    <div className="space-y-4">
      <Link to="/staff" className="text-sm text-gray-500">← ダッシュボード</Link>
      <PageTitle>備品・在庫管理</PageTitle>

      <Card>
        <div className="grid grid-cols-2 gap-2 text-center">
          <div className="rounded-xl bg-gray-50 py-3"><p className="text-2xl font-extrabold">{items.length}</p><p className="text-xs text-gray-500">品目数</p></div>
          <div className="rounded-xl bg-gray-50 py-3"><p className={`text-2xl font-extrabold ${lowCount > 0 ? 'text-brand-red' : ''}`}>{lowCount}</p><p className="text-xs text-gray-500">在庫わずか</p></div>
        </div>
      </Card>

      <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="品名・保管場所で検索" />

      {adding ? (
        <Card><ItemForm onCancel={() => setAdding(false)} onSaved={async () => { setAdding(false); await load() }} /></Card>
      ) : (
        <Button variant="secondary" onClick={() => setAdding(true)}>＋ 備品を追加</Button>
      )}

      {filtered.length === 0 ? (
        <EmptyState>{items.length === 0 ? 'まだ備品が登録されていません。' : '該当する備品がありません。'}</EmptyState>
      ) : (
        <div className="space-y-2">
          {filtered.map((it) => (
            <Card key={it.id}>
              {editingId === it.id ? (
                <ItemForm initial={it} onCancel={() => setEditingId(null)} onSaved={async () => { setEditingId(null); await load() }} />
              ) : (
                <div>
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <p className="text-lg font-bold">{it.name}</p>
                      <p className="text-sm text-gray-500">
                        {it.location ? `📍 ${it.location}` : ''}
                        {it.location && isLow(it) ? ' ・ ' : ''}
                        {isLow(it) && <span className="font-bold text-brand-red">在庫わずか</span>}
                      </p>
                      {it.note && <p className="mt-1 text-sm text-gray-500">{it.note}</p>}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button onClick={() => adjust(it, -1)} aria-label="減らす" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-xl font-bold text-gray-700 active:scale-95">−</button>
                      <input
                        type="number"
                        inputMode="numeric"
                        aria-label="数量"
                        value={it.quantity}
                        onChange={(e) => setQtyLocal(it.id, e.target.value)}
                        onBlur={() => commitQty(it.id)}
                        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
                        className="w-16 rounded-lg border border-gray-300 px-1 py-1.5 text-center text-xl font-extrabold tabular-nums outline-none focus:border-brand-red"
                      />
                      {it.unit && <span className="text-xs text-gray-500">{it.unit}</span>}
                      <button onClick={() => adjust(it, 1)} aria-label="増やす" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-red text-xl font-bold text-white active:scale-95">＋</button>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    {it.min_quantity != null && <span className="text-xs text-gray-400">目安: {it.min_quantity}{it.unit ?? ''}以下で警告</span>}
                    <button onClick={() => setEditingId(it.id)} className="ml-auto text-sm font-bold text-brand-red">編集</button>
                    {confirmId === it.id ? (
                      <span className="flex items-center gap-2">
                        <button onClick={() => remove(it.id)} className="text-sm font-bold text-brand-red">削除する</button>
                        <button onClick={() => setConfirmId(null)} className="text-sm text-gray-500">やめる</button>
                      </span>
                    ) : (
                      <button onClick={() => setConfirmId(it.id)} className="text-sm text-gray-400">削除</button>
                    )}
                  </div>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}

function ItemForm({ initial, onCancel, onSaved }: { initial?: Item; onCancel: () => void; onSaved: () => Promise<void> }) {
  const [name, setName] = useState(initial?.name ?? '')
  const [quantity, setQuantity] = useState(initial ? String(initial.quantity) : '')
  const [unit, setUnit] = useState(initial?.unit ?? '')
  const [location, setLocation] = useState(initial?.location ?? '')
  const [minQty, setMinQty] = useState(initial?.min_quantity != null ? String(initial.min_quantity) : '')
  const [note, setNote] = useState(initial?.note ?? '')
  const [busy, setBusy] = useState(false)

  async function save(e: React.FormEvent) {
    e.preventDefault()
    if (!name.trim()) return
    setBusy(true)
    const payload = {
      name: name.trim(),
      quantity: Number(quantity) || 0,
      unit: unit.trim() || null,
      location: location.trim() || null,
      min_quantity: minQty === '' ? null : Number(minQty) || 0,
      note: note.trim() || null,
      updated_at: new Date().toISOString(),
    }
    if (initial) {
      await supabase.from('inventory_items').update(payload).eq('id', initial.id)
    } else {
      await supabase.from('inventory_items').insert(payload)
    }
    setBusy(false)
    await onSaved()
  }

  return (
    <form onSubmit={save} className="space-y-3">
      {initial && <p className="text-sm font-bold text-gray-500">備品を編集</p>}
      <Field label="品名"><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="テント" required /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="数量"><Input type="number" inputMode="numeric" value={quantity} onChange={(e) => setQuantity(e.target.value)} placeholder="0" /></Field>
        <Field label="単位"><Input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="個 / 本 / 箱" /></Field>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="保管場所"><Input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="倉庫B" /></Field>
        <Field label="在庫わずかの目安"><Input type="number" inputMode="numeric" value={minQty} onChange={(e) => setMinQty(e.target.value)} placeholder="任意" /></Field>
      </div>
      <Field label="備考"><Textarea rows={2} value={note} onChange={(e) => setNote(e.target.value)} /></Field>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy ? '…' : initial ? '保存' : '追加'}</Button>
        <Button type="button" variant="ghost" onClick={onCancel}>キャンセル</Button>
      </div>
    </form>
  )
}

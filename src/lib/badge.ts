import { supabase } from './supabase'

type BadgeNav = Navigator & {
  setAppBadge?: (n?: number) => Promise<void>
  clearAppBadge?: () => Promise<void>
}

/** アプリアイコンのバッジを設定（未対応環境は無視）。0以下はクリア。 */
export function setBadge(n: number): void {
  try {
    const nav = navigator as BadgeNav
    if (n > 0) nav.setAppBadge?.(n)
    else nav.clearAppBadge?.()
  } catch {
    /* 未対応ブラウザは無視 */
  }
}

const EPOCH = '1970-01-01T00:00:00.000Z'

export interface BadgeProfile {
  id: string
  household_id: string | null
}

/** 未読お知らせ数 */
async function unreadAnnouncements(profileId: string): Promise<number> {
  const { data: seenRow } = await supabase
    .from('profile_notification_reads')
    .select('announcements_seen_at')
    .eq('profile_id', profileId)
    .maybeSingle()
  const seen = (seenRow as { announcements_seen_at: string | null } | null)?.announcements_seen_at ?? EPOCH
  const { count } = await supabase
    .from('announcements')
    .select('id', { count: 'exact', head: true })
    .gt('created_at', seen)
  return count ?? 0
}

/** 次回イベントの参加可否が未回答なら1、回答済み・対象なしは0 */
async function unansweredNextEvent(householdId: string | null): Promise<number> {
  if (!householdId) return 0
  const today = new Date().toISOString().slice(0, 10)
  const { data } = await supabase
    .from('events')
    .select('id,attendance_enabled')
    .eq('status', 'published')
    .gte('event_date', today)
    .order('event_date', { ascending: true })
    .limit(1)
  const row = (data ?? [])[0] as { id: string; attendance_enabled: boolean } | undefined
  if (!row || !row.attendance_enabled) return 0
  const { count } = await supabase
    .from('participations')
    .select('id', { count: 'exact', head: true })
    .eq('event_id', row.id)
    .eq('household_id', householdId)
  return (count ?? 0) > 0 ? 0 : 1
}

/** 未読お知らせ＋次回イベント未回答 を合算してアイコンバッジに反映する */
export async function syncAppBadge(profile: BadgeProfile): Promise<number> {
  try {
    const [a, b] = await Promise.all([
      unreadAnnouncements(profile.id),
      unansweredNextEvent(profile.household_id),
    ])
    const n = a + b
    setBadge(n)
    return n
  } catch {
    return 0
  }
}

/** お知らせを既読にして、バッジを再計算（未回答が残っていれば保持） */
export async function markAnnouncementsSeen(profile: BadgeProfile): Promise<void> {
  const now = new Date().toISOString()
  await supabase
    .from('profile_notification_reads')
    .upsert({ profile_id: profile.id, announcements_seen_at: now, updated_at: now }, { onConflict: 'profile_id' })
  await syncAppBadge(profile)
}

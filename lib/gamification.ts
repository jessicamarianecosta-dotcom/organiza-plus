import { SupabaseClient } from '@supabase/supabase-js'

// Gamificação da Jornada: pontua participação e constância, nunca
// resultado clínico. Chamado depois de cada novo registro do paciente.
// Silencioso em erro — uma conquista perdida não pode travar o fluxo do
// paciente.

const ACHIEVEMENTS: Record<string, { label: string; icon: string }> = {
  first_entry: { label: 'Primeiro registro', icon: '🌱' },
  streak_3:    { label: '3 dias seguidos', icon: '🔥' },
  streak_7:    { label: '7 dias seguidos', icon: '⭐' },
  streak_30:   { label: '30 dias seguidos', icon: '🏆' },
  entries_10:  { label: '10 registros', icon: '📈' },
  entries_50:  { label: '50 registros', icon: '💎' },
}

export async function awardAchievements(admin: SupabaseClient, journeyId: string) {
  try {
    const { data: entries } = await admin
      .from('journey_entries')
      .select('entry_date')
      .eq('journey_id', journeyId)
      .order('entry_date', { ascending: false })
      .limit(60)

    if (!entries || !entries.length) return

    const toAward: string[] = []
    if (entries.length === 1) toAward.push('first_entry')
    if (entries.length >= 10) toAward.push('entries_10')
    if (entries.length >= 50) toAward.push('entries_50')

    // Sequência de dias distintos consecutivos (contando hoje para trás).
    const days = Array.from(new Set(entries.map(e => e.entry_date))).sort().reverse()
    let streak = 0
    const cursor = new Date()
    for (const d of days) {
      const expected = cursor.toISOString().slice(0, 10)
      if (d === expected) { streak++; cursor.setDate(cursor.getDate() - 1) }
      else break
    }
    if (streak >= 3) toAward.push('streak_3')
    if (streak >= 7) toAward.push('streak_7')
    if (streak >= 30) toAward.push('streak_30')

    for (const key of toAward) {
      const def = ACHIEVEMENTS[key]
      if (!def) continue
      await admin.from('journey_achievements')
        .upsert({ journey_id: journeyId, achievement_key: key, label: def.label, icon: def.icon }, { onConflict: 'journey_id,achievement_key', ignoreDuplicates: true })
    }
  } catch (e) {
    console.error('[gamification] awardAchievements failed (não bloqueia o fluxo):', e)
  }
}

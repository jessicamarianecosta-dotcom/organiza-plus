import { SupabaseClient } from '@supabase/supabase-js'

// Centraliza a verificação de limites comerciais (plano + adicionais).
// Nunca espalhar números de limite no código: eles vêm sempre de
// plan_entitlements / addon_catalog / subscription_addons (ver migrations
// em supabase/migrations/20261224120300_commercial.sql), lidos aqui pela
// view account_entitlements. Chamar SEMPRE no servidor antes de permitir
// uma ação que consome capacidade (ex.: ativar uma nova Jornada) — o
// frontend só espelha o resultado para exibir a barra de uso.

export type EntitlementCheck = {
  allowed: boolean
  reason?: string
  journeyPatientLimit: number
  activeJourneys: number
  storageLimitMb: number
  storageUsedMb: number
}

export async function checkJourneyCapacity(
  supabaseAdmin: SupabaseClient,
  professionalId: string,
): Promise<EntitlementCheck> {
  const [{ data: ent, error: entErr }, { data: usage, error: usageErr }] = await Promise.all([
    supabaseAdmin.from('account_entitlements').select('*').eq('professional_id', professionalId).single(),
    supabaseAdmin.from('account_usage').select('*').eq('professional_id', professionalId).single(),
  ])

  if (entErr || usageErr || !ent || !usage) {
    return { allowed: false, reason: 'Não foi possível verificar os limites da conta.', journeyPatientLimit: 0, activeJourneys: 0, storageLimitMb: 0, storageUsedMb: 0 }
  }

  const storageUsedMb = Math.round((usage.storage_used_bytes / (1024 * 1024)) * 100) / 100

  if (ent.journey_patient_limit <= 0) {
    return { allowed: false, reason: 'O plano atual não inclui o Organiza+ Jornada. Faça upgrade para o plano Jornada.', journeyPatientLimit: 0, activeJourneys: usage.active_journeys, storageLimitMb: ent.storage_limit_mb, storageUsedMb }
  }

  if (usage.active_journeys >= ent.journey_patient_limit) {
    return { allowed: false, reason: `Limite de ${ent.journey_patient_limit} pacientes com Jornada ativa atingido. Contrate um pacote adicional para liberar mais vagas.`, journeyPatientLimit: ent.journey_patient_limit, activeJourneys: usage.active_journeys, storageLimitMb: ent.storage_limit_mb, storageUsedMb }
  }

  return { allowed: true, journeyPatientLimit: ent.journey_patient_limit, activeJourneys: usage.active_journeys, storageLimitMb: ent.storage_limit_mb, storageUsedMb }
}

export async function checkStorageCapacity(
  supabaseAdmin: SupabaseClient,
  professionalId: string,
  incomingBytes: number,
): Promise<{ allowed: boolean; reason?: string }> {
  const [{ data: ent }, { data: usage }] = await Promise.all([
    supabaseAdmin.from('account_entitlements').select('storage_limit_mb').eq('professional_id', professionalId).single(),
    supabaseAdmin.from('account_usage').select('storage_used_bytes').eq('professional_id', professionalId).single(),
  ])
  if (!ent || !usage) return { allowed: false, reason: 'Não foi possível verificar o limite de armazenamento.' }

  const limitBytes = ent.storage_limit_mb * 1024 * 1024
  if (usage.storage_used_bytes + incomingBytes > limitBytes) {
    return { allowed: false, reason: 'Limite de armazenamento da Jornada atingido. Contrate um pacote adicional de armazenamento.' }
  }
  return { allowed: true }
}

/** Avisos de uso para exibir no painel (80/90/100%). */
export function usagePct(used: number, limit: number): number {
  if (limit <= 0) return 0
  return Math.min(100, Math.round((used / limit) * 100))
}

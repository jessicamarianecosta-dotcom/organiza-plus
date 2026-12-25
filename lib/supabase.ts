import { createBrowserClient } from '@supabase/ssr'
import type { User } from '@supabase/supabase-js'

export const supabase = createBrowserClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
)

// A hung/blocked request (bad network, stale session token) left pages stuck
// on their "checking session" spinner forever (e.g. /cadastro). Wrap any
// promise that gates page render with this so it always settles.
export function withTimeout<T>(promise: PromiseLike<T>, timeoutMs = 6000): Promise<T> {
  return Promise.race([
    Promise.resolve(promise),
    new Promise<never>((_, reject) => setTimeout(() => reject(new Error('timeout')), timeoutMs)),
  ])
}

// Every page-mount auth check should use this instead of calling
// supabase.auth.getUser() directly — see withTimeout above.
export async function getUserSafe(timeoutMs = 6000): Promise<{ user: User | null }> {
  try {
    const { data } = await withTimeout(supabase.auth.getUser(), timeoutMs)
    return { user: data.user }
  } catch {
    return { user: null }
  }
}

export type Profile = {
  id: string
  name: string
  slug: string
  profession: string
  bio: string | null
  photo_url: string | null
  whatsapp: string | null
  city: string | null
  state: string | null
  specialties: string[] | null
  online: boolean
  in_person: boolean
  plan: 'basic' | 'premium'
  plan_active: boolean
  crm_cro_crp: string | null
  instagram: string | null
  // modality & pricing
  online_platform: string | null
  online_price: number | null
  presential_price: number | null
  clinic_name: string | null
  clinic_address: string | null
  clinic_maps_link: string | null
  theme_color: string | null
  onboarding_done: boolean
  email: string | null
  created_at: string
  gallery_urls: string[]
  intro_video_url: string | null
  testimonials: Testimonial[]
  font_style: string | null
  hidden_sections: string[]
  advance_policy: 'none' | 'fixed' | 'percent' | 'full'
  advance_fixed_value: number | null
  advance_percent: number | null
  pix_key: string | null
}

export type Testimonial = {
  name: string
  text: string
}

export type Availability = {
  id: string
  professional_id: string
  day_of_week: number
  start_time: string
  end_time: string
  slot_minutes: number
  active: boolean
}

export type Appointment = {
  id: string
  professional_id: string
  client_name: string
  client_phone: string
  client_email: string | null
  appt_date: string
  appt_time: string
  notes: string | null
  status: 'pending' | 'confirmed' | 'cancelled' | 'completed' | 'no_show'
  notified_wpp: boolean
  confirmed_at: string | null
  appointment_type: 'online' | 'presencial' | null
  appointment_price: number | null
  meeting_link: string | null
  created_at: string
  advance_requested: number | null
  advance_paid: number
  payment_status: 'none' | 'pending_advance' | 'advance_paid' | 'paid_full'
  payment_method: 'pix' | 'dinheiro' | 'transferencia' | 'cartao' | 'link' | 'outro' | null
  payment_date: string | null
  billing_policy_id: string | null
  billing_policy_snapshot: { id: string, name: string, type: BillingPolicy['type'], fixed_value: number | null, percent: number | null } | null
}

export type BillingPolicy = {
  id: string
  professional_id: string
  name: string
  type: 'none' | 'fixed' | 'percent' | 'full'
  fixed_value: number | null
  percent: number | null
  is_default: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

export type FinancialTransaction = {
  id: string
  professional_id: string
  appointment_id: string | null
  type: 'receita' | 'despesa'
  amount: number
  description: string | null
  category: string | null
  payment_method: string | null
  occurred_at: string
  created_at: string
}

export const PAYMENT_METHOD_LABELS: Record<string, string> = {
  pix: 'Pix',
  dinheiro: 'Dinheiro',
  transferencia: 'Transferência',
  cartao: 'Cartão',
  link: 'Link de pagamento',
  outro: 'Outro',
}

export const FINANCIAL_CATEGORIES: Record<'receita'|'despesa', string[]> = {
  receita: ['Consulta/Serviço', 'Adiantamento', 'Pacote', 'Produto', 'Outros'],
  despesa: ['Aluguel', 'Material', 'Marketing', 'Impostos', 'Equipamentos', 'Outros'],
}

export function computeAdvanceAmount(
  policy: Profile['advance_policy'] | undefined | null,
  fixedValue: number | null | undefined,
  percent: number | null | undefined,
  price: number,
): { amount: number; isFull: boolean } | null {
  if (!policy || policy === 'none' || !price) return null
  if (policy === 'full') return { amount: price, isFull: true }
  if (policy === 'fixed' && fixedValue) return { amount: Math.min(fixedValue, price), isFull: fixedValue >= price }
  if (policy === 'percent' && percent) {
    const amount = Math.round(price * (percent / 100) * 100) / 100
    return { amount, isFull: amount >= price }
  }
  return null
}

export type NotificationLog = {
  id: string
  appointment_id: string | null
  professional_id: string | null
  channel: 'email' | 'whatsapp'
  recipient: string
  event_type: string
  status: 'sent' | 'failed' | 'skipped'
  error_message: string | null
  metadata: Record<string, unknown>
  created_at: string
}

export type BlockedDate = {
  id: string
  professional_id: string
  blocked_date: string
  reason: string | null
}

export type ScheduleBreak = {
  id: string
  professional_id: string
  weekday: number
  start_time: string
  end_time: string
  description: string | null
  created_at: string
}

export type Integration = {
  id: string
  user_id: string
  provider: 'whatsapp' | 'email' | 'sms' | 'telegram'
  provider_type: string | null
  status: 'active' | 'inactive' | 'error'
  config_json: Record<string, unknown>
  last_used_at: string | null
  created_at: string
  updated_at: string
}

// ── Serviços ─────────────────────────────────────────────────────────────
export type Service = {
  id: string
  professional_id: string
  name: string
  description: string | null
  duration_minutes: number
  price: number | null
  modality: 'presencial' | 'online' | 'ambos'
  active: boolean
  sort_order: number
  created_at: string
  updated_at: string
}

// ── Pacientes ────────────────────────────────────────────────────────────
export type Patient = {
  id: string
  professional_id: string
  name: string
  phone: string
  email: string | null
  birth_date: string | null
  notes: string | null
  status: 'active' | 'archived'
  emergency_contact_name: string | null
  emergency_contact_phone: string | null
  therapeutic_goals: string | null
  follow_up_status: 'active' | 'paused' | 'ended'
  cpf: string | null
  created_at: string
  updated_at: string
}

export type PatientDocument = {
  id: string
  patient_id: string
  professional_id: string
  file_url: string
  file_name: string
  file_type: string | null
  file_size_bytes: number | null
  document_type: 'documento' | 'encaminhamento' | 'relatorio' | 'consentimento' | 'contrato'
  created_at: string
}

// ── Painel de Psicologia: prontuário clínico e anotações privativas ──────
export type ClinicalRecord = {
  id: string
  patient_id: string
  professional_id: string
  appointment_id: string | null
  session_date: string
  themes_worked: string | null
  evolution: string | null
  objectives: string | null
  clinical_notes: string | null
  agreements: string | null
  created_at: string
  updated_at: string
}

export type Receipt = {
  id: string
  professional_id: string
  patient_name: string
  patient_phone: string
  patient_cpf: string | null
  amount: number
  period_label: string
  status: 'to_issue' | 'issued'
  created_at: string
  issued_at: string | null
}

export type PrivateNote = {
  id: string
  patient_id: string
  professional_id: string
  content: string
  created_at: string
  updated_at: string
}

// ── Organiza+ Jornada ────────────────────────────────────────────────────
export type Journey = {
  id: string
  professional_id: string
  patient_id: string
  profession_template: string
  status: 'active' | 'archived'
  access_token: string
  token_expires_at: string | null
  gamification_enabled: boolean
  verification_method: 'none' | 'birth_date' | 'phone_last4'
  consent_accepted_at: string | null
  consent_version: string | null
  created_at: string
  updated_at: string
}

export type JourneyActivityType = {
  id: string
  journey_id: string
  type_key: string
  label: string
  enabled: boolean
  sort_order: number
}

export type JourneyEntry = {
  id: string
  journey_id: string
  type_key: string
  entry_date: string
  data: Record<string, unknown>
  note: string | null
  created_at: string
}

export type JourneyPhoto = {
  id: string
  journey_id: string
  entry_id: string | null
  storage_path: string
  caption: string | null
  file_size_bytes: number
  created_at: string
}

export type JourneyGoal = {
  id: string
  journey_id: string
  kind: 'goal' | 'challenge'
  title: string
  description: string | null
  target_value: number | null
  unit: string | null
  frequency: 'daily' | 'weekly' | 'monthly' | 'once'
  status: 'active' | 'completed' | 'archived'
  created_at: string
}

export type JourneyAchievement = {
  id: string
  journey_id: string
  achievement_key: string
  label: string
  icon: string | null
  earned_at: string
}

// ── Comercial: planos, limites e adicionais ─────────────────────────────
export type PlanEntitlement = {
  plan: 'basic' | 'premium'
  display_name: string
  monthly_price_cents: number
  journey_patient_limit: number
  storage_limit_mb: number
  photos_per_patient_per_month: number
}

export type AddonCatalogItem = {
  id: string
  label: string
  description: string | null
  kind: 'patient_slots' | 'storage_mb'
  amount: number
  monthly_price_cents: number | null
  active: boolean
  sort_order: number
}

export type SubscriptionAddon = {
  id: string
  professional_id: string
  addon_id: string
  status: 'active' | 'cancelled'
  quantity: number
  created_at: string
  cancelled_at: string | null
}

export type AccountEntitlements = {
  professional_id: string
  plan: 'basic' | 'premium'
  journey_patient_limit: number
  storage_limit_mb: number
  photos_per_patient_per_month: number
}

export type AccountUsage = {
  professional_id: string
  active_journeys: number
  storage_used_bytes: number
}

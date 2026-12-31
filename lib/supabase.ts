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
  medical_crm_uf: string | null
  medical_rqe: string | null
  dental_cro_uf: string | null
  dental_rqe: string | null
  vet_crmv_uf: string | null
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
  /** Página pública na versão infantil (fonte arredondada e desenhos). */
  page_kids?: boolean | null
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
  // Painel de Nutrição/Nutrologia: anamnese nutricional
  health_history: string | null
  nutrition_history: string | null
  food_habits: string | null
  routine_notes: string | null
  food_restrictions: string | null
  allergies_intolerances: string | null
  food_preferences: string | null
  medications_supplements: string | null
  nutrition_objectives: string | null
  // Painel de Personal Trainer/Educação Física: anamnese de atividade física
  training_objectives: string | null
  training_history: string | null
  training_experience: string | null
  training_restrictions: string | null
  // Painel de Fisioterapia: anamnese fisioterapêutica
  physio_main_complaint: string | null
  physio_clinical_history: string | null
  physio_injury_history: string | null
  physio_surgery_history: string | null
  physio_reported_conditions: string | null
  physio_medications: string | null
  physio_functional_limitations: string | null
  physio_habitual_activities: string | null
  physio_treatment_objectives: string | null
  physio_manual_cautions: string[] | null
  physio_manual_cautions_notes: string | null
  // Terapias Integrativas: anamnese e cuidados antes da prática
  integrative_reason?: string | null
  integrative_medical_treatment?: string | null
  integrative_medications?: string | null
  integrative_health_notes?: string | null
  integrative_previous_practices?: string | null
  integrative_expectations?: string | null
  integrative_cautions?: string[] | null
  integrative_cautions_notes?: string | null
  // Responsável/representante legal — genérico, usado por qualquer painel pediátrico
  guardian_name: string | null
  guardian_phone: string | null
  guardian_relationship: string | null
  // Painel de Fonoaudiologia: anamnese fonoaudiológica
  fono_main_complaint: string | null
  fono_development_history: string | null
  fono_speech_language_history: string | null
  fono_communication_notes: string | null
  fono_school_history: string | null
  fono_anamnesis_notes: string | null
  // Painel de Terapia Ocupacional: anamnese ocupacional
  occupational_development_history: string | null
  occupational_family_context: string | null
  occupational_school_work_context: string | null
  occupational_functional_complaints: string | null
  occupational_daily_activities_notes: string | null
  occupational_skills_notes: string | null
  occupational_interests: string | null
  occupational_environmental_barriers: string | null
  occupational_anamnesis_notes: string | null
  // Painel de Medicina: histórico médico adicional (histórico geral reaproveita health_history)
  medical_family_history: string | null
  medical_surgical_history: string | null
  medical_relevant_habits: string | null
  medical_anamnesis_notes: string | null
  // Painel de Odontologia: anamnese odontológica (alergias/medicamentos/histórico médico geral reaproveitam patient_allergies/medications/health_history)
  dental_chief_complaint: string | null
  dental_history: string | null
  dental_relevant_habits: string | null
  dental_anamnesis_notes: string | null
  // Painel de Medicina Veterinária: tutor vinculado + histórico geral do animal
  // (alergias/medicamentos reaproveitam patient_allergies/medications)
  vet_tutor_id: string | null
  vet_general_history: string | null
  vet_behavior_notes: string | null
  vet_relevant_habits: string | null
  vet_anamnesis_notes: string | null
  created_at: string
  updated_at: string
}

// ── Painel de Odontologia ──

export type ToothFaceDb = 'mesial' | 'distal' | 'oclusal_incisal' | 'vestibular' | 'lingual_palatina'

export type DentalProcedure = {
  id: string
  professional_id: string
  name: string
  category: string | null
  description: string | null
  estimated_duration_min: number | null
  default_value: number | null
  specialty: string | null
  materials: string | null
  notes: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export type DentalToothRecord = {
  id: string
  patient_id: string
  professional_id: string
  tooth_code: string
  face: ToothFaceDb | null
  condition_type: string
  status: 'identificada' | 'planejada' | 'em_andamento' | 'realizada'
  treatment_item_id: string | null
  record_date: string
  notes: string | null
  created_at: string
}

export type DentalTreatmentPlan = {
  id: string
  patient_id: string
  professional_id: string
  title: string | null
  status: 'ativo' | 'concluido' | 'cancelado'
  notes: string | null
  created_at: string
  updated_at: string
}

export type DentalTreatmentItem = {
  id: string
  treatment_plan_id: string
  tooth_code: string | null
  face: ToothFaceDb | null
  procedure_id: string | null
  procedure_name: string
  priority: string | null
  sequence_order: number
  estimated_value: number | null
  status: 'planejado' | 'em_andamento' | 'concluido' | 'cancelado'
  notes: string | null
  created_at: string
  updated_at: string
}

export type DentalBudget = {
  id: string
  patient_id: string
  professional_id: string
  treatment_plan_id: string | null
  title: string | null
  status: 'elaborado' | 'enviado' | 'aprovado' | 'recusado' | 'vencido'
  payment_terms: string | null
  discount_value: number
  discount_percent: number
  valid_until: string | null
  shared_with_patient: boolean
  decision_at: string | null
  decision_note: string | null
  created_at: string
  updated_at: string
}

export type DentalBudgetItem = {
  id: string
  budget_id: string
  treatment_item_id: string | null
  procedure_name: string
  tooth_code: string | null
  face: ToothFaceDb | null
  quantity: number
  unit_value: number
  notes: string | null
  sort_order: number
}

export type DentalConsultation = {
  id: string
  patient_id: string
  professional_id: string
  appointment_id: string | null
  consultation_date: string
  chief_complaint: string | null
  teeth_examined: string | null
  procedures_performed: string | null
  materials_used: string | null
  conduct: string | null
  guidance: string | null
  prescriptions_summary: string | null
  next_steps: string | null
  notes: string | null
  created_at: string
}

export type DentalImage = {
  id: string
  patient_id: string
  professional_id: string
  tooth_code: string | null
  region: string | null
  procedure_id: string | null
  treatment_item_id: string | null
  image_type: 'foto_intraoral' | 'foto_extraoral' | 'radiografia' | 'panoramica' | 'outro'
  storage_path: string
  file_size_bytes: number
  taken_at: string
  notes: string | null
  created_at: string
}

export type PatientDocument = {
  id: string
  patient_id: string
  professional_id: string
  file_url: string
  file_name: string
  file_type: string | null
  file_size_bytes: number | null
  document_type: 'documento' | 'encaminhamento' | 'relatorio' | 'consentimento' | 'contrato' | 'exame' | 'atestado' | 'receita'
  goal_id: string | null
  session_record_id: string | null
  exam_id: string | null
  created_at: string
}

// ── Painel de Medicina: prontuário eletrônico, anamnese, sinais vitais,
// diagnósticos, medicamentos/alergias, prescrições, exames, documentos,
// encaminhamentos ──────────────────────────────────────────────────────────
export type MedicalAnamnesisTemplate = {
  id: string
  professional_id: string
  specialty: string | null
  title: string
  questions: { key: string; label: string }[]
  is_default: boolean
  created_at: string
  updated_at: string
}

export type MedicalAnamnesisResponse = {
  id: string
  patient_id: string
  professional_id: string
  template_id: string | null
  response_date: string
  answers: Record<string, string>
  created_at: string
}

export type MedicalConsultation = {
  id: string
  patient_id: string
  professional_id: string
  appointment_id: string | null
  consultation_date: string
  reason: string | null
  chief_complaint: string | null
  history_present_illness: string | null
  personal_history: string | null
  family_history: string | null
  review_of_systems: string | null
  physical_exam: string | null
  diagnostic_hypotheses: string | null
  conduct: string | null
  follow_up_plan: string | null
  guidance: string | null
  referrals_summary: string | null
  created_at: string
  updated_at: string
}

export type VitalSigns = {
  id: string
  patient_id: string
  professional_id: string
  consultation_id: string | null
  recorded_at: string
  blood_pressure_systolic: number | null
  blood_pressure_diastolic: number | null
  heart_rate: number | null
  respiratory_rate: number | null
  temperature_c: number | null
  spo2: number | null
  weight_kg: number | null
  height_cm: number | null
  bmi: number | null
  notes: string | null
  created_at: string
}

export type MedicalCondition = {
  id: string
  patient_id: string
  professional_id: string
  name: string
  icd_code: string | null
  classification: string | null
  record_date: string
  status: 'hipotese' | 'confirmado' | 'preexistente'
  notes: string | null
  created_at: string
  updated_at: string
}

export type Medication = {
  id: string
  patient_id: string
  professional_id: string
  name: string
  active_ingredient: string | null
  presentation: string | null
  dosage: string | null
  route: string | null
  frequency: string | null
  start_date: string | null
  end_date: string | null
  prescriber: string | null
  status: 'ativo' | 'suspenso' | 'encerrado'
  notes: string | null
  created_at: string
  updated_at: string
}

export type PatientAllergy = {
  id: string
  patient_id: string
  professional_id: string
  substance: string
  reaction: string | null
  severity: string | null
  record_date: string
  notes: string | null
  created_at: string
}

export type Prescription = {
  id: string
  patient_id: string
  professional_id: string
  issued_at: string
  guidance: string | null
  status: 'emitida' | 'cancelada'
  created_at: string
}

export type PrescriptionItem = {
  id: string
  prescription_id: string
  medication_name: string
  active_ingredient: string | null
  presentation: string | null
  dosage: string | null
  route: string | null
  frequency: string | null
  duration: string | null
  notes: string | null
  sort_order: number
}

export type MedicalExam = {
  id: string
  patient_id: string
  professional_id: string
  category: string | null
  exam_name: string
  institution: string | null
  requested_at: string | null
  performed_at: string | null
  status: 'solicitado' | 'aguardando_resultado' | 'resultado_disponivel' | 'revisado'
  reviewed_at: string | null
  shared_with_patient: boolean
  notes: string | null
  created_at: string
  updated_at: string
}

export type Referral = {
  id: string
  patient_id: string
  professional_id: string
  destination: string
  reason: string | null
  clinical_summary: string | null
  guidance: string | null
  referral_date: string
  status: 'pendente' | 'realizado' | 'cancelado'
  created_at: string
}

export type MedicalDocument = {
  id: string
  patient_id: string
  professional_id: string
  document_type: 'atestado' | 'relatorio' | 'declaracao' | 'solicitacao_exame' | 'orientacao' | 'orientacao_pos_procedimento' | 'personalizado'
  title: string | null
  content: string
  shared_with_patient: boolean
  issued_at: string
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

// ── Painel de Nutrição/Nutrologia ────────────────────────────────────────
export type AnthropometricEvaluation = {
  id: string
  patient_id: string
  professional_id: string
  evaluation_date: string
  weight_kg: number | null
  height_cm: number | null
  imc: number | null
  circumferences: Record<string, number>
  skinfolds: Record<string, number>
  body_fat_pct: number | null
  muscle_mass_kg: number | null
  other_indicators: Record<string, number | string>
  notes: string | null
  created_at: string
  updated_at: string
}

export type BioimpedanceRecord = {
  id: string
  patient_id: string
  professional_id: string
  measured_at: string
  weight_kg: number | null
  body_fat_pct: number | null
  fat_mass_kg: number | null
  muscle_mass_kg: number | null
  body_water_pct: number | null
  visceral_fat: number | null
  basal_metabolism_kcal: number | null
  equipment_name: string | null
  report_document_id: string | null
  other_indicators: Record<string, number | string>
  notes: string | null
  created_at: string
  updated_at: string
}

export type HouseholdMeasure = { label: string; grams: number }

export type FoodItem = {
  id: string
  professional_id: string | null  // null = item de referência global (ex. TACO)
  name: string
  category: string | null
  preparation: 'cru' | 'cozido' | 'preparado' | null
  kcal: number | null
  protein_g: number | null
  carb_g: number | null
  fat_g: number | null
  fiber_g: number | null
  household_measures: HouseholdMeasure[]
  source: 'taco' | 'personalizado'
  source_version: string | null
  active: boolean
  created_at: string
  updated_at: string
}

export type MealPlan = {
  id: string
  patient_id: string
  professional_id: string
  title: string
  status: 'active' | 'archived'
  version: number
  shared_in_journey: boolean
  created_at: string
  updated_at: string
}

export type MealPlanMeal = {
  id: string
  meal_plan_id: string
  name: string
  time: string | null
  sort_order: number
}

export type MealPlanItem = {
  id: string
  meal_id: string
  food_item_id: string | null
  custom_label: string | null
  quantity: number | null
  unit: string | null
  notes: string | null
  sort_order: number
}

export type FoodSubstitutionGroup = {
  id: string
  professional_id: string
  label: string
  created_at: string
}

export type FoodSubstitutionItem = {
  id: string
  group_id: string
  food_item_id: string | null
  custom_label: string | null
  equivalent_quantity: number | null
  unit: string | null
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
  verification_method: 'none' | 'birth_date' | 'phone_last4' | 'contact_code'
  consent_accepted_at: string | null
  consent_version: string | null
  guardian_access_enabled: boolean
  contact_verification_code: string | null
  contact_code_expires_at: string | null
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
  submitted_by: 'paciente' | 'responsavel'
  viewed_at: string | null
  professional_note: string | null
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

export type JourneyAudio = {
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

// ── Painel de Personal Trainer / Educação Física ──

export type ParqAnswer = { key: string; question: string; answer: boolean }

export type ParqResponse = {
  id: string
  patient_id: string
  professional_id: string
  answered_at: string
  version: string
  answers: ParqAnswer[]
  flagged_for_evaluation: boolean
  observations: string | null
  created_at: string
}

export type PhysicalEvaluation = {
  id: string
  patient_id: string
  professional_id: string
  evaluation_date: string
  weight_kg: number | null
  height_cm: number | null
  imc: number | null
  circumferences: Record<string, number>
  skinfolds: Record<string, number>
  body_fat_pct: number | null
  muscle_mass_kg: number | null
  physical_tests: Record<string, string>
  other_indicators: Record<string, number | string>
  notes: string | null
  created_at: string
  updated_at: string
}

export type Exercise = {
  id: string
  professional_id: string | null  // null = item de referência global (seed)
  name: string
  muscle_group: string | null
  category: string | null
  equipment: string | null
  description: string | null
  instructions: string | null
  image_url: string | null
  video_url: string | null
  difficulty: 'iniciante' | 'intermediario' | 'avancado' | null
  variations: string[]
  notes: string | null
  source: 'seed' | 'personalizado'
  active: boolean
  created_at: string
  updated_at: string
}

export type WorkoutPlan = {
  id: string
  patient_id: string
  professional_id: string
  title: string
  status: 'active' | 'archived'
  version: number
  shared_in_journey: boolean
  created_at: string
  updated_at: string
}

export type WorkoutPlanDay = {
  id: string
  workout_plan_id: string
  name: string
  weekday: string | null
  sort_order: number
}

export type WorkoutPlanExercise = {
  id: string
  day_id: string
  exercise_id: string | null
  custom_label: string | null
  sets: number | null
  reps: string | null
  load_kg: number | null
  rest_seconds: number | null
  duration_seconds: number | null
  instructions: string | null
  sort_order: number
}

export type WorkoutSessionLog = {
  id: string
  journey_id: string
  patient_id: string
  professional_id: string
  performed_at: string
  workout_plan_day_id: string | null
  note: string | null
  difficulty: string | null
  felt: string | null
  created_at: string
}

export type WorkoutSessionLogItem = {
  id: string
  session_log_id: string
  exercise_id: string | null
  custom_label: string | null
  sets_done: number | null
  reps_done: string | null
  load_kg_done: number | null
  completed: boolean
  notes: string | null
}

// ── Painel de Fisioterapia ───────────────────────────────────────────────
export type FunctionalEvaluation = {
  id: string
  patient_id: string
  professional_id: string
  evaluation_date: string
  postural_assessment: string | null
  mobility: string | null
  muscle_strength: string | null
  flexibility: string | null
  balance: string | null
  coordination: string | null
  gait: string | null
  functional_tests: Record<string, string>
  limitations: string | null
  clinical_notes: string | null
  created_at: string
  updated_at: string
}

export type FunctionalTest = {
  id: string
  patient_id: string
  professional_id: string
  test_date: string
  test_type: 'amplitude' | 'forca' | 'funcional' | 'outro'
  joint_or_region: string
  movement_or_test_name: string
  side: 'direito' | 'esquerdo' | 'bilateral' | null
  numeric_value: number | null
  unit: string | null
  scale_used: string | null
  result: string | null
  notes: string | null
  created_at: string
}

export type PosturalEvaluation = {
  id: string
  patient_id: string
  professional_id: string
  evaluation_date: string
  anterior_view: string | null
  lateral_view: string | null
  posterior_view: string | null
  head_neck: string | null
  shoulders: string | null
  spine: string | null
  pelvis: string | null
  knees_feet: string | null
  clinical_notes: string | null
  created_at: string
  updated_at: string
}

export type PosturalImage = {
  id: string
  patient_id: string
  professional_id: string
  evaluation_id: string | null
  view: 'frente' | 'lado_direito' | 'lado_esquerdo' | 'costas' | 'outro'
  storage_path: string
  file_size_bytes: number
  taken_at: string
  notes: string | null
  created_at: string
}

export type ManualIntervention = {
  id: string
  patient_id: string
  professional_id: string
  session_date: string
  region: string
  segment: string | null
  technique: string
  side: 'direito' | 'esquerdo' | 'bilateral' | 'central' | null
  patient_response: string | null
  notes: string | null
  created_at: string
}

export type IntegrativeSession = {
  id: string
  patient_id: string
  professional_id: string
  session_date: string
  practice: string
  points_areas: string | null
  duration_min: number | null
  wellbeing_before: number | null
  wellbeing_after: number | null
  patient_response: string | null
  home_guidance: string | null
  notes: string | null
  created_at: string
}

export type PainMapEntry = {
  id: string
  patient_id: string
  professional_id: string
  recorded_at: string
  view: 'anterior' | 'posterior'
  region: string
  side: 'direito' | 'esquerdo' | 'bilateral' | 'central' | null
  symptom_type: string | null
  intensity: number
  duration: string | null
  notes: string | null
  created_at: string
}

export type TreatmentPlan = {
  id: string
  patient_id: string
  professional_id: string
  title: string
  status: 'active' | 'archived'
  objectives: string | null
  goals: string | null
  frequency: string | null
  estimated_duration: string | null
  guidelines: string | null
  version: number
  created_at: string
  updated_at: string
}

export type TreatmentPlanStep = {
  id: string
  plan_id: string
  description: string
  sort_order: number
  status: 'pending' | 'in_progress' | 'done'
}

// ── Painel de Fonoaudiologia ─────────────────────────────────────────────
export type SpeechEvaluation = {
  id: string
  patient_id: string
  professional_id: string
  evaluation_date: string
  instruments_used: string | null
  receptive_language: string | null
  expressive_language: string | null
  articulation: string | null
  phonology: string | null
  fluency: string | null
  voice: string | null
  communication: string | null
  orofacial_motricity: string | null
  orofacial_functions: string | null
  hearing_aspects: string | null
  feeding_swallowing: string | null
  clinical_notes: string | null
  created_at: string
  updated_at: string
}

export type SpeechGoal = {
  id: string
  patient_id: string
  professional_id: string
  skill_area: string
  description: string | null
  objective: string | null
  start_date: string
  deadline: string | null
  tracking_criterion: string | null
  performance_level: string | null
  status: 'nao_iniciada' | 'em_andamento' | 'alcancada' | 'revisada'
  created_at: string
  updated_at: string
}

export type SpeechGoalUpdate = {
  id: string
  goal_id: string
  update_date: string
  performance_level: string | null
  note: string | null
  created_at: string
}

export type PerformanceLog = {
  id: string
  patient_id: string
  professional_id: string
  log_date: string
  activity: string
  skill_area: string | null
  attempts: number | null
  correct_count: number | null
  incorrect_count: number | null
  independent_responses: number | null
  assisted_responses: number | null
  support_level: string | null
  notes: string | null
  created_at: string
}

export type TherapyActivity = {
  id: string
  professional_id: string | null // null = item de referência global (seed)
  name: string
  category: string | null
  skill_area: string | null
  objective: string | null
  description: string | null
  instructions: string | null
  image_url: string | null
  audio_url: string | null
  video_url: string | null
  materials_needed: string | null
  difficulty_level: string | null
  age_range: string | null
  source: 'seed' | 'custom'
  active: boolean
  created_at: string
  updated_at: string
}

// ── Painel de Terapia Ocupacional ────────────────────────────────────────
export type OccupationalEvaluation = {
  id: string
  patient_id: string
  professional_id: string
  evaluation_date: string
  self_care: string | null
  feeding: string | null
  dressing: string | null
  hygiene: string | null
  bathing: string | null
  toilet_use: string | null
  functional_mobility: string | null
  routine_organization: string | null
  social_participation: string | null
  school_activities: string | null
  work_activities: string | null
  leisure: string | null
  task_independence: string | null
  assistance_level_notes: string | null
  difficulties: string | null
  capabilities: string | null
  clinical_notes: string | null
  created_at: string
  updated_at: string
}

export type SkillMatrixEntry = {
  id: string
  patient_id: string
  professional_id: string
  category: string
  skill_name: string | null
  performance_level: string | null
  assessed_date: string
  observations: string | null
  created_at: string
}

export type AdlRecord = {
  id: string
  patient_id: string
  professional_id: string
  record_date: string
  activity: string
  independence_level: string | null
  notes: string | null
  created_at: string
}

export type SensoryProcessingRecord = {
  id: string
  patient_id: string
  professional_id: string
  record_date: string
  tactile_sensitivity: string | null
  auditory_responses: string | null
  visual_responses: string | null
  vestibular_experiences: string | null
  proprioceptive_experiences: string | null
  feeding_oral_aspects: string | null
  strategies_used: string | null
  clinical_notes: string | null
  created_at: string
}

export type OccupationalAdaptation = {
  id: string
  patient_id: string
  professional_id: string
  category: string | null
  description: string
  treatment_plan_id: string | null
  created_at: string
}

export type JourneyVideo = {
  id: string
  journey_id: string
  entry_id: string | null
  storage_path: string
  caption: string | null
  file_size_bytes: number
  created_at: string
}

export type JourneyFile = {
  id: string
  journey_id: string
  entry_id: string | null
  storage_path: string
  caption: string | null
  file_size_bytes: number
  created_at: string
}

// ── Painel de Medicina Veterinária: tutores, animais, prontuário por
// consulta, avaliação clínica, vacinação/preventivos e procedimentos/
// cirurgias (exames/medicamentos/alergias/prescrições/documentos/
// encaminhamentos reaproveitam as tabelas genéricas já criadas para
// Medicina) ──────────────────────────────────────────────────────────────
export type VetTutor = {
  id: string
  professional_id: string
  name: string
  cpf: string | null
  phone: string | null
  whatsapp: string | null
  email: string | null
  address: string | null
  alternative_contacts: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

export type VetAnimalSex = 'macho' | 'femea' | 'indefinido'

export type VetAnimal = {
  id: string
  patient_id: string
  professional_id: string
  species: string
  breed: string | null
  sex: VetAnimalSex | null
  color: string | null
  size: string | null
  microchip_number: string | null
  is_neutered: boolean
  neutered_at: string | null
  preexisting_conditions: string | null
  cover_photo_document_id: string | null
  created_at: string
  updated_at: string
}

export type VetProcedureType = 'procedimento' | 'cirurgia'
export type VetProcedureStatus = 'agendado' | 'realizado' | 'cancelado'

export type VetProcedure = {
  id: string
  patient_id: string
  professional_id: string
  appointment_id: string | null
  procedure_name: string
  procedure_type: VetProcedureType
  indication: string | null
  procedure_date: string
  materials_used: string | null
  medications_used: string | null
  anesthesia: string | null
  post_op_guidance: string | null
  status: VetProcedureStatus
  notes: string | null
  created_at: string
  updated_at: string
}

export type VetConsultation = {
  id: string
  patient_id: string
  professional_id: string
  appointment_id: string | null
  procedure_id: string | null
  consultation_date: string
  visit_reason: string | null
  chief_complaint: string | null
  anamnesis: string | null
  feeding_history: string | null
  surgical_history: string | null
  behavior_notes: string | null
  physical_exam: string | null
  clinical_signs: string | null
  diagnostic_hypotheses: string | null
  diagnosis: string | null
  conduct: string | null
  treatment: string | null
  guidance: string | null
  recommended_return: string | null
  notes: string | null
  created_at: string
}

export type VetClinicalEvaluation = {
  id: string
  patient_id: string
  professional_id: string
  consultation_id: string | null
  evaluation_date: string
  weight_kg: number | null
  temperature_c: number | null
  heart_rate: number | null
  respiratory_rate: number | null
  hydration_status: string | null
  mucous_membranes: string | null
  body_condition_score: string | null
  dermatological_assessment: string | null
  dental_assessment: string | null
  nutritional_assessment: string | null
  other_parameters: string | null
  notes: string | null
  created_at: string
}

export type VetPreventiveCategory = 'vacina' | 'vermifugo' | 'antipulga_carrapato' | 'outro'

export type VetPreventiveCare = {
  id: string
  patient_id: string
  professional_id: string
  category: VetPreventiveCategory
  product_name: string
  manufacturer: string | null
  batch_number: string | null
  expiry_date: string | null
  application_date: string
  dose: string | null
  route: string | null
  next_due_date: string | null
  notes: string | null
  created_at: string
  updated_at: string
}

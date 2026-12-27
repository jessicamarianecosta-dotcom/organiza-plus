-- Painel especializado de Medicina. Tudo aditivo: nenhuma tabela/coluna/
-- política existente é removida ou recriada. Reaproveita patients,
-- patient_documents, appointments, journeys, treatment_plans/
-- treatment_plan_steps e o campo genérico crm_cro_crp já existente em
-- profiles. O prontuário segue o padrão insert-only/cronológico já usado em
-- clinical_records (nenhuma UI de edição em nenhum painel do produto).

-- ── Perfil profissional: CRM (número reaproveita crm_cro_crp já existente),
-- UF do CRM e RQE (quando aplicável) ──
alter table profiles add column if not exists medical_crm_uf text;
alter table profiles add column if not exists medical_rqe text;

-- ── Pacientes: histórico médico adicional (histórico médico geral
-- reaproveita health_history já existente) ──
alter table patients add column if not exists medical_family_history text;
alter table patients add column if not exists medical_surgical_history text;
alter table patients add column if not exists medical_relevant_habits text;
alter table patients add column if not exists medical_anamnesis_notes text;

-- ── Modelos de anamnese configuráveis (geral + por especialidade) ──
create table if not exists medical_anamnesis_templates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  specialty text,
  title text not null,
  questions jsonb not null default '[]'::jsonb,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists medical_anamnesis_templates_professional_idx on medical_anamnesis_templates(professional_id);

alter table medical_anamnesis_templates enable row level security;

drop policy if exists "medical_anamnesis_templates_owner_rw" on medical_anamnesis_templates;
create policy "medical_anamnesis_templates_owner_rw" on medical_anamnesis_templates
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists medical_anamnesis_templates_set_updated_at on medical_anamnesis_templates;
create trigger medical_anamnesis_templates_set_updated_at
  before update on medical_anamnesis_templates
  for each row execute function update_updated_at();

-- ── Respostas de anamnese do paciente, vinculadas a um modelo ──
create table if not exists medical_anamnesis_responses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  template_id uuid references medical_anamnesis_templates(id) on delete set null,
  response_date date not null default current_date,
  answers jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists medical_anamnesis_responses_patient_idx on medical_anamnesis_responses(patient_id, response_date desc);
create index if not exists medical_anamnesis_responses_professional_idx on medical_anamnesis_responses(professional_id);

alter table medical_anamnesis_responses enable row level security;

drop policy if exists "medical_anamnesis_responses_owner_rw" on medical_anamnesis_responses;
create policy "medical_anamnesis_responses_owner_rw" on medical_anamnesis_responses
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Prontuário eletrônico — consultas, insert-only/cronológico (mesmo
-- padrão de clinical_records: retificação = novo registro, nunca edição
-- silenciosa do anterior) ──
create table if not exists medical_consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  consultation_date date not null default current_date,
  reason text,
  chief_complaint text,
  history_present_illness text,
  personal_history text,
  family_history text,
  review_of_systems text,
  physical_exam text,
  diagnostic_hypotheses text,
  conduct text,
  follow_up_plan text,
  guidance text,
  referrals_summary text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists medical_consultations_patient_idx on medical_consultations(patient_id, consultation_date desc);
create index if not exists medical_consultations_professional_idx on medical_consultations(professional_id);

alter table medical_consultations enable row level security;

drop policy if exists "medical_consultations_owner_rw" on medical_consultations;
create policy "medical_consultations_owner_rw" on medical_consultations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists medical_consultations_set_updated_at on medical_consultations;
create trigger medical_consultations_set_updated_at
  before update on medical_consultations
  for each row execute function update_updated_at();

-- ── Sinais vitais — nunca preenchidos automaticamente, IMC calculado no
-- app a partir de peso/altura informados ──
create table if not exists vital_signs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  consultation_id uuid references medical_consultations(id) on delete set null,
  recorded_at timestamptz not null default now(),
  blood_pressure_systolic int,
  blood_pressure_diastolic int,
  heart_rate int,
  respiratory_rate int,
  temperature_c numeric,
  spo2 int,
  weight_kg numeric,
  height_cm numeric,
  bmi numeric,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists vital_signs_patient_idx on vital_signs(patient_id, recorded_at desc);
create index if not exists vital_signs_professional_idx on vital_signs(professional_id);

alter table vital_signs enable row level security;

drop policy if exists "vital_signs_owner_rw" on vital_signs;
create policy "vital_signs_owner_rw" on vital_signs
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Diagnósticos e problemas clínicos — nunca gerados automaticamente a
-- partir de sintomas ──
create table if not exists medical_conditions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  icd_code text,
  classification text,
  record_date date not null default current_date,
  status text not null default 'hipotese' check (status in ('hipotese','confirmado','preexistente')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists medical_conditions_patient_idx on medical_conditions(patient_id, record_date desc);
create index if not exists medical_conditions_professional_idx on medical_conditions(professional_id);

alter table medical_conditions enable row level security;

drop policy if exists "medical_conditions_owner_rw" on medical_conditions;
create policy "medical_conditions_owner_rw" on medical_conditions
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists medical_conditions_set_updated_at on medical_conditions;
create trigger medical_conditions_set_updated_at
  before update on medical_conditions
  for each row execute function update_updated_at();

-- ── Medicamentos — histórico completo preservado, status muda sem apagar ──
create table if not exists medications (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  active_ingredient text,
  presentation text,
  dosage text,
  route text,
  frequency text,
  start_date date,
  end_date date,
  prescriber text,
  status text not null default 'ativo' check (status in ('ativo','suspenso','encerrado')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists medications_patient_idx on medications(patient_id, status, start_date desc);
create index if not exists medications_professional_idx on medications(professional_id);

alter table medications enable row level security;

drop policy if exists "medications_owner_rw" on medications;
create policy "medications_owner_rw" on medications
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists medications_set_updated_at on medications;
create trigger medications_set_updated_at
  before update on medications
  for each row execute function update_updated_at();

-- ── Alergias e reações adversas — módulo separado dos medicamentos ──
create table if not exists patient_allergies (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  substance text not null,
  reaction text,
  severity text,
  record_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists patient_allergies_patient_idx on patient_allergies(patient_id);
create index if not exists patient_allergies_professional_idx on patient_allergies(professional_id);

alter table patient_allergies enable row level security;

drop policy if exists "patient_allergies_owner_rw" on patient_allergies;
create policy "patient_allergies_owner_rw" on patient_allergies
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Prescrições — documento gerado para impressão/assinatura externa do
-- profissional; nenhuma assinatura digital é simulada dentro do app ──
create table if not exists prescriptions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  issued_at timestamptz not null default now(),
  guidance text,
  status text not null default 'emitida' check (status in ('emitida','cancelada')),
  created_at timestamptz not null default now()
);

create index if not exists prescriptions_patient_idx on prescriptions(patient_id, issued_at desc);
create index if not exists prescriptions_professional_idx on prescriptions(professional_id);

alter table prescriptions enable row level security;

drop policy if exists "prescriptions_owner_rw" on prescriptions;
create policy "prescriptions_owner_rw" on prescriptions
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

create table if not exists prescription_items (
  id uuid primary key default gen_random_uuid(),
  prescription_id uuid not null references prescriptions(id) on delete cascade,
  medication_name text not null,
  active_ingredient text,
  presentation text,
  dosage text,
  route text,
  frequency text,
  duration text,
  notes text,
  sort_order int not null default 0
);

create index if not exists prescription_items_prescription_idx on prescription_items(prescription_id);

alter table prescription_items enable row level security;

drop policy if exists "prescription_items_owner_rw" on prescription_items;
create policy "prescription_items_owner_rw" on prescription_items
  for all
  using (exists (select 1 from prescriptions p where p.id = prescription_items.prescription_id and p.professional_id = auth.uid()))
  with check (exists (select 1 from prescriptions p where p.id = prescription_items.prescription_id and p.professional_id = auth.uid()));

-- ── Exames — solicitação + status; sem interpretação automática de
-- resultado. shared_with_patient controla o que aparece na Jornada ──
create table if not exists medical_exams (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  category text,
  exam_name text not null,
  institution text,
  requested_at date,
  performed_at date,
  status text not null default 'solicitado' check (status in ('solicitado','aguardando_resultado','resultado_disponivel','revisado')),
  reviewed_at timestamptz,
  shared_with_patient boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists medical_exams_patient_idx on medical_exams(patient_id, requested_at desc);
create index if not exists medical_exams_professional_idx on medical_exams(professional_id);

alter table medical_exams enable row level security;

drop policy if exists "medical_exams_owner_rw" on medical_exams;
create policy "medical_exams_owner_rw" on medical_exams
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists medical_exams_set_updated_at on medical_exams;
create trigger medical_exams_set_updated_at
  before update on medical_exams
  for each row execute function update_updated_at();

-- ── patient_documents: vínculo opcional a um exame (anexo de resultado) ──
alter table patient_documents add column if not exists exam_id uuid references medical_exams(id) on delete set null;

-- ── Encaminhamentos ──
create table if not exists referrals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  destination text not null,
  reason text,
  clinical_summary text,
  guidance text,
  referral_date date not null default current_date,
  status text not null default 'pendente' check (status in ('pendente','realizado','cancelado')),
  created_at timestamptz not null default now()
);

create index if not exists referrals_patient_idx on referrals(patient_id, referral_date desc);
create index if not exists referrals_professional_idx on referrals(professional_id);

alter table referrals enable row level security;

drop policy if exists "referrals_owner_rw" on referrals;
create policy "referrals_owner_rw" on referrals
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Documentos médicos gerados (atestados, declarações, relatórios,
-- orientações, personalizados) — texto final gravado, sem IA ──
create table if not exists medical_documents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  document_type text not null check (document_type in ('atestado','relatorio','declaracao','solicitacao_exame','orientacao','personalizado')),
  title text,
  content text not null,
  shared_with_patient boolean not null default false,
  issued_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists medical_documents_patient_idx on medical_documents(patient_id, issued_at desc);
create index if not exists medical_documents_professional_idx on medical_documents(professional_id);

alter table medical_documents enable row level security;

drop policy if exists "medical_documents_owner_rw" on medical_documents;
create policy "medical_documents_owner_rw" on medical_documents
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Jornada: verificação de identidade reforçada (código enviado a contato
-- pré-cadastrado) — código gerado em tela para reenvio manual pelo
-- profissional (sem provedor de SMS/e-mail transacional configurado) ──
alter table journeys add column if not exists contact_verification_code text;
alter table journeys add column if not exists contact_code_expires_at timestamptz;

-- ── Jornada: marcação de visualização e observação profissional por
-- registro — genérico, benefício para todos os painéis que usam Jornada ──
alter table journey_entries add column if not exists viewed_at timestamptz;
alter table journey_entries add column if not exists professional_note text;

-- ── Jornada: envio de arquivos (exames/documentos em PDF ou imagem) pelo
-- paciente — mesmo padrão de journey_photos/journey_audio/journey_videos ──
insert into storage.buckets (id, name, public)
values ('journey-files', 'journey-files', false)
on conflict (id) do update set public = false;

create table if not exists journey_files (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  entry_id uuid references journey_entries(id) on delete set null,
  storage_path text not null,
  caption text,
  file_size_bytes integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists journey_files_journey_idx on journey_files(journey_id);

alter table journey_files enable row level security;

drop policy if exists "journey_files_professional_read" on journey_files;
create policy "journey_files_professional_read" on journey_files
  for select
  using (exists (select 1 from journeys j where j.id = journey_files.journey_id and j.professional_id = auth.uid()));

-- ── account_usage: somar também o armazenamento de arquivos da Jornada ──
create or replace view account_usage as
select
  p.id as professional_id,
  (select count(*) from journeys j where j.professional_id = p.id and j.status = 'active') as active_journeys,
  (
    (select coalesce(sum(jp.file_size_bytes), 0) from journey_photos jp join journeys j on j.id = jp.journey_id where j.professional_id = p.id)
    + (select coalesce(sum(ja.file_size_bytes), 0) from journey_audio ja join journeys j on j.id = ja.journey_id where j.professional_id = p.id)
    + (select coalesce(sum(jv.file_size_bytes), 0) from journey_videos jv join journeys j on j.id = jv.journey_id where j.professional_id = p.id)
    + (select coalesce(sum(jf.file_size_bytes), 0) from journey_files jf join journeys j on j.id = jf.journey_id where j.professional_id = p.id)
  ) as storage_used_bytes
from profiles p;

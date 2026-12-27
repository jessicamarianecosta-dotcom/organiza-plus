-- Painel especializado de Odontologia. Tudo aditivo: nenhuma tabela/coluna/
-- política existente é removida ou recriada com perda de dados. Reaproveita
-- patients, patient_documents, appointments, journeys, charges, e as
-- tabelas genéricas já criadas para Medicina (patient_allergies,
-- medications, prescriptions/prescription_items, referrals,
-- medical_documents, journey_files, contact_code). O odontograma e a
-- evolução por consulta seguem o padrão insert-only/cronológico já usado em
-- clinical_records/medical_consultations (nenhuma UI de edição/apagamento).

-- ── Perfil profissional: CRO (número reaproveita crm_cro_crp já
-- existente), UF do CRO e RQE (quando aplicável) ──
alter table profiles add column if not exists dental_cro_uf text;
alter table profiles add column if not exists dental_rqe text;

-- ── Pacientes: anamnese odontológica (alergias/medicamentos/histórico
-- médico geral reaproveitam patient_allergies/medications/health_history) ──
alter table patients add column if not exists dental_chief_complaint text;
alter table patients add column if not exists dental_history text;
alter table patients add column if not exists dental_relevant_habits text;
alter table patients add column if not exists dental_anamnesis_notes text;

-- ── Catálogo de procedimentos — cada dentista cadastra o próprio catálogo
-- e valores, sem preço universal fixo ──
create table if not exists dental_procedures (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  category text,
  description text,
  estimated_duration_min int,
  default_value numeric,
  specialty text,
  materials text,
  notes text,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists dental_procedures_professional_idx on dental_procedures(professional_id, is_active);

alter table dental_procedures enable row level security;

drop policy if exists "dental_procedures_owner_rw" on dental_procedures;
create policy "dental_procedures_owner_rw" on dental_procedures
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists dental_procedures_set_updated_at on dental_procedures;
create trigger dental_procedures_set_updated_at
  before update on dental_procedures
  for each row execute function update_updated_at();

-- ── Plano de tratamento — permite múltiplos planos/versões por paciente;
-- nenhum é apagado ao ser substituído, só muda de status ──
create table if not exists dental_treatment_plans (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  title text,
  status text not null default 'ativo' check (status in ('ativo','concluido','cancelado')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists dental_treatment_plans_patient_idx on dental_treatment_plans(patient_id, created_at desc);
create index if not exists dental_treatment_plans_professional_idx on dental_treatment_plans(professional_id);

alter table dental_treatment_plans enable row level security;

drop policy if exists "dental_treatment_plans_owner_rw" on dental_treatment_plans;
create policy "dental_treatment_plans_owner_rw" on dental_treatment_plans
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists dental_treatment_plans_set_updated_at on dental_treatment_plans;
create trigger dental_treatment_plans_set_updated_at
  before update on dental_treatment_plans
  for each row execute function update_updated_at();

-- ── Itens do plano de tratamento — dente/face/procedimento/prioridade/
-- sequência/valor/status ──
create table if not exists dental_treatment_items (
  id uuid primary key default gen_random_uuid(),
  treatment_plan_id uuid not null references dental_treatment_plans(id) on delete cascade,
  tooth_code text,
  face text check (face is null or face in ('mesial','distal','oclusal_incisal','vestibular','lingual_palatina')),
  procedure_id uuid references dental_procedures(id) on delete set null,
  procedure_name text not null,
  priority text,
  sequence_order int not null default 0,
  estimated_value numeric,
  status text not null default 'planejado' check (status in ('planejado','em_andamento','concluido','cancelado')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists dental_treatment_items_plan_idx on dental_treatment_items(treatment_plan_id, sequence_order);

alter table dental_treatment_items enable row level security;

drop policy if exists "dental_treatment_items_owner_rw" on dental_treatment_items;
create policy "dental_treatment_items_owner_rw" on dental_treatment_items
  for all
  using (exists (select 1 from dental_treatment_plans p where p.id = dental_treatment_items.treatment_plan_id and p.professional_id = auth.uid()))
  with check (exists (select 1 from dental_treatment_plans p where p.id = dental_treatment_items.treatment_plan_id and p.professional_id = auth.uid()));

drop trigger if exists dental_treatment_items_set_updated_at on dental_treatment_items;
create trigger dental_treatment_items_set_updated_at
  before update on dental_treatment_items
  for each row execute function update_updated_at();

-- ── Odontograma — histórico insert-only por dente/face (numeração FDI).
-- Retificação = novo registro; o estado atual é calculado no app a partir
-- do registro mais recente, nunca por edição silenciosa do anterior ──
create table if not exists dental_tooth_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  tooth_code text not null,
  face text check (face is null or face in ('mesial','distal','oclusal_incisal','vestibular','lingual_palatina')),
  condition_type text not null,
  status text not null default 'identificada' check (status in ('identificada','planejada','em_andamento','realizada')),
  treatment_item_id uuid references dental_treatment_items(id) on delete set null,
  record_date date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists dental_tooth_records_patient_idx on dental_tooth_records(patient_id, tooth_code, record_date desc);
create index if not exists dental_tooth_records_professional_idx on dental_tooth_records(professional_id);

alter table dental_tooth_records enable row level security;

drop policy if exists "dental_tooth_records_owner_rw" on dental_tooth_records;
create policy "dental_tooth_records_owner_rw" on dental_tooth_records
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Orçamentos — aprovação do paciente NUNCA marca procedimentos como
-- realizados automaticamente (status do orçamento é independente do status
-- dos itens do plano/odontograma) ──
create table if not exists dental_budgets (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  treatment_plan_id uuid references dental_treatment_plans(id) on delete set null,
  title text,
  status text not null default 'elaborado' check (status in ('elaborado','enviado','aprovado','recusado','vencido')),
  payment_terms text,
  discount_value numeric not null default 0,
  discount_percent numeric not null default 0,
  valid_until date,
  shared_with_patient boolean not null default false,
  decision_at timestamptz,
  decision_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists dental_budgets_patient_idx on dental_budgets(patient_id, created_at desc);
create index if not exists dental_budgets_professional_idx on dental_budgets(professional_id);

alter table dental_budgets enable row level security;

drop policy if exists "dental_budgets_owner_rw" on dental_budgets;
create policy "dental_budgets_owner_rw" on dental_budgets
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists dental_budgets_set_updated_at on dental_budgets;
create trigger dental_budgets_set_updated_at
  before update on dental_budgets
  for each row execute function update_updated_at();

create table if not exists dental_budget_items (
  id uuid primary key default gen_random_uuid(),
  budget_id uuid not null references dental_budgets(id) on delete cascade,
  treatment_item_id uuid references dental_treatment_items(id) on delete set null,
  procedure_name text not null,
  tooth_code text,
  face text check (face is null or face in ('mesial','distal','oclusal_incisal','vestibular','lingual_palatina')),
  quantity int not null default 1,
  unit_value numeric not null default 0,
  notes text,
  sort_order int not null default 0
);

create index if not exists dental_budget_items_budget_idx on dental_budget_items(budget_id, sort_order);

alter table dental_budget_items enable row level security;

drop policy if exists "dental_budget_items_owner_rw" on dental_budget_items;
create policy "dental_budget_items_owner_rw" on dental_budget_items
  for all
  using (exists (select 1 from dental_budgets b where b.id = dental_budget_items.budget_id and b.professional_id = auth.uid()))
  with check (exists (select 1 from dental_budgets b where b.id = dental_budget_items.budget_id and b.professional_id = auth.uid()));

-- ── Evolução por consulta — insert-only/cronológico, mesmo padrão de
-- medical_consultations ──
create table if not exists dental_consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  consultation_date date not null default current_date,
  chief_complaint text,
  teeth_examined text,
  procedures_performed text,
  materials_used text,
  conduct text,
  guidance text,
  prescriptions_summary text,
  next_steps text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists dental_consultations_patient_idx on dental_consultations(patient_id, consultation_date desc);
create index if not exists dental_consultations_professional_idx on dental_consultations(professional_id);

alter table dental_consultations enable row level security;

drop policy if exists "dental_consultations_owner_rw" on dental_consultations;
create policy "dental_consultations_owner_rw" on dental_consultations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Fotografias clínicas e radiografias — bucket privado próprio
-- (controle de acesso e propósito diferentes dos buckets de documentos/
-- Jornada já existentes). Sem diagnóstico automático por imagem ──
insert into storage.buckets (id, name, public)
values ('dental-images', 'dental-images', false)
on conflict (id) do update set public = false;

create table if not exists dental_images (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  tooth_code text,
  region text,
  procedure_id uuid references dental_procedures(id) on delete set null,
  treatment_item_id uuid references dental_treatment_items(id) on delete set null,
  image_type text not null check (image_type in ('foto_intraoral','foto_extraoral','radiografia','panoramica','outro')),
  storage_path text not null,
  file_size_bytes integer not null default 0,
  taken_at date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists dental_images_patient_idx on dental_images(patient_id, taken_at desc);
create index if not exists dental_images_professional_idx on dental_images(professional_id);

alter table dental_images enable row level security;

drop policy if exists "dental_images_owner_rw" on dental_images;
create policy "dental_images_owner_rw" on dental_images
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── medical_documents: ampliar o check de document_type com um valor
-- adicional para orientações pós-procedimento odontológico (aditivo,
-- reaproveitando a mesma tabela/seção já construída para Medicina —
-- documentos são profession-agnostic, só o rótulo exibido muda) ──
alter table medical_documents drop constraint if exists medical_documents_document_type_check;
alter table medical_documents add constraint medical_documents_document_type_check
  check (document_type in ('atestado','relatorio','declaracao','solicitacao_exame','orientacao','orientacao_pos_procedimento','personalizado'));

-- ── account_usage: somar também o armazenamento das imagens clínicas ──
create or replace view account_usage as
select
  p.id as professional_id,
  (select count(*) from journeys j where j.professional_id = p.id and j.status = 'active') as active_journeys,
  (
    (select coalesce(sum(jp.file_size_bytes), 0) from journey_photos jp join journeys j on j.id = jp.journey_id where j.professional_id = p.id)
    + (select coalesce(sum(ja.file_size_bytes), 0) from journey_audio ja join journeys j on j.id = ja.journey_id where j.professional_id = p.id)
    + (select coalesce(sum(jv.file_size_bytes), 0) from journey_videos jv join journeys j on j.id = jv.journey_id where j.professional_id = p.id)
    + (select coalesce(sum(jf.file_size_bytes), 0) from journey_files jf join journeys j on j.id = jf.journey_id where j.professional_id = p.id)
    + (select coalesce(sum(di.file_size_bytes), 0) from dental_images di where di.professional_id = p.id)
  ) as storage_used_bytes
from profiles p;

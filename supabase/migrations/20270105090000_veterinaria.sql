-- Painel especializado de Medicina Veterinária. Tudo aditivo: nenhuma
-- tabela/coluna/política existente é removida ou recriada com perda de
-- dados. Reaproveita patients, patient_documents (bucket patient-documents
-- já existente), appointments, services, charges, journeys, e as tabelas
-- genéricas já criadas para Medicina (patient_allergies, medications,
-- medical_exams, prescriptions/prescription_items, referrals,
-- medical_documents, journey_files, contact_code). Prontuário/avaliação
-- clínica seguem o padrão insert-only/cronológico já usado em
-- medical_consultations/dental_consultations (nenhuma UI de edição/
-- apagamento).

-- ── Perfil profissional: CRMV (número reaproveita crm_cro_crp já
-- existente) e UF do CRMV ──
alter table profiles add column if not exists vet_crmv_uf text;

-- ── Tutores — cadastro próprio (CPF, telefone, WhatsApp, email, endereço,
-- contatos alternativos); um tutor pode ter vários animais (patients),
-- cada um com prontuário independente ──
create table if not exists vet_tutors (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  cpf text,
  phone text,
  whatsapp text,
  email text,
  address text,
  alternative_contacts text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vet_tutors_professional_idx on vet_tutors(professional_id);

alter table vet_tutors enable row level security;

drop policy if exists "vet_tutors_owner_rw" on vet_tutors;
create policy "vet_tutors_owner_rw" on vet_tutors
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists vet_tutors_set_updated_at on vet_tutors;
create trigger vet_tutors_set_updated_at
  before update on vet_tutors
  for each row execute function update_updated_at();

-- ── Pacientes: vínculo com o tutor + histórico geral do animal
-- (alergias/medicamentos/histórico médico geral reaproveitam
-- patient_allergies/medications/health_history; nome do animal reaproveita
-- patients.name, data de nascimento reaproveita patients.birth_date) ──
alter table patients add column if not exists vet_tutor_id uuid references vet_tutors(id) on delete set null;
alter table patients add column if not exists vet_general_history text;
alter table patients add column if not exists vet_behavior_notes text;
alter table patients add column if not exists vet_relevant_habits text;
alter table patients add column if not exists vet_anamnesis_notes text;

-- ── Dados estruturados do animal (1:1 com patients) — espécie, raça, sexo,
-- cor, porte, microchip, castração, condições preexistentes e foto de capa
-- (reaproveitando patient_documents, sem bucket novo). Peso evolui por
-- avaliação clínica (vet_clinical_evaluations), não fica fixo aqui ──
create table if not exists vet_animals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null unique references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  species text not null,
  breed text,
  sex text check (sex is null or sex in ('macho','femea','indefinido')),
  color text,
  size text,
  microchip_number text,
  is_neutered boolean not null default false,
  neutered_at date,
  preexisting_conditions text,
  cover_photo_document_id uuid references patient_documents(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vet_animals_professional_idx on vet_animals(professional_id);

alter table vet_animals enable row level security;

drop policy if exists "vet_animals_owner_rw" on vet_animals;
create policy "vet_animals_owner_rw" on vet_animals
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists vet_animals_set_updated_at on vet_animals;
create trigger vet_animals_set_updated_at
  before update on vet_animals
  for each row execute function update_updated_at();

-- ── Procedimentos e cirurgias — indicação, materiais, medicamentos,
-- anestesia, orientações pós-procedimento. Acompanhamento pós-operatório
-- ao longo do tempo é feito com novas linhas em vet_consultations
-- (procedure_id), sem duplicar o mecanismo de evolução ──
create table if not exists vet_procedures (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  procedure_name text not null,
  procedure_type text not null default 'procedimento' check (procedure_type in ('procedimento','cirurgia')),
  indication text,
  procedure_date date not null default current_date,
  materials_used text,
  medications_used text,
  anesthesia text,
  post_op_guidance text,
  status text not null default 'realizado' check (status in ('agendado','realizado','cancelado')),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vet_procedures_patient_idx on vet_procedures(patient_id, procedure_date desc);
create index if not exists vet_procedures_professional_idx on vet_procedures(professional_id);

alter table vet_procedures enable row level security;

drop policy if exists "vet_procedures_owner_rw" on vet_procedures;
create policy "vet_procedures_owner_rw" on vet_procedures
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists vet_procedures_set_updated_at on vet_procedures;
create trigger vet_procedures_set_updated_at
  before update on vet_procedures
  for each row execute function update_updated_at();

-- ── Prontuário veterinário por consulta — insert-only/cronológico, mesmo
-- padrão de medical_consultations/dental_consultations ──
create table if not exists vet_consultations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  procedure_id uuid references vet_procedures(id) on delete set null,
  consultation_date date not null default current_date,
  visit_reason text,
  chief_complaint text,
  anamnesis text,
  feeding_history text,
  surgical_history text,
  behavior_notes text,
  physical_exam text,
  clinical_signs text,
  diagnostic_hypotheses text,
  diagnosis text,
  conduct text,
  treatment text,
  guidance text,
  recommended_return text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists vet_consultations_patient_idx on vet_consultations(patient_id, consultation_date desc);
create index if not exists vet_consultations_professional_idx on vet_consultations(professional_id);

alter table vet_consultations enable row level security;

drop policy if exists "vet_consultations_owner_rw" on vet_consultations;
create policy "vet_consultations_owner_rw" on vet_consultations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Avaliação clínica — insert-only/cronológica (peso, temperatura, FC,
-- FR, hidratação, mucosas, condição corporal, avaliações dermatológica/
-- odontológica/nutricional e outros parâmetros em texto livre). Gráficos
-- de evolução são calculados no app só a partir destes registros, sem
-- diagnóstico automático ──
create table if not exists vet_clinical_evaluations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  consultation_id uuid references vet_consultations(id) on delete set null,
  evaluation_date date not null default current_date,
  weight_kg numeric,
  temperature_c numeric,
  heart_rate integer,
  respiratory_rate integer,
  hydration_status text,
  mucous_membranes text,
  body_condition_score text,
  dermatological_assessment text,
  dental_assessment text,
  nutritional_assessment text,
  other_parameters text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists vet_clinical_evaluations_patient_idx on vet_clinical_evaluations(patient_id, evaluation_date desc);
create index if not exists vet_clinical_evaluations_professional_idx on vet_clinical_evaluations(professional_id);

alter table vet_clinical_evaluations enable row level security;

drop policy if exists "vet_clinical_evaluations_owner_rw" on vet_clinical_evaluations;
create policy "vet_clinical_evaluations_owner_rw" on vet_clinical_evaluations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Vacinação e preventivos (vacina, vermífugo, antipulgas/carrapatos)
-- num único modelo — produto, fabricante, lote, validade, data de
-- aplicação, dose, via, próxima dose. Alertas de vencimento (dashboard) são
-- calculados direto de next_due_date, sem tabela de alerta separada ──
create table if not exists vet_preventive_care (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  category text not null check (category in ('vacina','vermifugo','antipulga_carrapato','outro')),
  product_name text not null,
  manufacturer text,
  batch_number text,
  expiry_date date,
  application_date date not null default current_date,
  dose text,
  route text,
  next_due_date date,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists vet_preventive_care_patient_idx on vet_preventive_care(patient_id, application_date desc);
create index if not exists vet_preventive_care_due_idx on vet_preventive_care(professional_id, next_due_date);

alter table vet_preventive_care enable row level security;

drop policy if exists "vet_preventive_care_owner_rw" on vet_preventive_care;
create policy "vet_preventive_care_owner_rw" on vet_preventive_care
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists vet_preventive_care_set_updated_at on vet_preventive_care;
create trigger vet_preventive_care_set_updated_at
  before update on vet_preventive_care
  for each row execute function update_updated_at();

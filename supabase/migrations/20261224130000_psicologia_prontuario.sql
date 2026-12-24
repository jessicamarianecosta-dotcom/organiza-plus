-- Painel especializado de Psicologia/Psicoterapia/Psicanálise.
-- Tudo aditivo: nenhuma tabela/coluna/política existente é removida ou
-- recriada. Reaproveita patients, patient_documents e appointments já
-- existentes em vez de duplicar estruturas.

-- ── Pacientes: campos clínicos administrativos adicionais ──
alter table patients add column if not exists emergency_contact_name text;
alter table patients add column if not exists emergency_contact_phone text;
alter table patients add column if not exists therapeutic_goals text;
alter table patients add column if not exists follow_up_status text not null default 'active';
do $$ begin
  alter table patients add constraint patients_follow_up_status_check
    check (follow_up_status in ('active','paused','ended')) not valid;
exception when duplicate_object then null;
end $$;

-- ── Documentos: tipagem (contrato, encaminhamento, relatório, consentimento) ──
alter table patient_documents add column if not exists document_type text not null default 'documento';
do $$ begin
  alter table patient_documents add constraint patient_documents_type_check
    check (document_type in ('documento','encaminhamento','relatorio','consentimento','contrato')) not valid;
exception when duplicate_object then null;
end $$;

-- ── Sessões: falta e remarcação, sem duplicar a agenda existente ──
alter table appointments drop constraint if exists appointments_status_check;
alter table appointments add constraint appointments_status_check
  check (status in ('pending','confirmed','cancelled','completed','no_show'));
alter table appointments add column if not exists rescheduled_from uuid references appointments(id) on delete set null;
create index if not exists appointments_rescheduled_from_idx on appointments(rescheduled_from);

-- ── Abordagem terapêutica do profissional (além da profissão já existente) ──
alter table profiles add column if not exists therapeutic_approach text;

-- ── Prontuário clínico ──
-- Documentação profissional do acompanhamento. Nunca exposto via Jornada,
-- API pública ou link do paciente — apenas o profissional dono lê/escreve.
create table if not exists clinical_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  session_date date not null default current_date,
  themes_worked text,
  evolution text,
  objectives text,
  clinical_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists clinical_records_patient_idx on clinical_records(patient_id, session_date desc);
create index if not exists clinical_records_professional_idx on clinical_records(professional_id);

alter table clinical_records enable row level security;

drop policy if exists "clinical_records_owner_rw" on clinical_records;
create policy "clinical_records_owner_rw" on clinical_records
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists clinical_records_set_updated_at on clinical_records;
create trigger clinical_records_set_updated_at
  before update on clinical_records
  for each row execute function update_updated_at();

-- Registro de alterações do prontuário (auditoria): guarda o conteúdo
-- anterior sempre que um registro é editado.
create table if not exists clinical_record_edits (
  id uuid primary key default gen_random_uuid(),
  clinical_record_id uuid not null references clinical_records(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  previous_content jsonb not null,
  edited_at timestamptz not null default now()
);

alter table clinical_record_edits enable row level security;

drop policy if exists "clinical_record_edits_owner_read" on clinical_record_edits;
create policy "clinical_record_edits_owner_read" on clinical_record_edits
  for select
  using (professional_id = auth.uid());

create or replace function log_clinical_record_edit()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into clinical_record_edits (clinical_record_id, professional_id, previous_content)
  values (old.id, old.professional_id, to_jsonb(old));
  return new;
end;
$$;

drop trigger if exists clinical_records_log_edit on clinical_records;
create trigger clinical_records_log_edit
  before update on clinical_records
  for each row execute function log_clinical_record_edit();

-- ── Anotações privativas ──
-- Área estritamente separada do prontuário clínico. Nunca lida por rota
-- pública, pelo paciente ou pela Jornada — só o profissional dono, e só
-- por rota de servidor autenticada (sem policy de leitura por link/token).
create table if not exists private_notes (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  content text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists private_notes_patient_idx on private_notes(patient_id, created_at desc);

alter table private_notes enable row level security;

drop policy if exists "private_notes_owner_rw" on private_notes;
create policy "private_notes_owner_rw" on private_notes
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists private_notes_set_updated_at on private_notes;
create trigger private_notes_set_updated_at
  before update on private_notes
  for each row execute function update_updated_at();

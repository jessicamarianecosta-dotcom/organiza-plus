-- Módulo real de pacientes.
-- Hoje "Clientes" no painel é apenas um agrupamento de appointments por
-- telefone. Esta migration cria um cadastro real, vinculado ao profissional,
-- com histórico, status ativo/arquivado e documentos — e liga os
-- agendamentos/lançamentos financeiros já existentes a esse cadastro.

create extension if not exists pg_trgm;

create table if not exists patients (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  phone text not null,
  email text,
  birth_date date,
  notes text,                 -- observações administrativas (não clínicas)
  status text not null default 'active' check (status in ('active','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_id, phone)
);

create index if not exists patients_professional_id_idx on patients(professional_id);
create index if not exists patients_professional_status_idx on patients(professional_id, status);
create index if not exists patients_name_trgm_idx on patients using gin (name gin_trgm_ops);

alter table patients enable row level security;

drop policy if exists "patients_owner_rw" on patients;
create policy "patients_owner_rw" on patients
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists patients_set_updated_at on patients;
create trigger patients_set_updated_at
  before update on patients
  for each row execute function update_updated_at();

-- Documentos/anexos administrativos do paciente (não prontuário clínico).
create table if not exists patient_documents (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  file_url text not null,
  file_name text not null,
  file_type text,
  file_size_bytes integer,
  created_at timestamptz not null default now()
);

create index if not exists patient_documents_patient_id_idx on patient_documents(patient_id);

alter table patient_documents enable row level security;

drop policy if exists "patient_documents_owner_rw" on patient_documents;
create policy "patient_documents_owner_rw" on patient_documents
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- Liga agendamentos e lançamentos financeiros ao cadastro de pacientes,
-- SEM remover client_name/client_phone (preserva todo o fluxo existente de
-- agendamento público, que não exige login do paciente).
alter table appointments add column if not exists patient_id uuid references patients(id) on delete set null;
create index if not exists appointments_patient_id_idx on appointments(patient_id);

alter table financial_transactions add column if not exists patient_id uuid references patients(id) on delete set null;
create index if not exists financial_transactions_patient_id_idx on financial_transactions(patient_id);

-- Função auxiliar: vincula (ou cria) o paciente a partir de um agendamento,
-- evitando duplicidade por telefone dentro do mesmo profissional. Chamada
-- pela aplicação (server-side) após cada novo agendamento público, e
-- também disponível para rodar uma vez sobre o histórico existente.
create or replace function upsert_patient_from_appointment(p_appointment_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_appt appointments%rowtype;
  v_patient_id uuid;
begin
  select * into v_appt from appointments where id = p_appointment_id;
  if not found then
    return null;
  end if;

  insert into patients (professional_id, name, phone, email)
  values (v_appt.professional_id, v_appt.client_name, v_appt.client_phone, v_appt.client_email)
  on conflict (professional_id, phone) do update
    set name = excluded.name,
        email = coalesce(patients.email, excluded.email)
  returning id into v_patient_id;

  update appointments set patient_id = v_patient_id where id = p_appointment_id;
  return v_patient_id;
end;
$$;

-- Bucket privado para documentos administrativos de pacientes (pode conter
-- dado sensível, ex. comprovante, identidade). Nunca público — acesso
-- sempre por signed URL de curta duração, gerada depois de confirmar que
-- quem pede é o profissional dono do paciente.
insert into storage.buckets (id, name, public)
values ('patient-documents', 'patient-documents', false)
on conflict (id) do update set public = false;

-- Backfill: liga o histórico de agendamentos já existente a um paciente.
do $$
declare
  r record;
begin
  for r in select id from appointments where patient_id is null loop
    perform upsert_patient_from_appointment(r.id);
  end loop;
end $$;

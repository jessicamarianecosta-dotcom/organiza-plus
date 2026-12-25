-- Rastreio de recibos (emitir no Receita Saúde) + CPF opcional no
-- cadastro do paciente, usado só pra preencher o recibo.
alter table patients add column if not exists cpf text;

create table if not exists receipts (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  patient_name text not null,
  patient_phone text not null,
  patient_cpf text,
  amount numeric(10,2) not null,
  period_label text not null,
  status text not null default 'to_issue' check (status in ('to_issue','issued')),
  created_at timestamptz not null default now(),
  issued_at timestamptz
);

create index if not exists receipts_professional_idx on receipts(professional_id, status);

alter table receipts enable row level security;

drop policy if exists "receipts_owner_rw" on receipts;
create policy "receipts_owner_rw" on receipts
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

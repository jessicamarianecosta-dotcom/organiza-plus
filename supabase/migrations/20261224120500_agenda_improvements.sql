-- Melhorias de agenda apontadas na auditoria: recorrência e lista de espera.

alter table appointments add column if not exists recurrence_group_id uuid;
create index if not exists appointments_recurrence_group_idx on appointments(recurrence_group_id);

create table if not exists waitlist (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  client_name text not null,
  client_phone text not null,
  preferred_date date,
  preferred_period text check (preferred_period in ('manha','tarde','noite','qualquer')),
  notes text,
  status text not null default 'waiting' check (status in ('waiting','contacted','booked','cancelled')),
  created_at timestamptz not null default now()
);

create index if not exists waitlist_professional_idx on waitlist(professional_id, status);

alter table waitlist enable row level security;

drop policy if exists "waitlist_owner_rw" on waitlist;
create policy "waitlist_owner_rw" on waitlist
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- A página pública (visitante sem login) também pode se inscrever na
-- lista de espera quando não há horário disponível.
drop policy if exists "waitlist_public_insert" on waitlist;
create policy "waitlist_public_insert" on waitlist
  for insert
  with check (true);

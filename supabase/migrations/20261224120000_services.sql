-- Catálogo de serviços do profissional.
-- Substitui a dependência exclusiva dos dois campos fixos de preço do perfil
-- (online_price / presential_price), permitindo múltiplos serviços, preços
-- e durações por profissional.

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  description text,
  duration_minutes integer not null default 50 check (duration_minutes > 0),
  price numeric(10,2),
  modality text not null default 'presencial' check (modality in ('presencial','online','ambos')),
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists services_professional_id_idx on services(professional_id);
create index if not exists services_professional_active_idx on services(professional_id, active);

alter table services enable row level security;

drop policy if exists "services_owner_rw" on services;
create policy "services_owner_rw" on services
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- A página pública de agendamento (visitante anônimo) precisa listar os
-- serviços ativos do profissional para montar o formulário de reserva.
drop policy if exists "services_public_read_active" on services;
create policy "services_public_read_active" on services
  for select
  using (active = true);

create or replace function set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists services_set_updated_at on services;
create trigger services_set_updated_at
  before update on services
  for each row execute function set_updated_at();

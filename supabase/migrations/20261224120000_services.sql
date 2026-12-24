-- Catálogo de serviços do profissional.
-- A tabela "services" já existe em produção (criada fora deste repositório),
-- com um conjunto menor de colunas. Esta migration só ADICIONA o que falta
-- (description/modality) e a política pública de leitura — não recria a
-- tabela, não mexe nas 4 políticas de dono já existentes
-- (services_select_own/insert_own/update_own/delete_own), e reaproveita a
-- função já existente update_updated_at() em vez de criar uma nova.

create table if not exists services (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  price numeric,
  duration_minutes integer,
  active boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table services add column if not exists description text;
alter table services add column if not exists modality text not null default 'presencial';

do $$ begin
  alter table services add constraint services_modality_check
    check (modality in ('presencial','online','ambos')) not valid;
exception when duplicate_object then null;
end $$;

create index if not exists services_professional_id_idx on services(professional_id);
create index if not exists services_professional_active_idx on services(professional_id, active);

alter table services enable row level security;

-- A página pública de agendamento (visitante anônimo) precisa listar os
-- serviços ativos do profissional para montar o formulário de reserva.
-- As 4 políticas de dono (select/insert/update/delete próprios) já existem
-- e continuam valendo; esta é só uma política adicional de leitura pública.
drop policy if exists "services_public_read_active" on services;
create policy "services_public_read_active" on services
  for select
  using (active = true);

drop trigger if exists services_set_updated_at on services;
create trigger services_set_updated_at
  before update on services
  for each row execute function update_updated_at();

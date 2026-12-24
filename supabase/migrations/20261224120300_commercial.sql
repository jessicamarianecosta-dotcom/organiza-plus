-- Configuração comercial centralizada: limites por plano e catálogo de
-- pacotes adicionais. Nenhum número de limite fica espalhado no código —
-- toda verificação (frontend e backend) lê estas tabelas.
--
-- Mantém os valores já usados no enum profiles.plan ('basic'/'premium')
-- para não quebrar a integração existente com Stripe/webhooks — a
-- nomenclatura comercial nova (Essencial / Jornada) é só rótulo de exibição.

create table if not exists plan_entitlements (
  plan text primary key,
  display_name text not null,
  monthly_price_cents integer not null default 0,
  journey_patient_limit integer not null default 0,
  storage_limit_mb integer not null default 0,
  photos_per_patient_per_month integer not null default 0,
  updated_at timestamptz not null default now()
);

insert into plan_entitlements (plan, display_name, monthly_price_cents, journey_patient_limit, storage_limit_mb, photos_per_patient_per_month)
values
  ('basic',   'Organiza+ Essencial', 2790, 0,  0,    0),
  ('premium', 'Organiza+ Jornada',   3790, 30, 2048, 30)
on conflict (plan) do update set
  display_name = excluded.display_name,
  monthly_price_cents = excluded.monthly_price_cents,
  journey_patient_limit = excluded.journey_patient_limit,
  storage_limit_mb = excluded.storage_limit_mb,
  photos_per_patient_per_month = excluded.photos_per_patient_per_month;

alter table plan_entitlements enable row level security;

-- Qualquer usuário autenticado pode ler os limites (precisa para exibir
-- "30/30" no painel); só é alterado por quem tem acesso ao banco (admin).
drop policy if exists "plan_entitlements_read_all" on plan_entitlements;
create policy "plan_entitlements_read_all" on plan_entitlements
  for select
  using (true);

-- Catálogo de pacotes adicionais. monthly_price_cents fica NULL até que o
-- custo de infraestrutura (storage, processamento de fotos) seja calculado
-- e o preço seja definido — propositalmente não "inventado" aqui.
create table if not exists addon_catalog (
  id text primary key,
  label text not null,
  description text,
  kind text not null check (kind in ('patient_slots','storage_mb')),
  amount integer not null,
  monthly_price_cents integer,
  stripe_price_id text,
  active boolean not null default true,
  sort_order integer not null default 0
);

insert into addon_catalog (id, label, description, kind, amount, monthly_price_cents, active, sort_order)
values
  ('journey_plus10',  'Jornada +10 pacientes',   'Amplia em 10 o limite de pacientes com Jornada ativa.', 'patient_slots', 10,   null, true, 1),
  ('journey_plus25',  'Jornada +25 pacientes',   'Amplia em 25 o limite de pacientes com Jornada ativa.', 'patient_slots', 25,   null, true, 2),
  ('storage_plus1gb', 'Armazenamento +1 GB',     'Amplia em 1 GB o espaço de armazenamento da Jornada.',   'storage_mb',    1024, null, true, 3)
on conflict (id) do nothing;

alter table addon_catalog enable row level security;

drop policy if exists "addon_catalog_read_active" on addon_catalog;
create policy "addon_catalog_read_active" on addon_catalog
  for select
  using (active = true);

-- Adicionais efetivamente contratados por profissional.
create table if not exists subscription_addons (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  addon_id text not null references addon_catalog(id),
  status text not null default 'active' check (status in ('active','cancelled')),
  quantity integer not null default 1 check (quantity > 0),
  stripe_subscription_item_id text,
  created_at timestamptz not null default now(),
  cancelled_at timestamptz
);

create index if not exists subscription_addons_professional_idx on subscription_addons(professional_id, status);

alter table subscription_addons enable row level security;

drop policy if exists "subscription_addons_owner_read" on subscription_addons;
create policy "subscription_addons_owner_read" on subscription_addons
  for select
  using (professional_id = auth.uid());

-- Escrita (contratar/cancelar) só acontece via rota de servidor, depois de
-- confirmar o checkout/estorno no Stripe — por isso não há policy de
-- insert/update para authenticated; a rota usa a service role.

-- Uso agregado por profissional, sempre calculado ao vivo (nunca um
-- contador que possa dessincronizar do dado real).
create or replace view account_usage with (security_invoker = true) as
select
  p.id as professional_id,
  (select count(*) from journeys j where j.professional_id = p.id and j.status = 'active') as active_journeys,
  (select coalesce(sum(jp.file_size_bytes), 0)
     from journey_photos jp join journeys j on j.id = jp.journey_id
    where j.professional_id = p.id) as storage_used_bytes
from profiles p;

-- Limite efetivo = base do plano + soma dos adicionais ativos.
create or replace view account_entitlements with (security_invoker = true) as
select
  p.id as professional_id,
  p.plan,
  pe.journey_patient_limit
    + coalesce((select sum(sa.quantity * ac.amount) from subscription_addons sa
                  join addon_catalog ac on ac.id = sa.addon_id
                 where sa.professional_id = p.id and sa.status = 'active' and ac.kind = 'patient_slots'), 0)
    as journey_patient_limit,
  pe.storage_limit_mb
    + coalesce((select sum(sa.quantity * ac.amount) from subscription_addons sa
                  join addon_catalog ac on ac.id = sa.addon_id
                 where sa.professional_id = p.id and sa.status = 'active' and ac.kind = 'storage_mb'), 0)
    as storage_limit_mb,
  pe.photos_per_patient_per_month
from profiles p
join plan_entitlements pe on pe.plan = p.plan;

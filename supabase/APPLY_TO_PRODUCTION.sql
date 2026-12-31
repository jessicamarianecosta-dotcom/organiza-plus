-- ============================================================
-- ORGANIZA+ — Migração consolidada para o banco Supabase REAL
-- (projeto fqxwmvcxxhtgbxsuqaty)
-- Gerado a partir de supabase/migrations/*.sql, na mesma ordem.
-- Rode isto inteiro, de uma vez, no SQL Editor do Supabase Studio.
-- É aditivo: cria tabelas/colunas novas, não remove nem altera
-- dados existentes. Pode ser rodado novamente sem erro (idempotente).
-- ============================================================

-- ---- 20261224120000_services.sql ----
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

-- ---- 20261224120100_patients.sql ----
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
  for each row execute function set_updated_at();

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

-- ---- 20261224120200_journeys.sql ----
-- Organiza+ Jornada: acompanhamento do paciente entre consultas.
--
-- Modelo de segurança: a posse da URL/token NÃO é suficiente para ler dados
-- sensíveis. Todo acesso do paciente passa por rotas de servidor
-- (app/api/jornada/*) que validam token + expiração + status + (quando
-- configurado) um dado de verificação adicional, e usam a service role —
-- por isso as tabelas journey_entries, journey_photos, journey_goals e
-- journey_achievements NÃO têm policy de insert/update para roles
-- anon/authenticated: apenas o profissional pode ler o que é seu, e apenas
-- o backend (service role, que ignora RLS) escreve em nome do paciente
-- depois de validar o acesso.

create table if not exists journeys (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  profession_template text not null default 'generic',
  status text not null default 'active' check (status in ('active','archived')),
  access_token text not null unique default encode(gen_random_bytes(24), 'hex'),
  token_expires_at timestamptz,
  gamification_enabled boolean not null default true,
  verification_method text not null default 'birth_date' check (verification_method in ('none','birth_date','phone_last4')),
  consent_accepted_at timestamptz,
  consent_version text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (professional_id, patient_id)
);

create index if not exists journeys_professional_id_idx on journeys(professional_id);
create unique index if not exists journeys_access_token_idx on journeys(access_token);

alter table journeys enable row level security;

drop policy if exists "journeys_owner_rw" on journeys;
create policy "journeys_owner_rw" on journeys
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists journeys_set_updated_at on journeys;
create trigger journeys_set_updated_at
  before update on journeys
  for each row execute function set_updated_at();

-- Quais tipos de atividade esta Jornada usa (configurável pelo profissional,
-- varia por profissão — nunca o mesmo formulário para todos).
create table if not exists journey_activity_types (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  type_key text not null,
  label text not null,
  enabled boolean not null default true,
  sort_order integer not null default 0,
  unique (journey_id, type_key)
);

alter table journey_activity_types enable row level security;

drop policy if exists "journey_activity_types_owner_rw" on journey_activity_types;
create policy "journey_activity_types_owner_rw" on journey_activity_types
  for all
  using (journey_id in (select id from journeys where professional_id = auth.uid()))
  with check (journey_id in (select id from journeys where professional_id = auth.uid()));

-- Registros do paciente (diário, refeição, água, exercício, humor, tarefa...).
-- "data" é jsonb porque o formato varia por type_key/profissão.
create table if not exists journey_entries (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  type_key text not null,
  entry_date date not null default current_date,
  data jsonb not null default '{}'::jsonb,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists journey_entries_journey_idx on journey_entries(journey_id, entry_date desc);

alter table journey_entries enable row level security;

drop policy if exists "journey_entries_professional_read" on journey_entries;
create policy "journey_entries_professional_read" on journey_entries
  for select
  using (journey_id in (select id from journeys where professional_id = auth.uid()));

-- Fotografias — SEMPRE em bucket privado (ver storage abaixo), nunca com
-- URL pública. file_size_bytes alimenta o cálculo de uso de armazenamento.
create table if not exists journey_photos (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  entry_id uuid references journey_entries(id) on delete set null,
  storage_path text not null,
  caption text,
  file_size_bytes integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists journey_photos_journey_idx on journey_photos(journey_id);

alter table journey_photos enable row level security;

drop policy if exists "journey_photos_professional_read" on journey_photos;
create policy "journey_photos_professional_read" on journey_photos
  for select
  using (journey_id in (select id from journeys where professional_id = auth.uid()));

-- Metas e desafios (kind distingue os dois; mesma tabela para não duplicar
-- estrutura). Escrita permitida ao profissional (ele quem define).
create table if not exists journey_goals (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  kind text not null default 'goal' check (kind in ('goal','challenge')),
  title text not null,
  description text,
  target_value numeric,
  unit text,
  frequency text not null default 'weekly' check (frequency in ('daily','weekly','monthly','once')),
  status text not null default 'active' check (status in ('active','completed','archived')),
  created_at timestamptz not null default now()
);

create index if not exists journey_goals_journey_idx on journey_goals(journey_id);

alter table journey_goals enable row level security;

drop policy if exists "journey_goals_owner_rw" on journey_goals;
create policy "journey_goals_owner_rw" on journey_goals
  for all
  using (journey_id in (select id from journeys where professional_id = auth.uid()))
  with check (journey_id in (select id from journeys where professional_id = auth.uid()));

-- Conquistas obtidas (gamificação) — calculadas/lançadas pelo backend.
create table if not exists journey_achievements (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  achievement_key text not null,
  label text not null,
  icon text,
  earned_at timestamptz not null default now(),
  unique (journey_id, achievement_key)
);

alter table journey_achievements enable row level security;

drop policy if exists "journey_achievements_professional_read" on journey_achievements;
create policy "journey_achievements_professional_read" on journey_achievements
  for select
  using (journey_id in (select id from journeys where professional_id = auth.uid()));

-- Histórico de aceite de consentimento (LGPD) — registro imutável, mantido
-- mesmo que a Jornada seja arquivada depois.
create table if not exists journey_consents (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  consent_version text not null,
  accepted_at timestamptz not null default now(),
  ip_hash text,
  user_agent text
);

alter table journey_consents enable row level security;

drop policy if exists "journey_consents_professional_read" on journey_consents;
create policy "journey_consents_professional_read" on journey_consents
  for select
  using (journey_id in (select id from journeys where professional_id = auth.uid()));

-- Bucket privado para fotos da Jornada. NUNCA tornar público: o acesso é
-- sempre por signed URL de curta duração, gerada server-side depois de
-- validar que quem pede é o profissional dono da Jornada (painel) ou o
-- próprio paciente já autenticado na sessão da Jornada (upload).
insert into storage.buckets (id, name, public)
values ('journey-photos', 'journey-photos', false)
on conflict (id) do update set public = false;

drop policy if exists "journey_photos_storage_service_only" on storage.objects;
-- Sem policy de select/insert para anon/authenticated no bucket: todo
-- acesso (leitura via signed URL, escrita no upload) passa pela service
-- role nas rotas de servidor, que já fizeram a validação do token da
-- Jornada antes de tocar no Storage.

-- ---- 20261224120300_commercial.sql ----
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

-- ---- 20261224120400_journey_sessions.sql ----
-- Sessão de verificação da Jornada: a posse do link (access_token) sozinha
-- NUNCA autoriza leitura/escrita de dados sensíveis. O paciente precisa
-- passar por /api/jornada/[token]/verify (data de nascimento ou últimos
-- dígitos do telefone, conforme configurado pelo profissional) para
-- receber um session_token de curta duração, guardado em cookie httpOnly.
-- Toda rota de API do paciente exige esse session_token válido.

create table if not exists journey_sessions (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  session_token text not null unique default encode(gen_random_bytes(32), 'hex'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '2 hours')
);

create index if not exists journey_sessions_token_idx on journey_sessions(session_token);
create index if not exists journey_sessions_journey_idx on journey_sessions(journey_id);

alter table journey_sessions enable row level security;
-- Nenhuma policy para anon/authenticated: só a service role (rotas de
-- servidor) cria/lê/apaga sessões de verificação.

-- ---- 20261224120500_agenda_improvements.sql ----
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


-- ---- 20261230180000_fisioterapia_quiropraxia_osteopatia.sql ----
-- Quiropraxia e Osteopatia passam a usar o painel de Fisioterapia (mesmo
-- ramo: coluna, articulações e reabilitação). Tudo aditivo: nenhuma
-- tabela/coluna/política existente é removida ou recriada, e nenhum dado
-- existente muda. Pode ser rodado de novo sem erro.

-- ── Pacientes: cuidados antes de técnica manual (anamnese) ──
-- physio_manual_cautions guarda as chaves marcadas (ex.: ["osteoporose",
-- "anticoagulante"]); o vocabulário fica no frontend, sem check no banco,
-- para poder crescer sem nova migration.
alter table patients add column if not exists physio_manual_cautions jsonb not null default '[]'::jsonb;
alter table patients add column if not exists physio_manual_cautions_notes text;

-- ── Avaliação postural (vistas de frente, de lado e de costas) ──
create table if not exists postural_evaluations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  evaluation_date date not null default current_date,
  anterior_view text,
  lateral_view text,
  posterior_view text,
  head_neck text,
  shoulders text,
  spine text,
  pelvis text,
  knees_feet text,
  clinical_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists postural_evaluations_patient_idx on postural_evaluations(patient_id, evaluation_date desc);
create index if not exists postural_evaluations_professional_idx on postural_evaluations(professional_id);

alter table postural_evaluations enable row level security;

drop policy if exists "postural_evaluations_owner_rw" on postural_evaluations;
create policy "postural_evaluations_owner_rw" on postural_evaluations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists postural_evaluations_set_updated_at on postural_evaluations;
create trigger postural_evaluations_set_updated_at
  before update on postural_evaluations
  for each row execute function update_updated_at();

-- ── Fotos da avaliação postural: bucket privado próprio, toda escrita e
-- leitura passa pela API (nunca URL pública direta). Sem análise
-- automática da imagem ──
insert into storage.buckets (id, name, public)
values ('postural-images', 'postural-images', false)
on conflict (id) do update set public = false;

create table if not exists postural_images (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  evaluation_id uuid references postural_evaluations(id) on delete set null,
  view text not null check (view in ('frente','lado_direito','lado_esquerdo','costas','outro')),
  storage_path text not null,
  file_size_bytes integer not null default 0,
  taken_at date not null default current_date,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists postural_images_patient_idx on postural_images(patient_id, taken_at desc);
create index if not exists postural_images_professional_idx on postural_images(professional_id);

alter table postural_images enable row level security;

drop policy if exists "postural_images_owner_rw" on postural_images;
create policy "postural_images_owner_rw" on postural_images
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Técnicas e ajustes por sessão (quiropraxia, osteopatia, terapia manual) ──
-- Registro cronológico: uma correção entra como novo registro.
create table if not exists manual_interventions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  session_date date not null default current_date,
  region text not null,
  segment text,
  technique text not null,
  side text check (side in ('direito','esquerdo','bilateral','central')),
  patient_response text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists manual_interventions_patient_idx on manual_interventions(patient_id, session_date desc);
create index if not exists manual_interventions_professional_idx on manual_interventions(professional_id);

alter table manual_interventions enable row level security;

drop policy if exists "manual_interventions_owner_rw" on manual_interventions;
create policy "manual_interventions_owner_rw" on manual_interventions
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ---- 20261230190000_pagina_infantil.sql ----
-- Interruptor "Página infantil" em Meu perfil: troca a página pública para a
-- versão infantil (fonte arredondada e desenhos), mantendo a cor do tema.
-- Aditivo: uma coluna nova em profiles e a mesma view public_profiles com essa
-- coluna no fim (create or replace view só acrescenta; as colunas e as
-- permissões que já existem continuam iguais). Pode ser rodado de novo.
alter table profiles add column if not exists page_kids boolean not null default false;

create or replace view public_profiles as
 select id, name, slug, profession, bio, photo_url, whatsapp, city, state,
    specialties, online, in_person, crm_cro_crp, instagram, online_platform,
    online_price, presential_price, clinic_name, clinic_address, clinic_maps_link,
    theme_color, gallery_urls, intro_video_url, testimonials, font_style,
    hidden_sections, page_kids
   from profiles;

-- ════ 20261230200000_terapias_integrativas.sql ════
-- Terapias Integrativas (reiki, acupuntura, auriculoterapia, aromaterapia,
-- constelação, hipnoterapia, meditação, florais e afins) ganham painel
-- próprio. Tudo aditivo: nenhuma tabela/coluna/política existente é removida
-- ou recriada, e nenhum dado existente muda. Pode ser rodado de novo.
-- O plano de sessões reaproveita treatment_plans (já usada por Fisio/Fono/TO).

-- ── Pacientes: anamnese integrativa e cuidados antes da prática ──
alter table patients add column if not exists integrative_reason text;
alter table patients add column if not exists integrative_medical_treatment text;
alter table patients add column if not exists integrative_medications text;
alter table patients add column if not exists integrative_health_notes text;
alter table patients add column if not exists integrative_previous_practices text;
alter table patients add column if not exists integrative_expectations text;
-- chaves marcadas (ex.: ["gestacao","agulhas"]); vocabulário no frontend.
alter table patients add column if not exists integrative_cautions jsonb not null default '[]'::jsonb;
alter table patients add column if not exists integrative_cautions_notes text;

-- ── Registro de prática por sessão ──
-- Histórico cronológico: uma correção entra como novo registro.
create table if not exists integrative_sessions (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  session_date date not null default current_date,
  practice text not null,
  points_areas text,
  duration_min integer check (duration_min is null or (duration_min between 1 and 600)),
  wellbeing_before smallint check (wellbeing_before is null or wellbeing_before between 0 and 10),
  wellbeing_after smallint check (wellbeing_after is null or wellbeing_after between 0 and 10),
  patient_response text,
  home_guidance text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists integrative_sessions_patient_idx on integrative_sessions(patient_id, session_date desc);
create index if not exists integrative_sessions_professional_idx on integrative_sessions(professional_id);

alter table integrative_sessions enable row level security;

drop policy if exists "integrative_sessions_owner_rw" on integrative_sessions;
create policy "integrative_sessions_owner_rw" on integrative_sessions
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

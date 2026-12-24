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
  for each row execute function update_updated_at();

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

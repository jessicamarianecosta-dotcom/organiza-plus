-- NÃO APLICAR EM PRODUÇÃO.
--
-- Esta sessão não tem acesso ao projeto Supabase real do Organiza+
-- (fqxwmvcxxhtgbxsuqaty) — apenas a outros dois projetos da mesma
-- organização (Vertta Fidelidade, precy-assistente), que não foram e não
-- devem ser tocados. Este arquivo é uma RECONSTRUÇÃO APROXIMADA do schema
-- hoje existente (deduzida de lib/supabase.ts e do código que lê/escreve
-- cada tabela), usada apenas para validar localmente, em Docker, que as
-- migrations novas (supabase/migrations/*) se aplicam sem erro sobre algo
-- parecido com o schema real e que o app funciona de ponta a ponta.
--
-- Fica FORA de supabase/migrations/ de propósito, para nunca ser aplicada
-- ao projeto real por engano (ex.: supabase db push).

create extension if not exists pgcrypto;

create table if not exists profiles (
  id uuid primary key default gen_random_uuid(),
  name text not null default '',
  slug text unique not null,
  profession text not null default '',
  bio text,
  photo_url text,
  whatsapp text,
  city text,
  state text,
  specialties text[] default '{}',
  online boolean not null default true,
  in_person boolean not null default true,
  plan text not null default 'basic' check (plan in ('basic','premium')),
  plan_active boolean not null default false,
  crm_cro_crp text,
  instagram text,
  online_platform text,
  online_price numeric(10,2),
  presential_price numeric(10,2),
  clinic_name text,
  clinic_address text,
  clinic_maps_link text,
  theme_color text,
  onboarding_done boolean not null default false,
  email text,
  created_at timestamptz not null default now(),
  gallery_urls text[] not null default '{}',
  intro_video_url text,
  testimonials jsonb not null default '[]'::jsonb,
  font_style text,
  hidden_sections text[] not null default '{}',
  advance_policy text not null default 'none' check (advance_policy in ('none','fixed','percent','full')),
  advance_fixed_value numeric(10,2),
  advance_percent numeric(5,2),
  pix_key text,
  stripe_customer_id text,
  stripe_subscription_id text
);

create table if not exists availability (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  day_of_week int not null,
  start_time time not null,
  end_time time not null,
  slot_minutes int not null default 30,
  active boolean not null default true
);

create table if not exists blocked_dates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  blocked_date date not null,
  reason text
);

create table if not exists schedule_breaks (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  weekday int not null,
  start_time time not null,
  end_time time not null,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists agenda_blocks (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  data_inicial date not null,
  data_final date,
  motivo text
);

create table if not exists billing_policies (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  name text not null,
  type text not null check (type in ('none','fixed','percent','full')),
  fixed_value numeric(10,2),
  percent numeric(5,2),
  is_default boolean not null default false,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  client_name text not null,
  client_phone text not null,
  client_email text,
  appt_date date not null,
  appt_time time not null,
  notes text,
  status text not null default 'pending' check (status in ('pending','confirmed','cancelled','completed')),
  notified_wpp boolean not null default false,
  confirmed_at timestamptz,
  appointment_type text check (appointment_type in ('online','presencial')),
  appointment_price numeric(10,2),
  meeting_link text,
  created_at timestamptz not null default now(),
  advance_requested numeric(10,2),
  advance_paid numeric(10,2) not null default 0,
  payment_status text not null default 'none' check (payment_status in ('none','pending_advance','advance_paid','paid_full')),
  payment_method text check (payment_method in ('pix','dinheiro','transferencia','cartao','link','outro')),
  payment_date date,
  billing_policy_id uuid references billing_policies(id),
  billing_policy_snapshot jsonb,
  unique (professional_id, appt_date, appt_time)
);

create table if not exists financial_transactions (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  appointment_id uuid references appointments(id) on delete set null,
  type text not null check (type in ('receita','despesa')),
  amount numeric(10,2) not null,
  description text,
  category text,
  payment_method text,
  occurred_at date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists notification_logs (
  id uuid primary key default gen_random_uuid(),
  appointment_id uuid references appointments(id) on delete set null,
  professional_id uuid references profiles(id) on delete set null,
  channel text not null check (channel in ('email','whatsapp')),
  recipient text not null,
  event_type text not null,
  status text not null check (status in ('sent','failed','skipped')),
  error_message text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists integrations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  provider text not null check (provider in ('whatsapp','email','sms','telegram')),
  provider_type text,
  status text not null default 'inactive' check (status in ('active','inactive','error')),
  config_json jsonb not null default '{}'::jsonb,
  last_used_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists analytics_events (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references profiles(id) on delete cascade,
  event_type text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Reconstrução aproximada da RPC usada pela página pública de agendamento
-- (app/p/[slug]/page.tsx chama supabase.rpc('book_appointment', ...)). A
-- unique constraint acima em appointments garante o 23505 que o frontend
-- já trata como "horário acabou de ser reservado".
create or replace function book_appointment(
  p_professional_id uuid, p_client_name text, p_client_phone text,
  p_client_email text, p_notes text, p_appt_date date, p_appt_time time,
  p_appointment_type text, p_appointment_price numeric
) returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id uuid;
begin
  insert into appointments (
    professional_id, client_name, client_phone, client_email, notes,
    appt_date, appt_time, appointment_type, appointment_price
  ) values (
    p_professional_id, p_client_name, p_client_phone, p_client_email, p_notes,
    p_appt_date, p_appt_time, p_appointment_type, p_appointment_price
  ) returning id into v_id;
  return v_id;
end;
$$;

-- RLS básico o suficiente para os testes locais (isolamento por profissional
-- + leitura pública do necessário para a página de agendamento).
alter table profiles enable row level security;
drop policy if exists "profiles_public_read" on profiles;
create policy "profiles_public_read" on profiles for select using (true);
drop policy if exists "profiles_owner_write" on profiles;
create policy "profiles_owner_write" on profiles for update using (id = auth.uid());
drop policy if exists "profiles_owner_insert" on profiles;
create policy "profiles_owner_insert" on profiles for insert with check (id = auth.uid());

alter table availability enable row level security;
drop policy if exists "availability_public_read" on availability;
create policy "availability_public_read" on availability for select using (true);
drop policy if exists "availability_owner_write" on availability;
create policy "availability_owner_write" on availability for all using (professional_id = auth.uid()) with check (professional_id = auth.uid());

alter table appointments enable row level security;
drop policy if exists "appointments_owner_read" on appointments;
create policy "appointments_owner_read" on appointments for select using (professional_id = auth.uid());
drop policy if exists "appointments_owner_write" on appointments;
create policy "appointments_owner_write" on appointments for update using (professional_id = auth.uid());
drop policy if exists "appointments_public_insert" on appointments;
create policy "appointments_public_insert" on appointments for insert with check (true);

alter table blocked_dates enable row level security;
create policy "blocked_dates_public_read" on blocked_dates for select using (true);
create policy "blocked_dates_owner_write" on blocked_dates for all using (professional_id = auth.uid()) with check (professional_id = auth.uid());

alter table schedule_breaks enable row level security;
create policy "schedule_breaks_public_read" on schedule_breaks for select using (true);
create policy "schedule_breaks_owner_write" on schedule_breaks for all using (professional_id = auth.uid()) with check (professional_id = auth.uid());

alter table agenda_blocks enable row level security;
create policy "agenda_blocks_owner_all" on agenda_blocks for all using (professional_id = auth.uid()) with check (professional_id = auth.uid());

alter table billing_policies enable row level security;
create policy "billing_policies_owner_all" on billing_policies for all using (professional_id = auth.uid()) with check (professional_id = auth.uid());

alter table financial_transactions enable row level security;
create policy "financial_transactions_owner_all" on financial_transactions for all using (professional_id = auth.uid()) with check (professional_id = auth.uid());

alter table notification_logs enable row level security;
create policy "notification_logs_owner_read" on notification_logs for select using (professional_id = auth.uid());

alter table integrations enable row level security;
create policy "integrations_owner_all" on integrations for all using (user_id = auth.uid()) with check (user_id = auth.uid());

alter table analytics_events enable row level security;
create policy "analytics_events_owner_read" on analytics_events for select using (professional_id = auth.uid());
create policy "analytics_events_public_insert" on analytics_events for insert with check (true);

-- bucket de avatares/galeria usado por app/api/upload* (público — já é
-- assim em produção para a página profissional pública).
insert into storage.buckets (id, name, public) values ('profiles', 'profiles', true) on conflict (id) do nothing;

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

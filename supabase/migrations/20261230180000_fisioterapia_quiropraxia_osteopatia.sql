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

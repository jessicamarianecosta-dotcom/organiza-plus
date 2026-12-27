-- Painel especializado de Fisioterapia. Tudo aditivo: nenhuma
-- tabela/coluna/política existente é removida ou recriada. Reaproveita
-- patients, patient_documents, appointments, journeys, journey_goals,
-- clinical_records e toda a cadeia de exercises/workout_plans já criada
-- para Personal Trainer (20261226160000_personal_treinos.sql) em vez de
-- duplicar estruturas de "exercício prescrito".

-- ── Pacientes: campos de anamnese fisioterapêutica ──
alter table patients add column if not exists physio_main_complaint text;
alter table patients add column if not exists physio_clinical_history text;
alter table patients add column if not exists physio_injury_history text;
alter table patients add column if not exists physio_surgery_history text;
alter table patients add column if not exists physio_reported_conditions text;
alter table patients add column if not exists physio_medications text;
alter table patients add column if not exists physio_functional_limitations text;
alter table patients add column if not exists physio_habitual_activities text;
alter table patients add column if not exists physio_treatment_objectives text;

-- ── Avaliação funcional ──
create table if not exists functional_evaluations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  evaluation_date date not null default current_date,
  postural_assessment text,
  mobility text,
  muscle_strength text,
  flexibility text,
  balance text,
  coordination text,
  gait text,
  functional_tests jsonb not null default '{}'::jsonb,
  limitations text,
  clinical_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists functional_evaluations_patient_idx on functional_evaluations(patient_id, evaluation_date desc);
create index if not exists functional_evaluations_professional_idx on functional_evaluations(professional_id);

alter table functional_evaluations enable row level security;

drop policy if exists "functional_evaluations_owner_rw" on functional_evaluations;
create policy "functional_evaluations_owner_rw" on functional_evaluations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists functional_evaluations_set_updated_at on functional_evaluations;
create trigger functional_evaluations_set_updated_at
  before update on functional_evaluations
  for each row execute function update_updated_at();

-- ── Testes de amplitude de movimento e força muscular ──
create table if not exists functional_tests (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  test_date date not null default current_date,
  test_type text not null check (test_type in ('amplitude','forca','funcional','outro')),
  joint_or_region text not null,
  movement_or_test_name text not null,
  side text check (side in ('direito','esquerdo','bilateral')),
  numeric_value numeric,
  unit text,
  scale_used text,
  result text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists functional_tests_comparison_idx on functional_tests(patient_id, joint_or_region, movement_or_test_name, test_date desc);
create index if not exists functional_tests_professional_idx on functional_tests(professional_id);

alter table functional_tests enable row level security;

drop policy if exists "functional_tests_owner_rw" on functional_tests;
create policy "functional_tests_owner_rw" on functional_tests
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Mapa corporal e escala de dor ──
-- region é uma chave fixa de vocabulário mantida no frontend
-- (lib/BodyMap.tsx), não um check no banco — permite adicionar regiões
-- sem nova migration.
create table if not exists pain_map_entries (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  recorded_at date not null default current_date,
  view text not null check (view in ('anterior','posterior')),
  region text not null,
  side text check (side in ('direito','esquerdo','bilateral','central')),
  symptom_type text,
  intensity smallint not null check (intensity between 0 and 10),
  duration text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists pain_map_entries_region_idx on pain_map_entries(patient_id, region, recorded_at desc);
create index if not exists pain_map_entries_professional_idx on pain_map_entries(professional_id);

alter table pain_map_entries enable row level security;

drop policy if exists "pain_map_entries_owner_rw" on pain_map_entries;
create policy "pain_map_entries_owner_rw" on pain_map_entries
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Plano terapêutico ──
create table if not exists treatment_plans (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  title text not null default 'Plano terapêutico',
  status text not null default 'active' check (status in ('active','archived')),
  objectives text,
  goals text,
  frequency text,
  estimated_duration text,
  guidelines text,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists treatment_plans_patient_idx on treatment_plans(patient_id, created_at desc);
create index if not exists treatment_plans_professional_idx on treatment_plans(professional_id);

alter table treatment_plans enable row level security;

drop policy if exists "treatment_plans_owner_rw" on treatment_plans;
create policy "treatment_plans_owner_rw" on treatment_plans
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists treatment_plans_set_updated_at on treatment_plans;
create trigger treatment_plans_set_updated_at
  before update on treatment_plans
  for each row execute function update_updated_at();

create table if not exists treatment_plan_steps (
  id uuid primary key default gen_random_uuid(),
  plan_id uuid not null references treatment_plans(id) on delete cascade,
  description text not null,
  sort_order integer not null default 0,
  status text not null default 'pending' check (status in ('pending','in_progress','done'))
);

create index if not exists treatment_plan_steps_plan_idx on treatment_plan_steps(plan_id, sort_order);

alter table treatment_plan_steps enable row level security;

drop policy if exists "treatment_plan_steps_owner_rw" on treatment_plan_steps;
create policy "treatment_plan_steps_owner_rw" on treatment_plan_steps
  for all
  using (plan_id in (select id from treatment_plans where professional_id = auth.uid()))
  with check (plan_id in (select id from treatment_plans where professional_id = auth.uid()));

-- ── Seed de exercícios fisioterapêuticos (tabela exercises já existente) ──
-- muscle_group usado como região corporal; category usado como objetivo
-- (Mobilidade/Fortalecimento/Alongamento/Respiratório/Equilíbrio). Só
-- texto, sem mídia de terceiros, mesmo padrão do seed de Personal Trainer.
insert into exercises (name, muscle_group, category, equipment, description, difficulty, source)
values
  ('Mobilização de ombro em pêndulo (Codman)', 'Ombro', 'Mobilidade', 'Peso corporal', 'Tronco inclinado à frente, braço solto balança em pequenos círculos, aliviando a articulação do ombro.', 'iniciante', 'seed'),
  ('Elevação de braço assistida com bastão', 'Ombro', 'Mobilidade', 'Bastão', 'Deitado ou sentado, usa o braço saudável com um bastão para elevar o braço comprometido.', 'iniciante', 'seed'),
  ('Rotação externa de ombro com elástico', 'Ombro', 'Fortalecimento', 'Faixa elástica', 'Cotovelo fixo ao lado do corpo, gira o antebraço para fora contra a resistência da faixa.', 'intermediario', 'seed'),
  ('Alongamento de trapézio', 'Cervical', 'Alongamento', 'Peso corporal', 'Inclina a cabeça lateralmente, levando a orelha em direção ao ombro, sem forçar.', 'iniciante', 'seed'),
  ('Retração cervical (mentoneira)', 'Cervical', 'Mobilidade', 'Peso corporal', 'Puxa o queixo para trás, alinhando a cabeça sobre os ombros, sem inclinar.', 'iniciante', 'seed'),
  ('Ponte de glúteo (hip bridge)', 'Lombar', 'Fortalecimento', 'Peso corporal', 'Deitado, eleva o quadril contraindo glúteos e abdômen, mantendo a lombar neutra.', 'iniciante', 'seed'),
  ('Alongamento de piriforme', 'Lombar', 'Alongamento', 'Peso corporal', 'Deitado, cruza uma perna sobre a outra e puxa o joelho em direção ao ombro oposto.', 'iniciante', 'seed'),
  ('Prancha abdominal modificada (joelhos apoiados)', 'Core', 'Fortalecimento', 'Peso corporal', 'Apoio em antebraços e joelhos, mantém o tronco alinhado por tempo controlado.', 'iniciante', 'seed'),
  ('Bird dog (quadrupedia)', 'Core', 'Estabilização', 'Peso corporal', 'Em quatro apoios, estende braço e perna opostos mantendo a coluna estável.', 'intermediario', 'seed'),
  ('Extensão de joelho sentado (cadeira extensora assistida)', 'Joelho', 'Fortalecimento', 'Faixa elástica ou caneleira', 'Sentado, estende o joelho contra resistência leve, controlando a descida.', 'iniciante', 'seed'),
  ('Mini agachamento com apoio', 'Joelho', 'Fortalecimento', 'Peso corporal', 'Flexiona levemente os joelhos com apoio nas mãos, amplitude reduzida e controlada.', 'iniciante', 'seed'),
  ('Alongamento de isquiotibiais sentado', 'Posterior de coxa', 'Alongamento', 'Peso corporal', 'Sentado com a perna estendida, inclina o tronco à frente sem arredondar a lombar.', 'iniciante', 'seed'),
  ('Elevação de panturrilha bipodal', 'Tornozelo', 'Fortalecimento', 'Peso corporal', 'Em pé com apoio, eleva os calcanhares controladamente e desce devagar.', 'iniciante', 'seed'),
  ('Movimento de tornozelo em alfabeto', 'Tornozelo', 'Mobilidade', 'Peso corporal', 'Sentado, desenha as letras do alfabeto no ar com a ponta do pé, trabalhando a mobilidade do tornozelo.', 'iniciante', 'seed'),
  ('Apoio unipodal (equilíbrio em um pé)', 'Equilíbrio', 'Equilíbrio', 'Peso corporal', 'Em pé sobre uma perna, mantém o equilíbrio por tempo controlado, com apoio próximo se necessário.', 'iniciante', 'seed'),
  ('Marcha estacionária com elevação de joelhos', 'Equilíbrio', 'Equilíbrio', 'Peso corporal', 'Em pé, eleva os joelhos alternadamente de forma controlada, trabalhando coordenação e equilíbrio.', 'iniciante', 'seed'),
  ('Respiração diafragmática', 'Respiratório', 'Respiratório', 'Peso corporal', 'Deitado ou sentado, respira profundamente expandindo o abdômen, com expiração lenta e controlada.', 'iniciante', 'seed'),
  ('Respiração em tempos (inspiração/pausa/expiração)', 'Respiratório', 'Respiratório', 'Peso corporal', 'Inspira contando até 4, segura por 2, expira contando até 6, de forma controlada.', 'iniciante', 'seed'),
  ('Rotação de tronco sentado', 'Core', 'Mobilidade', 'Peso corporal', 'Sentado com os braços cruzados, gira o tronco suavemente para cada lado.', 'iniciante', 'seed'),
  ('Alongamento de flexores de quadril (passo à frente)', 'Quadril', 'Alongamento', 'Peso corporal', 'Um joelho apoiado no chão, o outro à frente flexionado, empurra o quadril suavemente à frente.', 'iniciante', 'seed'),
  ('Abdução de quadril em decúbito lateral', 'Quadril', 'Fortalecimento', 'Peso corporal ou caneleira', 'Deitado de lado, eleva a perna de cima mantendo o quadril alinhado.', 'iniciante', 'seed'),
  ('Caminhada controlada com apoio', 'Marcha', 'Funcional', 'Peso corporal', 'Caminhada em ritmo lento, supervisionada, trabalhando o padrão de marcha e a confiança do paciente.', 'iniciante', 'seed')
on conflict (name) where (professional_id is null) do nothing;

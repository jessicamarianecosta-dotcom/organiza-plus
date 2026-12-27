-- Painel especializado de Personal Trainer e Educação Física. Tudo
-- aditivo: nenhuma tabela/coluna/política existente é removida ou
-- recriada. Reaproveita patients, patient_documents, appointments,
-- journeys, journey_goals e clinical_records já existentes em vez de
-- duplicar estruturas (mesmo princípio das migrations de Psicologia e
-- Nutrição: 20261224130000_psicologia_prontuario.sql e
-- 20261226100000_nutricao_prontuario.sql).
--
-- As duas categorias profissionais (Personal Trainer e Educador(a)
-- Físico(a)) caem no mesmo painel de aplicação ('personal' em
-- lib/panels.ts) porque usam os mesmos recursos (PAR-Q, avaliação
-- física, treinos, biblioteca de exercícios, Jornada).

create extension if not exists pg_trgm;

-- ── Pacientes/alunos: campos de anamnese de atividade física ──
alter table patients add column if not exists training_objectives text;
alter table patients add column if not exists training_history text;
alter table patients add column if not exists training_experience text;
alter table patients add column if not exists training_restrictions text;

-- ── PAR-Q ──
-- Questionário fixo de triagem (linguagem própria, não é texto oficial
-- protegido de terceiros) com histórico versionado. A aplicação NUNCA
-- interpreta as respostas como diagnóstico médico ou liberação clínica —
-- apenas sinaliza quando alguma resposta pede avaliação/encaminhamento
-- profissional (flagged_for_evaluation), decidido pelo profissional.
create table if not exists parq_responses (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  answered_at date not null default current_date,
  version text not null default 'PAR-Q Organiza+ v1',
  answers jsonb not null default '[]'::jsonb,  -- [{key, question, answer:boolean}, ...]
  flagged_for_evaluation boolean not null default false,
  observations text,
  created_at timestamptz not null default now()
);

create index if not exists parq_responses_patient_idx on parq_responses(patient_id, answered_at desc);
create index if not exists parq_responses_professional_idx on parq_responses(professional_id);

alter table parq_responses enable row level security;

drop policy if exists "parq_responses_owner_rw" on parq_responses;
create policy "parq_responses_owner_rw" on parq_responses
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Avaliação física ──
-- IMC é sempre calculado pelo banco a partir de peso/altura informados —
-- nunca digitado ou inventado pela aplicação. physical_tests é jsonb
-- livre porque cada profissional usa protocolos de teste diferentes
-- (flexibilidade, resistência, força, mobilidade) — nunca estimado,
-- somente o que o profissional efetivamente mediu.
create table if not exists physical_evaluations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  evaluation_date date not null default current_date,
  weight_kg numeric,
  height_cm numeric,
  imc numeric generated always as (
    case when weight_kg is not null and height_cm is not null and height_cm > 0
      then round((weight_kg / ((height_cm / 100.0) * (height_cm / 100.0)))::numeric, 2)
      else null end
  ) stored,
  circumferences jsonb not null default '{}'::jsonb,   -- {pescoco_cm, cintura_cm, quadril_cm, braco_cm, coxa_cm, ...}
  skinfolds jsonb not null default '{}'::jsonb,         -- {triceps_mm, subescapular_mm, suprailiaca_mm, abdominal_mm, ...}
  body_fat_pct numeric,
  muscle_mass_kg numeric,
  physical_tests jsonb not null default '{}'::jsonb,    -- {flexibilidade: "...", resistencia: "...", forca: "...", mobilidade: "..."}
  other_indicators jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists physical_evaluations_patient_idx on physical_evaluations(patient_id, evaluation_date desc);
create index if not exists physical_evaluations_professional_idx on physical_evaluations(professional_id);

alter table physical_evaluations enable row level security;

drop policy if exists "physical_evaluations_owner_rw" on physical_evaluations;
create policy "physical_evaluations_owner_rw" on physical_evaluations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists physical_evaluations_set_updated_at on physical_evaluations;
create trigger physical_evaluations_set_updated_at
  before update on physical_evaluations
  for each row execute function update_updated_at();

-- ── Biblioteca de exercícios ──
-- professional_id null = item de referência global (seed interno, só
-- texto, sem mídia de terceiros), nunca editável pela aplicação (ver
-- policies abaixo); professional_id preenchido = exercício personalizado
-- daquele profissional, podendo incluir imagem/vídeo que ele mesmo tem o
-- direito de usar.
create table if not exists exercises (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references profiles(id) on delete cascade,
  name text not null,
  muscle_group text,
  category text,
  equipment text,
  description text,
  instructions text,
  image_url text,
  video_url text,
  difficulty text check (difficulty in ('iniciante','intermediario','avancado')),
  variations jsonb not null default '[]'::jsonb,
  notes text,
  source text not null default 'personalizado' check (source in ('seed','personalizado')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists exercises_professional_idx on exercises(professional_id);
create index if not exists exercises_muscle_group_idx on exercises(muscle_group);
create index if not exists exercises_name_trgm_idx on exercises using gin (name gin_trgm_ops);
-- Evita duplicar o seed global (professional_id null) se a migration for
-- reaplicada; exercícios personalizados (professional_id preenchido) não
-- têm essa restrição, pois pertencem a profissionais diferentes.
create unique index if not exists exercises_global_name_unique_idx
  on exercises(name) where (professional_id is null);

alter table exercises enable row level security;

-- Leitura: itens globais (de referência) + os próprios do profissional.
drop policy if exists "exercises_select" on exercises;
create policy "exercises_select" on exercises
  for select
  using (professional_id is null or professional_id = auth.uid());

-- Escrita: só sobre os próprios — professional_id null (itens globais)
-- nunca satisfaz "professional_id = auth.uid()", então a aplicação nunca
-- consegue alterar/apagar um item de referência; só pode criar o seu.
drop policy if exists "exercises_insert_own" on exercises;
create policy "exercises_insert_own" on exercises
  for insert
  with check (professional_id = auth.uid());

drop policy if exists "exercises_update_own" on exercises;
create policy "exercises_update_own" on exercises
  for update
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop policy if exists "exercises_delete_own" on exercises;
create policy "exercises_delete_own" on exercises
  for delete
  using (professional_id = auth.uid());

drop trigger if exists exercises_set_updated_at on exercises;
create trigger exercises_set_updated_at
  before update on exercises
  for each row execute function update_updated_at();

-- ── Montador de treinos ──
create table if not exists workout_plans (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  title text not null default 'Plano de treino',
  status text not null default 'active' check (status in ('active','archived')),
  version integer not null default 1,
  shared_in_journey boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists workout_plans_patient_idx on workout_plans(patient_id, created_at desc);
create index if not exists workout_plans_professional_idx on workout_plans(professional_id);
-- No máximo um plano compartilhado "vigente" por aluno — a Jornada
-- sempre mostra um único treino ativo, nunca um escolhido por acaso.
create unique index if not exists workout_plans_one_shared_per_patient_idx
  on workout_plans(patient_id) where (shared_in_journey = true);

alter table workout_plans enable row level security;

drop policy if exists "workout_plans_owner_rw" on workout_plans;
create policy "workout_plans_owner_rw" on workout_plans
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists workout_plans_set_updated_at on workout_plans;
create trigger workout_plans_set_updated_at
  before update on workout_plans
  for each row execute function update_updated_at();

create table if not exists workout_plan_days (
  id uuid primary key default gen_random_uuid(),
  workout_plan_id uuid not null references workout_plans(id) on delete cascade,
  name text not null,       -- ex.: "Treino A — Peito/Tríceps"
  weekday text,             -- opcional: "segunda", "quarta", ...
  sort_order integer not null default 0
);

create index if not exists workout_plan_days_plan_idx on workout_plan_days(workout_plan_id, sort_order);

alter table workout_plan_days enable row level security;

drop policy if exists "workout_plan_days_owner_rw" on workout_plan_days;
create policy "workout_plan_days_owner_rw" on workout_plan_days
  for all
  using (workout_plan_id in (select id from workout_plans where professional_id = auth.uid()))
  with check (workout_plan_id in (select id from workout_plans where professional_id = auth.uid()));

create table if not exists workout_plan_exercises (
  id uuid primary key default gen_random_uuid(),
  day_id uuid not null references workout_plan_days(id) on delete cascade,
  exercise_id uuid references exercises(id) on delete set null,
  custom_label text,            -- usado quando não há exercise_id (exercício digitado livre)
  sets integer,
  reps text,                    -- texto pois varia ("10-12", "até a falha", ...)
  load_kg numeric,
  rest_seconds integer,
  duration_seconds integer,
  instructions text,
  sort_order integer not null default 0,
  check (exercise_id is not null or custom_label is not null)
);

create index if not exists workout_plan_exercises_day_idx on workout_plan_exercises(day_id, sort_order);

alter table workout_plan_exercises enable row level security;

drop policy if exists "workout_plan_exercises_owner_rw" on workout_plan_exercises;
create policy "workout_plan_exercises_owner_rw" on workout_plan_exercises
  for all
  using (day_id in (select id from workout_plan_days where workout_plan_id in (select id from workout_plans where professional_id = auth.uid())))
  with check (day_id in (select id from workout_plan_days where workout_plan_id in (select id from workout_plans where professional_id = auth.uid())));

-- ── Controle de carga e progressão ──
-- Registro do que o aluno efetivamente executou (enviado pela Jornada),
-- vinculado ao dia de treino de origem quando houver. Histórico por
-- exercício é consultado diretamente (lista/tabela nesta entrega —
-- gráfico visual fica para iteração futura, mesma decisão já tomada na
-- Nutrição).
create table if not exists workout_session_logs (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  performed_at date not null default current_date,
  workout_plan_day_id uuid references workout_plan_days(id) on delete set null,
  note text,
  difficulty text,
  felt text,
  created_at timestamptz not null default now()
);

create index if not exists workout_session_logs_patient_idx on workout_session_logs(patient_id, performed_at desc);
create index if not exists workout_session_logs_professional_idx on workout_session_logs(professional_id);

alter table workout_session_logs enable row level security;

-- Owner-only para o profissional — a escrita vem sempre do service role
-- (rota da Jornada, já validando token + sessão verificada do aluno),
-- mesmo padrão de journey_entries/journey_photos: nenhuma policy de
-- insert/update para anon/authenticated.
drop policy if exists "workout_session_logs_owner_select" on workout_session_logs;
create policy "workout_session_logs_owner_select" on workout_session_logs
  for select
  using (professional_id = auth.uid());

create table if not exists workout_session_log_items (
  id uuid primary key default gen_random_uuid(),
  session_log_id uuid not null references workout_session_logs(id) on delete cascade,
  exercise_id uuid references exercises(id) on delete set null,
  custom_label text,
  sets_done integer,
  reps_done text,
  load_kg_done numeric,
  completed boolean not null default false,
  notes text,
  check (exercise_id is not null or custom_label is not null)
);

create index if not exists workout_session_log_items_session_idx on workout_session_log_items(session_log_id);
create index if not exists workout_session_log_items_exercise_idx on workout_session_log_items(exercise_id);

alter table workout_session_log_items enable row level security;

drop policy if exists "workout_session_log_items_owner_select" on workout_session_log_items;
create policy "workout_session_log_items_owner_select" on workout_session_log_items
  for select
  using (session_log_id in (select id from workout_session_logs where professional_id = auth.uid()));

-- ── Seed da biblioteca global de exercícios ──
-- Só texto (nome, grupo muscular, categoria, equipamento, descrição
-- básica), sem imagem/vídeo de terceiros — mídia só quando o próprio
-- profissional enviar a sua, em um exercício personalizado.
insert into exercises (name, muscle_group, category, equipment, description, difficulty, source)
values
  ('Supino reto com barra', 'Peito', 'Força', 'Barra e banco', 'Deitado no banco, empurra a barra verticalmente a partir do peito.', 'intermediario', 'seed'),
  ('Supino inclinado com halteres', 'Peito', 'Força', 'Halteres e banco inclinado', 'Empurra os halteres para cima em banco inclinado, trabalhando a porção superior do peitoral.', 'intermediario', 'seed'),
  ('Crucifixo com halteres', 'Peito', 'Força', 'Halteres e banco', 'Movimento de abertura e fechamento dos braços deitado no banco.', 'iniciante', 'seed'),
  ('Flexão de braço', 'Peito', 'Força', 'Peso corporal', 'Apoiado em mãos e pés, flexiona e estende os cotovelos.', 'iniciante', 'seed'),
  ('Puxada frontal', 'Costas', 'Força', 'Polia alta', 'Puxa a barra até a altura do peito, sentado de frente para a polia.', 'iniciante', 'seed'),
  ('Remada curvada com barra', 'Costas', 'Força', 'Barra', 'Tronco inclinado à frente, puxa a barra em direção ao abdômen.', 'intermediario', 'seed'),
  ('Remada unilateral com halter', 'Costas', 'Força', 'Halter e banco', 'Apoiado em banco com um joelho e uma mão, puxa o halter com o outro braço.', 'iniciante', 'seed'),
  ('Barra fixa (pull-up)', 'Costas', 'Força', 'Barra fixa', 'Suspenso na barra, puxa o corpo até o queixo ultrapassar a barra.', 'avancado', 'seed'),
  ('Levantamento terra', 'Costas', 'Força', 'Barra', 'Levanta a barra do chão estendendo quadril e joelhos, mantendo a coluna neutra.', 'avancado', 'seed'),
  ('Agachamento livre', 'Pernas', 'Força', 'Barra', 'Flexiona quadril e joelhos descendo o quadril, com a barra apoiada nas costas.', 'intermediario', 'seed'),
  ('Agachamento no smith', 'Pernas', 'Força', 'Smith machine', 'Mesmo movimento do agachamento livre, guiado pela máquina smith.', 'iniciante', 'seed'),
  ('Leg press 45°', 'Pernas', 'Força', 'Leg press', 'Empurra a plataforma com os pés, flexionando e estendendo joelhos e quadril.', 'iniciante', 'seed'),
  ('Cadeira extensora', 'Pernas', 'Força', 'Cadeira extensora', 'Sentado, estende os joelhos contra a resistência do equipamento.', 'iniciante', 'seed'),
  ('Mesa flexora', 'Pernas', 'Força', 'Mesa flexora', 'Deitado de bruços, flexiona os joelhos contra a resistência do equipamento.', 'iniciante', 'seed'),
  ('Afundo (passada)', 'Pernas', 'Força', 'Peso corporal ou halteres', 'Dá um passo à frente e flexiona ambos os joelhos até quase tocar o chão com o joelho de trás.', 'intermediario', 'seed'),
  ('Elevação pélvica (hip thrust)', 'Glúteos', 'Força', 'Barra e banco', 'Apoiado com as costas no banco, eleva o quadril contraindo os glúteos.', 'intermediario', 'seed'),
  ('Panturrilha em pé', 'Pernas', 'Força', 'Máquina ou peso livre', 'Eleva os calcanhares ficando na ponta dos pés, trabalhando a panturrilha.', 'iniciante', 'seed'),
  ('Desenvolvimento com halteres', 'Ombro', 'Força', 'Halteres', 'Sentado ou em pé, empurra os halteres acima da cabeça.', 'intermediario', 'seed'),
  ('Elevação lateral', 'Ombro', 'Força', 'Halteres', 'Eleva os halteres lateralmente até a altura dos ombros.', 'iniciante', 'seed'),
  ('Elevação frontal', 'Ombro', 'Força', 'Halteres', 'Eleva os halteres à frente do corpo até a altura dos ombros.', 'iniciante', 'seed'),
  ('Rosca direta com barra', 'Braço', 'Força', 'Barra', 'Em pé, flexiona os cotovelos elevando a barra até a altura dos ombros.', 'iniciante', 'seed'),
  ('Rosca alternada com halteres', 'Braço', 'Força', 'Halteres', 'Flexiona os cotovelos alternadamente, supinando o punho no movimento.', 'iniciante', 'seed'),
  ('Tríceps na polia (corda ou barra)', 'Braço', 'Força', 'Polia alta', 'Estende os cotovelos empurrando a corda/barra para baixo.', 'iniciante', 'seed'),
  ('Tríceps testa', 'Braço', 'Força', 'Barra ou halteres', 'Deitado no banco, flexiona e estende os cotovelos levando o peso em direção à testa.', 'intermediario', 'seed'),
  ('Prancha abdominal', 'Core', 'Estabilização', 'Peso corporal', 'Apoiado nos antebraços e pontas dos pés, mantém o corpo alinhado e estático.', 'iniciante', 'seed'),
  ('Abdominal supra', 'Core', 'Força', 'Peso corporal', 'Deitado, flexiona o tronco em direção aos joelhos.', 'iniciante', 'seed'),
  ('Elevação de pernas', 'Core', 'Força', 'Peso corporal ou barra fixa', 'Eleva as pernas estendidas ou flexionadas em direção ao abdômen.', 'intermediario', 'seed'),
  ('Esteira (caminhada/corrida)', 'Cardio', 'Aeróbico', 'Esteira', 'Caminhada ou corrida em ritmo e inclinação configuráveis.', 'iniciante', 'seed'),
  ('Bicicleta ergométrica', 'Cardio', 'Aeróbico', 'Bicicleta ergométrica', 'Pedalada contínua em intensidade configurável.', 'iniciante', 'seed'),
  ('Polichinelo', 'Cardio', 'Aeróbico', 'Peso corporal', 'Saltos abrindo e fechando pernas e braços simultaneamente.', 'iniciante', 'seed'),
  ('Burpee', 'Cardio', 'Funcional', 'Peso corporal', 'Agacha, estende o corpo para a posição de flexão, retorna e salta.', 'avancado', 'seed')
on conflict (name) where (professional_id is null) do nothing;

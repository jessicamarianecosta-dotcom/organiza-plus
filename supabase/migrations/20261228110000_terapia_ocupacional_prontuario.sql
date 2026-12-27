-- Painel especializado de Terapia Ocupacional. Tudo aditivo: nenhuma
-- tabela/coluna/política existente é removida ou recriada. Reaproveita
-- patients, patient_documents, appointments, journeys, clinical_records,
-- treatment_plans/treatment_plan_steps e therapy_activities já criadas para
-- Fisioterapia/Fonoaudiologia, além dos campos guardian_* e
-- guardian_access_enabled/submitted_by já genéricos desde a Fonoaudiologia.

-- ── Pacientes: anamnese ocupacional (responsáveis e objetivos terapêuticos
-- reaproveitam guardian_* e therapeutic_goals já existentes) ──
alter table patients add column if not exists occupational_development_history text;
alter table patients add column if not exists occupational_family_context text;
alter table patients add column if not exists occupational_school_work_context text;
alter table patients add column if not exists occupational_functional_complaints text;
alter table patients add column if not exists occupational_daily_activities_notes text;
alter table patients add column if not exists occupational_skills_notes text;
alter table patients add column if not exists occupational_interests text;
alter table patients add column if not exists occupational_environmental_barriers text;
alter table patients add column if not exists occupational_anamnesis_notes text;

-- ── Avaliação funcional (desempenho ocupacional) — snapshot por data, mesmo
-- padrão de speech_evaluations/functional_evaluations ──
create table if not exists occupational_evaluations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  evaluation_date date not null default current_date,
  self_care text,
  feeding text,
  dressing text,
  hygiene text,
  bathing text,
  toilet_use text,
  functional_mobility text,
  routine_organization text,
  social_participation text,
  school_activities text,
  work_activities text,
  leisure text,
  task_independence text,
  assistance_level_notes text,
  difficulties text,
  capabilities text,
  clinical_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists occupational_evaluations_patient_idx on occupational_evaluations(patient_id, evaluation_date desc);
create index if not exists occupational_evaluations_professional_idx on occupational_evaluations(professional_id);

alter table occupational_evaluations enable row level security;

drop policy if exists "occupational_evaluations_owner_rw" on occupational_evaluations;
create policy "occupational_evaluations_owner_rw" on occupational_evaluations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists occupational_evaluations_set_updated_at on occupational_evaluations;
create trigger occupational_evaluations_set_updated_at
  before update on occupational_evaluations
  for each row execute function update_updated_at();

-- ── Matriz de habilidades — lançamentos datados por categoria/habilidade.
-- category é vocabulário livre (coordenação motora fina/ampla, planejamento
-- motor, equilíbrio, organização, atenção funcional, sequenciamento,
-- autonomia, interação social, participação nas atividades diárias...), sem
-- check rígido, conforme pedido ("critérios configuráveis pelo profissional") ──
create table if not exists skill_matrix_entries (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  category text not null,
  skill_name text,
  performance_level text,
  assessed_date date not null default current_date,
  observations text,
  created_at timestamptz not null default now()
);

create index if not exists skill_matrix_entries_patient_cat_date_idx on skill_matrix_entries(patient_id, category, assessed_date desc);
create index if not exists skill_matrix_entries_professional_idx on skill_matrix_entries(professional_id);

alter table skill_matrix_entries enable row level security;

drop policy if exists "skill_matrix_entries_owner_rw" on skill_matrix_entries;
create policy "skill_matrix_entries_owner_rw" on skill_matrix_entries
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Atividades de vida diária (AVDs) — registros datados por atividade,
-- permitindo comparação ao longo do tempo. activity e independence_level são
-- vocabulário livre (configurável pelo profissional) ──
create table if not exists adl_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  record_date date not null default current_date,
  activity text not null,
  independence_level text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists adl_records_patient_activity_date_idx on adl_records(patient_id, activity, record_date desc);
create index if not exists adl_records_professional_idx on adl_records(professional_id);

alter table adl_records enable row level security;

drop policy if exists "adl_records_owner_rw" on adl_records;
create policy "adl_records_owner_rw" on adl_records
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Integração e processamento sensorial — registro descritivo. Nunca
-- apresentado como diagnóstico automático nem substitui instrumentos
-- padronizados (reforçado na UI) ──
create table if not exists sensory_processing_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  record_date date not null default current_date,
  tactile_sensitivity text,
  auditory_responses text,
  visual_responses text,
  vestibular_experiences text,
  proprioceptive_experiences text,
  feeding_oral_aspects text,
  strategies_used text,
  clinical_notes text,
  created_at timestamptz not null default now()
);

create index if not exists sensory_processing_records_patient_idx on sensory_processing_records(patient_id, record_date desc);
create index if not exists sensory_processing_records_professional_idx on sensory_processing_records(professional_id);

alter table sensory_processing_records enable row level security;

drop policy if exists "sensory_processing_records_owner_rw" on sensory_processing_records;
create policy "sensory_processing_records_owner_rw" on sensory_processing_records
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Adaptações e acessibilidade — vínculo opcional a um plano terapêutico
-- (objetivos terapêuticos) já existente ──
create table if not exists occupational_adaptations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  category text,
  description text not null,
  treatment_plan_id uuid references treatment_plans(id) on delete set null,
  created_at timestamptz not null default now()
);

create index if not exists occupational_adaptations_patient_idx on occupational_adaptations(patient_id, created_at desc);
create index if not exists occupational_adaptations_professional_idx on occupational_adaptations(professional_id);

alter table occupational_adaptations enable row level security;

drop policy if exists "occupational_adaptations_owner_rw" on occupational_adaptations;
create policy "occupational_adaptations_owner_rw" on occupational_adaptations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Jornada: upload de vídeo (pedido explícito do painel de TO — foto e
-- vídeo, diferente de Fono que só tinha áudio). Mesmo padrão de
-- journey_photos/journey_audio: bucket privado + tabela + leitura só pelo
-- profissional dono da Jornada; todo acesso de storage passa pelo client
-- service-role nas rotas server-side (sem policy de insert/select para anon) ──
insert into storage.buckets (id, name, public)
values ('journey-video', 'journey-video', false)
on conflict (id) do update set public = false;

create table if not exists journey_videos (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  entry_id uuid references journey_entries(id) on delete set null,
  storage_path text not null,
  caption text,
  file_size_bytes integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists journey_videos_journey_idx on journey_videos(journey_id);

alter table journey_videos enable row level security;

drop policy if exists "journey_videos_professional_read" on journey_videos;
create policy "journey_videos_professional_read" on journey_videos
  for select
  using (exists (select 1 from journeys j where j.id = journey_videos.journey_id and j.professional_id = auth.uid()));

-- ── account_usage: somar também o armazenamento de vídeos da Jornada ──
create or replace view account_usage as
select
  p.id as professional_id,
  (select count(*) from journeys j where j.professional_id = p.id and j.status = 'active') as active_journeys,
  (
    (select coalesce(sum(jp.file_size_bytes), 0) from journey_photos jp join journeys j on j.id = jp.journey_id where j.professional_id = p.id)
    + (select coalesce(sum(ja.file_size_bytes), 0) from journey_audio ja join journeys j on j.id = ja.journey_id where j.professional_id = p.id)
    + (select coalesce(sum(jv.file_size_bytes), 0) from journey_videos jv join journeys j on j.id = jv.journey_id where j.professional_id = p.id)
  ) as storage_used_bytes
from profiles p;

-- ── Seed de atividades de Terapia Ocupacional em therapy_activities (tabela
-- genérica já criada para Fonoaudiologia, pensada para reaproveitamento por
-- Psicopedagogia/TO). Só texto, sem mídia real — mesmo critério de direitos
-- autorais já usado no seed de Fonoaudiologia ──
insert into therapy_activities (professional_id, name, category, skill_area, objective, description, instructions, difficulty_level, age_range, source) values
(null, 'Pinça fina com grãos', 'Coordenação motora fina', 'Coordenação motora fina', 'Desenvolver preensão em pinça', 'Transferir grãos (feijão, milho) de um pote a outro usando pinça digital.', 'Sentar confortavelmente; usar polegar e indicador para pegar um grão de cada vez; variar o tamanho do recipiente de destino.', 'iniciante', 'infantil', 'seed'),
(null, 'Recorte com tesoura', 'Coordenação motora fina', 'Coordenação motora fina', 'Treinar coordenação bimanual e força de pinça', 'Recortar linhas retas, onduladas e formas simples em papel.', 'Oferecer tesoura adequada à mão dominante; começar com linhas retas antes de curvas.', 'intermediario', 'infantil', 'seed'),
(null, 'Rosqueamento de parafusos e porcas', 'Coordenação motora fina', 'Coordenação motora fina', 'Treinar rotação de punho e preensão', 'Encaixar e rosquear parafusos de brinquedo em porcas de tamanhos variados.', 'Demonstrar o movimento de rotação; aumentar a dificuldade com peças menores.', 'intermediario', 'todas as idades', 'seed'),
(null, 'Arremesso e recepção de bola', 'Coordenação motora ampla', 'Coordenação motora ampla', 'Desenvolver coordenação óculo-manual e força de membros superiores', 'Arremessar e receber bolas de tamanhos e pesos variados a distâncias progressivas.', 'Começar com bola grande e leve a curta distância; aumentar a distância gradualmente.', 'iniciante', 'todas as idades', 'seed'),
(null, 'Circuito de obstáculos', 'Coordenação motora ampla', 'Coordenação motora ampla', 'Treinar coordenação, equilíbrio e planejamento motor', 'Percorrer um circuito com obstáculos simples (pular, contornar, engatinhar).', 'Montar o circuito em espaço seguro; demonstrar o percurso antes de pedir para o paciente repetir.', 'intermediario', 'infantil', 'seed'),
(null, 'Sequência de passos — rotina de higiene', 'Planejamento motor', 'Planejamento motor', 'Treinar sequenciamento de etapas de uma atividade cotidiana', 'Executar a sequência completa de escovar os dentes, passo a passo.', 'Usar apoio visual com os passos ilustrados, se necessário; reduzir o apoio gradualmente.', 'iniciante', 'todas as idades', 'seed'),
(null, 'Imitação de posturas corporais', 'Planejamento motor', 'Planejamento motor', 'Estimular praxia e imitação motora', 'Imitar posturas e sequências de movimento demonstradas pelo profissional.', 'Começar com posturas simples de um segmento corporal; evoluir para sequências com múltiplos segmentos.', 'intermediario', 'infantil', 'seed'),
(null, 'Equilíbrio em superfície instável', 'Equilíbrio', 'Equilíbrio', 'Desenvolver equilíbrio estático e dinâmico', 'Permanecer em pé e realizar pequenos movimentos sobre superfície instável (almofada, disco de equilíbrio).', 'Supervisionar de perto por segurança; oferecer apoio próximo nas primeiras tentativas.', 'intermediario', 'todas as idades', 'seed'),
(null, 'Caminhar sobre linha reta', 'Equilíbrio', 'Equilíbrio', 'Treinar equilíbrio dinâmico e controle postural', 'Caminhar sobre uma linha marcada no chão, com e sem apoio dos braços.', 'Demonstrar o padrão de marcha esperado; variar a velocidade conforme a evolução.', 'iniciante', 'todas as idades', 'seed'),
(null, 'Organização de materiais por categoria', 'Organização', 'Organização', 'Treinar classificação e organização de objetos', 'Separar e guardar objetos do cotidiano (brinquedos, utensílios) por categoria ou cor.', 'Começar com poucas categorias bem diferenciadas; aumentar a quantidade gradualmente.', 'iniciante', 'todas as idades', 'seed'),
(null, 'Montagem de quebra-cabeça', 'Organização', 'Organização', 'Desenvolver percepção espacial e organização visual', 'Montar quebra-cabeças de complexidade crescente.', 'Iniciar com poucas peças e peças grandes; aumentar o número de peças conforme o progresso.', 'intermediario', 'todas as idades', 'seed'),
(null, 'Atenção sustentada em tarefa de busca visual', 'Atenção funcional', 'Atenção funcional', 'Treinar atenção sustentada e seletiva', 'Localizar objetos ou figuras específicas em meio a um conjunto variado.', 'Controlar o tempo de tarefa conforme a tolerância observada; reduzir distratores no ambiente.', 'intermediario', 'todas as idades', 'seed'),
(null, 'Seguir instruções em etapas', 'Sequenciamento', 'Sequenciamento', 'Treinar compreensão e execução de sequência de comandos', 'Executar uma série de 2 a 4 instruções simples em ordem.', 'Começar com 2 etapas; aumentar o número de etapas conforme o desempenho.', 'iniciante', 'infantil', 'seed'),
(null, 'Montagem de receita simples em etapas', 'Sequenciamento', 'Sequenciamento', 'Treinar sequenciamento aplicado a uma atividade funcional', 'Preparar um alimento simples seguindo a ordem correta das etapas (ex.: sanduíche).', 'Usar apoio visual com as etapas numeradas; supervisionar o uso de utensílios com segurança.', 'intermediario', 'todas as idades', 'seed'),
(null, 'Vestir-se com apoio reduzido', 'Autonomia', 'AVDs', 'Promover independência no vestuário', 'Praticar vestir e tirar peças de roupa com o menor apoio possível.', 'Oferecer roupas com fechos mais simples no início (velcro, elástico); reduzir o apoio físico progressivamente.', 'intermediario', 'infantil', 'seed'),
(null, 'Escovação dos dentes independente', 'Autonomia', 'AVDs', 'Promover autonomia na higiene bucal', 'Realizar a escovação dos dentes de forma independente ou com apoio mínimo.', 'Usar apoio visual com os passos; supervisionar apenas quando necessário.', 'iniciante', 'infantil', 'seed'),
(null, 'Uso do talher para se alimentar', 'AVDs', 'AVDs', 'Desenvolver independência alimentar', 'Praticar o uso de talheres adaptados ou convencionais durante a refeição.', 'Escolher talher adequado ao nível de habilidade; reduzir a assistência física gradualmente.', 'iniciante', 'todas as idades', 'seed'),
(null, 'Organização da mochila/materiais escolares', 'Atividades escolares', 'Organização', 'Treinar organização aplicada ao contexto escolar', 'Organizar o material escolar conforme a rotina do dia seguinte.', 'Usar checklist visual de apoio; reduzir o apoio conforme a autonomia aumentar.', 'intermediario', 'infantil', 'seed'),
(null, 'Cópia de modelo em quadro/caderno', 'Atividades escolares', 'Coordenação motora fina', 'Treinar coordenação viso-motora aplicada à escrita', 'Copiar formas, letras ou números de um modelo apresentado.', 'Ajustar o tamanho do modelo e o tempo da tarefa à tolerância observada.', 'intermediario', 'infantil', 'seed'),
(null, 'Participação em jogo em grupo', 'Participação social', 'Interação social', 'Estimular interação social e respeito a regras', 'Participar de um jogo simples com regras, em dupla ou pequeno grupo.', 'Explicar as regras antecipadamente; mediar conflitos com apoio verbal quando necessário.', 'intermediario', 'infantil', 'seed'),
(null, 'Troca de turnos em atividade compartilhada', 'Participação social', 'Interação social', 'Treinar espera de turno e interação cooperativa', 'Realizar uma atividade que exija revezamento entre os participantes.', 'Usar apoio visual para marcar de quem é a vez; reforçar positivamente a espera adequada.', 'iniciante', 'infantil', 'seed'),
(null, 'Organização da rotina doméstica simples', 'Atividades domiciliares', 'AVDs', 'Promover participação em tarefas domésticas', 'Participar de uma tarefa doméstica simples (arrumar a cama, guardar brinquedos).', 'Dividir a tarefa em etapas pequenas; elogiar a conclusão de cada etapa.', 'iniciante', 'todas as idades', 'seed'),
(null, 'Preparo de lanche simples com supervisão', 'Atividades domiciliares', 'AVDs', 'Desenvolver autonomia em preparo de alimentos simples', 'Preparar um lanche simples (ex.: passar manteiga no pão) sob supervisão.', 'Supervisionar o uso de utensílios; adaptar conforme necessidade de segurança.', 'intermediario', 'todas as idades', 'seed'),
(null, 'Resposta a estímulo tátil variado', 'Atividades sensoriais', 'Processamento sensorial', 'Explorar e registrar respostas a diferentes texturas', 'Manipular materiais de texturas variadas (areia, massinha, tecido) observando a resposta.', 'Observar sinais de desconforto ou busca pelo estímulo; nunca forçar o contato.', 'iniciante', 'todas as idades', 'seed'),
(null, 'Atividade com estímulo proprioceptivo', 'Atividades sensoriais', 'Processamento sensorial', 'Oferecer input proprioceptivo de forma estruturada', 'Realizar atividades de empurrar, puxar ou carregar peso controlado.', 'Escolher o peso de acordo com a idade e segurança; observar a resposta do paciente durante e após.', 'intermediario', 'todas as idades', 'seed'),
(null, 'Check-in de rotina com o responsável', 'Atividades para responsáveis', 'Autonomia', 'Acompanhar a generalização das habilidades em casa', 'O responsável relata como foi a participação do paciente em uma atividade cotidiana em casa.', 'Orientar o responsável a registrar o nível de independência observado e qualquer dificuldade.', 'iniciante', 'todas as idades', 'seed')
on conflict (name) where (professional_id is null) do nothing;

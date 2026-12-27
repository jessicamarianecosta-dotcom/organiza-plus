-- Painel especializado de Fonoaudiologia. Tudo aditivo: nenhuma
-- tabela/coluna/política existente é removida ou recriada. Reaproveita
-- patients, patient_documents, appointments, journeys, clinical_records e
-- (para "plano terapêutico") treatment_plans/treatment_plan_steps já
-- criadas para Fisioterapia (20261227100000_fisioterapia_prontuario.sql)
-- em vez de duplicar estrutura equivalente.

-- ── Pacientes: dados do responsável (genérico, reaproveitável por
-- qualquer painel pediátrico futuro) + anamnese fonoaudiológica ──
alter table patients add column if not exists guardian_name text;
alter table patients add column if not exists guardian_phone text;
alter table patients add column if not exists guardian_relationship text;

alter table patients add column if not exists fono_main_complaint text;
alter table patients add column if not exists fono_development_history text;
alter table patients add column if not exists fono_speech_language_history text;
alter table patients add column if not exists fono_communication_notes text;
alter table patients add column if not exists fono_school_history text;
alter table patients add column if not exists fono_anamnesis_notes text;

-- ── Avaliação fonoaudiológica (snapshot por data, mesmo padrão de
-- functional_evaluations da Fisioterapia) ──
create table if not exists speech_evaluations (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  evaluation_date date not null default current_date,
  instruments_used text,
  receptive_language text,
  expressive_language text,
  articulation text,
  phonology text,
  fluency text,
  voice text,
  communication text,
  orofacial_motricity text,
  orofacial_functions text,
  hearing_aspects text,
  feeding_swallowing text,
  clinical_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists speech_evaluations_patient_idx on speech_evaluations(patient_id, evaluation_date desc);
create index if not exists speech_evaluations_professional_idx on speech_evaluations(professional_id);

alter table speech_evaluations enable row level security;

drop policy if exists "speech_evaluations_owner_rw" on speech_evaluations;
create policy "speech_evaluations_owner_rw" on speech_evaluations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists speech_evaluations_set_updated_at on speech_evaluations;
create trigger speech_evaluations_set_updated_at
  before update on speech_evaluations
  for each row execute function update_updated_at();

-- ── Metas por habilidade ──
-- skill_area é vocabulário livre (linguagem, vocabulário, comunicação,
-- articulação, fonologia, fluência, voz, motricidade orofacial, outra...),
-- sem check rígido para não travar futuras habilidades/painéis.
create table if not exists speech_goals (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  skill_area text not null,
  description text,
  objective text,
  start_date date not null default current_date,
  deadline date,
  tracking_criterion text,
  performance_level text,
  status text not null default 'nao_iniciada' check (status in ('nao_iniciada','em_andamento','alcancada','revisada')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists speech_goals_patient_idx on speech_goals(patient_id, created_at desc);
create index if not exists speech_goals_professional_idx on speech_goals(professional_id);

alter table speech_goals enable row level security;

drop policy if exists "speech_goals_owner_rw" on speech_goals;
create policy "speech_goals_owner_rw" on speech_goals
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists speech_goals_set_updated_at on speech_goals;
create trigger speech_goals_set_updated_at
  before update on speech_goals
  for each row execute function update_updated_at();

-- Histórico de evolução de cada meta.
create table if not exists speech_goal_updates (
  id uuid primary key default gen_random_uuid(),
  goal_id uuid not null references speech_goals(id) on delete cascade,
  update_date date not null default current_date,
  performance_level text,
  note text,
  created_at timestamptz not null default now()
);

create index if not exists speech_goal_updates_goal_idx on speech_goal_updates(goal_id, update_date desc);

alter table speech_goal_updates enable row level security;

drop policy if exists "speech_goal_updates_owner_rw" on speech_goal_updates;
create policy "speech_goal_updates_owner_rw" on speech_goal_updates
  for all
  using (goal_id in (select id from speech_goals where professional_id = auth.uid()))
  with check (goal_id in (select id from speech_goals where professional_id = auth.uid()));

-- ── Registro de acertos e erros em atividades ──
create table if not exists performance_logs (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  log_date date not null default current_date,
  activity text not null,
  skill_area text,
  attempts integer,
  correct_count integer,
  incorrect_count integer,
  independent_responses integer,
  assisted_responses integer,
  support_level text,
  notes text,
  created_at timestamptz not null default now()
);

create index if not exists performance_logs_comparison_idx on performance_logs(patient_id, skill_area, log_date desc);
create index if not exists performance_logs_professional_idx on performance_logs(professional_id);

alter table performance_logs enable row level security;

drop policy if exists "performance_logs_owner_rw" on performance_logs;
create policy "performance_logs_owner_rw" on performance_logs
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

-- ── Biblioteca de atividades terapêuticas ──
-- Mesmo padrão de "exercises" (seed global + personalizado por
-- profissional), mas genérica o bastante para ser reaproveitada por
-- Psicopedagogia/Terapia Ocupacional no futuro, em vez de duplicar o
-- conceito de "exercises" (que é moldado para exercício físico).
create table if not exists therapy_activities (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references profiles(id) on delete cascade,
  name text not null,
  category text,
  skill_area text,
  objective text,
  description text,
  instructions text,
  image_url text,
  audio_url text,
  video_url text,
  materials_needed text,
  difficulty_level text,
  age_range text,
  source text not null default 'custom' check (source in ('seed','custom')),
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists therapy_activities_professional_idx on therapy_activities(professional_id);
create index if not exists therapy_activities_category_idx on therapy_activities(category);
create index if not exists therapy_activities_name_trgm_idx on therapy_activities using gin (name gin_trgm_ops);
create unique index if not exists therapy_activities_global_name_unique_idx
  on therapy_activities(name) where (professional_id is null);

alter table therapy_activities enable row level security;

drop policy if exists "therapy_activities_select" on therapy_activities;
create policy "therapy_activities_select" on therapy_activities
  for select
  using (professional_id is null or professional_id = auth.uid());

drop policy if exists "therapy_activities_insert_own" on therapy_activities;
create policy "therapy_activities_insert_own" on therapy_activities
  for insert
  with check (professional_id = auth.uid());

drop policy if exists "therapy_activities_update_own" on therapy_activities;
create policy "therapy_activities_update_own" on therapy_activities
  for update
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop policy if exists "therapy_activities_delete_own" on therapy_activities;
create policy "therapy_activities_delete_own" on therapy_activities
  for delete
  using (professional_id = auth.uid());

drop trigger if exists therapy_activities_set_updated_at on therapy_activities;
create trigger therapy_activities_set_updated_at
  before update on therapy_activities
  for each row execute function update_updated_at();

-- ── Materiais terapêuticos: vínculo opcional a meta/sessão ──
-- Reaproveita patient_documents (já genérica: file_url/file_name/file_type/
-- document_type) em vez de criar outra tabela de arquivos.
alter table patient_documents add column if not exists goal_id uuid references speech_goals(id) on delete set null;
alter table patient_documents add column if not exists session_record_id uuid references clinical_records(id) on delete set null;

-- ── Jornada: acesso do responsável ──
-- Reaproveita o mesmo link/token e a mesma verificação de identidade já
-- existentes (birth_date/phone_last4). Ao responder, a pessoa escolhe
-- "Sou eu"/"Sou responsável" e isso fica marcado em journey_entries.
alter table journeys add column if not exists guardian_access_enabled boolean not null default false;

alter table journey_entries add column if not exists submitted_by text not null default 'paciente' check (submitted_by in ('paciente','responsavel'));

-- ── Storage: bucket privado para áudios da Jornada (voz/fala) ──
-- Mesmo padrão de journey-photos: bucket nunca público, acesso sempre por
-- signed URL de curta duração gerada server-side.
create table if not exists journey_audio (
  id uuid primary key default gen_random_uuid(),
  journey_id uuid not null references journeys(id) on delete cascade,
  entry_id uuid references journey_entries(id) on delete set null,
  storage_path text not null,
  caption text,
  file_size_bytes integer not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists journey_audio_journey_idx on journey_audio(journey_id);

alter table journey_audio enable row level security;

drop policy if exists "journey_audio_professional_read" on journey_audio;
create policy "journey_audio_professional_read" on journey_audio
  for select
  using (journey_id in (select id from journeys where professional_id = auth.uid()));

insert into storage.buckets (id, name, public)
values ('journey-audio', 'journey-audio', false)
on conflict (id) do update set public = false;
-- Sem policy de select/insert para anon/authenticated no bucket: todo
-- acesso passa pela service role nas rotas de servidor, que já validaram
-- o token da Jornada antes de tocar no Storage (mesmo padrão de
-- journey-photos).

-- ── Uso de armazenamento: inclui também os áudios da Jornada ──
create or replace view account_usage with (security_invoker = true) as
select
  p.id as professional_id,
  (select count(*) from journeys j where j.professional_id = p.id and j.status = 'active') as active_journeys,
  (select coalesce(sum(jp.file_size_bytes), 0)
     from journey_photos jp join journeys j on j.id = jp.journey_id
    where j.professional_id = p.id)
  +
  (select coalesce(sum(ja.file_size_bytes), 0)
     from journey_audio ja join journeys j on j.id = ja.journey_id
    where j.professional_id = p.id) as storage_used_bytes
from profiles p;

-- ── Seed de atividades fonoaudiológicas (só texto, sem mídia de
-- terceiros, mesmo critério do seed de exercícios de Fisioterapia) ──
insert into therapy_activities (name, category, skill_area, objective, description, instructions, difficulty_level, age_range, source)
values
  ('Nomeação de figuras do cotidiano', 'Linguagem', 'Linguagem expressiva', 'Ampliar vocabulário expressivo', 'Apresentar figuras de objetos do dia a dia para o paciente nomear.', 'Mostre uma figura por vez e peça para nomear; reforce positivamente acertos e modele a palavra em caso de erro.', 'iniciante', 'infantil', 'seed'),
  ('Categorização semântica', 'Vocabulário', 'Vocabulário', 'Organizar o léxico em categorias', 'Separar cartões de figuras em categorias (animais, frutas, roupas...).', 'Peça para agrupar os cartões por categoria e justificar a escolha.', 'intermediario', 'infantil', 'seed'),
  ('Ampliação de frases', 'Linguagem', 'Linguagem expressiva', 'Aumentar o comprimento médio do enunciado', 'Expandir frases curtas do paciente em frases mais completas.', 'Repita a frase do paciente acrescentando um elemento (sujeito, verbo, complemento) e peça para ele repetir.', 'intermediario', 'infantil', 'seed'),
  ('Compreensão de ordens simples', 'Linguagem', 'Linguagem receptiva', 'Avaliar/estimular compreensão verbal', 'Dar comandos simples de uma etapa para o paciente executar.', 'Dê um comando por vez ("pegue o lápis"), sem apoio gestual, e observe a execução.', 'iniciante', 'infantil', 'seed'),
  ('Compreensão de ordens complexas', 'Linguagem', 'Linguagem receptiva', 'Estimular compreensão de comandos de múltiplas etapas', 'Dar comandos com duas ou mais etapas.', 'Dê o comando completo uma única vez ("pegue o lápis e coloque em cima da mesa") e observe a sequência de execução.', 'avancado', 'infantil', 'seed'),
  ('Discriminação de fonemas mínimos', 'Fonologia', 'Fonologia', 'Trabalhar pares mínimos', 'Apresentar pares de palavras que diferem por um fonema (ex.: "faca/vaca").', 'Diga as duas palavras e peça para apontar a figura correspondente; depois peça para repetir cada uma.', 'intermediario', 'infantil', 'seed'),
  ('Produção de fonemas em sílabas isoladas', 'Articulação', 'Articulação', 'Treinar ponto e modo articulatório', 'Praticar a produção de um fonema-alvo em sílabas (ex.: "ta, te, ti, to, tu").', 'Modele a sílaba e peça repetição; dê pistas visuais/táteis conforme necessário.', 'iniciante', 'infantil', 'seed'),
  ('Produção de fonemas em palavras', 'Articulação', 'Articulação', 'Generalizar o fonema-alvo para a palavra', 'Praticar o fonema-alvo em palavras nas posições inicial, medial e final.', 'Apresente figuras cujo nome contenha o fonema-alvo nas três posições; peça nomeação.', 'intermediario', 'infantil', 'seed'),
  ('Leitura em voz alta cronometrada', 'Fluência', 'Fluência', 'Monitorar frequência e tipo de disfluências', 'Leitura de um texto curto em voz alta, cronometrada.', 'Peça para ler um parágrafo em ritmo confortável; registre o tempo e as disfluências observadas.', 'intermediario', 'adulto', 'seed'),
  ('Fala espontânea monitorada', 'Fluência', 'Fluência', 'Observar fluência em discurso espontâneo', 'Conversa dirigida sobre um tema do interesse do paciente.', 'Converse por alguns minutos e registre o tipo e a frequência das disfluências, sem interromper a fala.', 'intermediario', 'todas as idades', 'seed'),
  ('Técnica de fala leve (easy onset)', 'Fluência', 'Fluência', 'Reduzir tensão no início da fala', 'Praticar início suave da emissão de palavras que começam com vogal.', 'Modele o início suave e peça para o paciente repetir, aumentando gradualmente a complexidade da frase.', 'intermediario', 'todas as idades', 'seed'),
  ('Aquecimento vocal', 'Voz', 'Voz', 'Preparar a musculatura para a fala/canto', 'Exercícios de vibração sonorizada de lábios/língua antes do uso prolongado da voz.', 'Oriente vibração de lábios ("brrr") com som, por períodos curtos, antes de atividades de fala prolongada.', 'iniciante', 'todas as idades', 'seed'),
  ('Trato vocal semiocluído com canudo', 'Voz', 'Voz', 'Equilibrar pressão aérea e reduzir esforço vocal', 'Fonação sustentada através de um canudo em água ou ao ar livre.', 'Oriente emissão de som grave e sustentado através do canudo, por séries curtas com descanso.', 'intermediario', 'todas as idades', 'seed'),
  ('Higiene vocal — orientações', 'Voz', 'Voz', 'Reduzir comportamentos vocais abusivos', 'Orientação sobre hidratação, evitar gritar/pigarrear e repouso vocal.', 'Converse sobre hábitos vocais do dia a dia e construa, junto com o paciente, metas de mudança realistas.', 'iniciante', 'todas as idades', 'seed'),
  ('Habilidades conversacionais em pares', 'Comunicação', 'Comunicação', 'Praticar turnos de fala e escuta', 'Atividade em dupla com troca de turnos sobre um tema definido.', 'Estabeleça um tema e oriente que cada um fale e escute por igual, sem interromper o outro.', 'intermediario', 'todas as idades', 'seed'),
  ('Uso de prancha de comunicação alternativa', 'Comunicação', 'Comunicação', 'Apoiar comunicação funcional', 'Uso de prancha com símbolos para expressar necessidades básicas.', 'Apresente a prancha e modele o apontar de símbolos para formar pedidos simples; reforce toda tentativa comunicativa.', 'iniciante', 'infantil', 'seed'),
  ('Interpretação de expressões faciais', 'Comunicação', 'Comunicação', 'Trabalhar comunicação não verbal', 'Apresentar fotos de expressões faciais para identificar a emoção.', 'Mostre uma foto por vez e peça para nomear a emoção e descrever uma situação em que a sentiu.', 'intermediario', 'infantil', 'seed'),
  ('Praxias linguais', 'Motricidade orofacial', 'Motricidade orofacial', 'Melhorar mobilidade e força da língua', 'Sequência de movimentos linguais (protrusão, lateralização, elevação).', 'Demonstre cada movimento em frente ao espelho e peça para o paciente imitar, em séries curtas.', 'iniciante', 'todas as idades', 'seed'),
  ('Praxias labiais', 'Motricidade orofacial', 'Motricidade orofacial', 'Melhorar mobilidade e força labial', 'Sequência de movimentos labiais (protrusão, retração, vibração).', 'Demonstre cada movimento em frente ao espelho e peça para o paciente imitar, em séries curtas.', 'iniciante', 'todas as idades', 'seed'),
  ('Exercícios de sopro graduado', 'Motricidade orofacial', 'Motricidade orofacial', 'Trabalhar controle respiratório e selamento labial', 'Soprar objetos leves (bolinhas de algodão, apito, bolhas de sabão) a distâncias variadas.', 'Oriente inspiração nasal e sopro controlado pela boca, aumentando a distância gradualmente.', 'iniciante', 'infantil', 'seed'),
  ('Mastigação bilateral alternada', 'Motricidade orofacial', 'Funções orofaciais', 'Estimular padrão mastigatório equilibrado', 'Observar e orientar a mastigação alternando os lados da boca.', 'Ofereça alimento de consistência adequada e oriente trocar o lado de mastigação a cada poucas mordidas.', 'intermediario', 'todas as idades', 'seed'),
  ('Consciência fonológica — rimas', 'Fonologia', 'Alfabetização', 'Desenvolver consciência fonológica para alfabetização', 'Identificar e produzir palavras que rimam.', 'Diga uma palavra e peça para o paciente encontrar outra que rime, usando apoio de figuras se necessário.', 'intermediario', 'infantil', 'seed'),
  ('Segmentação silábica', 'Fonologia', 'Alfabetização', 'Apoiar consciência fonológica e leitura', 'Separar palavras em sílabas batendo palmas.', 'Diga a palavra devagar e peça para bater uma palma por sílaba, contando o total ao final.', 'iniciante', 'infantil', 'seed'),
  ('Atenção sustentada em tarefa auditiva', 'Memória e atenção', 'Memória e atenção', 'Apoiar objetivos terapêuticos que dependem de atenção auditiva', 'Identificar um som-alvo entre distratores em uma gravação ou sequência oral.', 'Peça para sinalizar (levantar a mão) toda vez que ouvir o som/palavra-alvo em meio a outros.', 'intermediario', 'todas as idades', 'seed'),
  ('Check-in de rotina com o responsável', 'Atividades para responsáveis', 'Comunicação', 'Apoiar a generalização das habilidades em casa', 'Roteiro simples para o responsável observar e registrar a comunicação da criança no dia a dia.', 'Oriente o responsável a observar situações do cotidiano (refeições, brincadeiras) e anotar como a criança se comunicou.', 'iniciante', 'infantil', 'seed')
on conflict (name) where (professional_id is null) do nothing;

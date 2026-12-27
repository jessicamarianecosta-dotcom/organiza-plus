-- Painel especializado de Nutrição (nutricionista) e Nutrologia (médico
-- nutrólogo). Tudo aditivo: nenhuma tabela/coluna/política existente é
-- removida ou recriada. Reaproveita patients, patient_documents,
-- appointments, journeys, journey_goals e clinical_records já existentes
-- em vez de duplicar estruturas (mesmo princípio da migration de
-- Psicologia, 20261224130000_psicologia_prontuario.sql).
--
-- As duas categorias profissionais (Nutricionista e Médico(a)
-- Nutrólogo(a)) caem no mesmo painel de aplicação ('nutricao' em
-- lib/panels.ts) porque usam os mesmos recursos de nutrição; a única
-- diferença de competência (conduta médica/prescrição, exclusiva do
-- nutrólogo) é tratada na camada de aplicação, sem precisar de tabela
-- nova — ela também reaproveita clinical_records.

create extension if not exists pg_trgm;

-- ── Pacientes: campos de anamnese nutricional ──
alter table patients add column if not exists health_history text;
alter table patients add column if not exists nutrition_history text;
alter table patients add column if not exists food_habits text;
alter table patients add column if not exists routine_notes text;
alter table patients add column if not exists food_restrictions text;
alter table patients add column if not exists allergies_intolerances text;
alter table patients add column if not exists food_preferences text;
alter table patients add column if not exists medications_supplements text;
alter table patients add column if not exists nutrition_objectives text;

-- ── Documentos: adiciona "exame" (ex.: relatório de bioimpedância) ao
-- conjunto de tipos já existente (documento/encaminhamento/relatório/
-- consentimento/contrato) ──
alter table patient_documents drop constraint if exists patient_documents_type_check;
alter table patient_documents add constraint patient_documents_type_check
  check (document_type in ('documento','encaminhamento','relatorio','consentimento','contrato','exame'));

-- ── Avaliação antropométrica ──
-- IMC é sempre calculado pelo banco a partir de peso/altura informados —
-- nunca digitado ou inventado pela aplicação.
create table if not exists anthropometric_evaluations (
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
  other_indicators jsonb not null default '{}'::jsonb,  -- indicadores extras configuráveis pelo profissional
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists anthropometric_evaluations_patient_idx on anthropometric_evaluations(patient_id, evaluation_date desc);
create index if not exists anthropometric_evaluations_professional_idx on anthropometric_evaluations(professional_id);

alter table anthropometric_evaluations enable row level security;

drop policy if exists "anthropometric_evaluations_owner_rw" on anthropometric_evaluations;
create policy "anthropometric_evaluations_owner_rw" on anthropometric_evaluations
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists anthropometric_evaluations_set_updated_at on anthropometric_evaluations;
create trigger anthropometric_evaluations_set_updated_at
  before update on anthropometric_evaluations
  for each row execute function update_updated_at();

-- ── Bioimpedância ──
-- Registro manual (preenchido pelo profissional a partir do que o
-- equipamento mostrou) + anexo opcional do relatório original, nunca
-- texto inventado quando o dado não foi informado.
create table if not exists bioimpedance_records (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  measured_at date not null default current_date,
  weight_kg numeric,
  body_fat_pct numeric,
  fat_mass_kg numeric,
  muscle_mass_kg numeric,
  body_water_pct numeric,
  visceral_fat numeric,
  basal_metabolism_kcal numeric,
  equipment_name text,
  report_document_id uuid references patient_documents(id) on delete set null,
  other_indicators jsonb not null default '{}'::jsonb,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists bioimpedance_records_patient_idx on bioimpedance_records(patient_id, measured_at desc);
create index if not exists bioimpedance_records_professional_idx on bioimpedance_records(professional_id);

alter table bioimpedance_records enable row level security;

drop policy if exists "bioimpedance_records_owner_rw" on bioimpedance_records;
create policy "bioimpedance_records_owner_rw" on bioimpedance_records
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists bioimpedance_records_set_updated_at on bioimpedance_records;
create trigger bioimpedance_records_set_updated_at
  before update on bioimpedance_records
  for each row execute function update_updated_at();

-- ── Biblioteca de alimentos ──
-- professional_id null = item de referência global (ex.: Tabela TACO),
-- nunca editável pela aplicação (ver policies abaixo); professional_id
-- preenchido = alimento personalizado daquele profissional. Valores
-- sempre por 100 g/100 ml; null quando a fonte não traz o dado — nunca
-- preenchido com valor inventado.
create table if not exists food_items (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid references profiles(id) on delete cascade,
  name text not null,
  category text,
  preparation text check (preparation in ('cru','cozido','preparado')),
  kcal numeric,
  protein_g numeric,
  carb_g numeric,
  fat_g numeric,
  fiber_g numeric,
  household_measures jsonb not null default '[]'::jsonb,  -- [{label:"1 colher de sopa", grams:15}, ...]
  source text not null default 'personalizado' check (source in ('taco','personalizado')),
  source_version text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists food_items_professional_idx on food_items(professional_id);
create index if not exists food_items_category_idx on food_items(category);
create index if not exists food_items_name_trgm_idx on food_items using gin (name gin_trgm_ops);
-- Evita duplicar o seed global (professional_id null) se a migration for
-- reaplicada; alimentos personalizados (professional_id preenchido) não
-- têm essa restrição, pois pertencem a profissionais diferentes.
create unique index if not exists food_items_global_name_unique_idx
  on food_items(name) where (professional_id is null);

alter table food_items enable row level security;

-- Leitura: itens globais (de referência) + os próprios do profissional.
drop policy if exists "food_items_select" on food_items;
create policy "food_items_select" on food_items
  for select
  using (professional_id is null or professional_id = auth.uid());

-- Escrita: só sobre os próprios — professional_id null (itens globais)
-- nunca satisfaz "professional_id = auth.uid()", então a aplicação nunca
-- consegue alterar/apagar um item de referência; só pode criar o seu.
drop policy if exists "food_items_insert_own" on food_items;
create policy "food_items_insert_own" on food_items
  for insert
  with check (professional_id = auth.uid());

drop policy if exists "food_items_update_own" on food_items;
create policy "food_items_update_own" on food_items
  for update
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop policy if exists "food_items_delete_own" on food_items;
create policy "food_items_delete_own" on food_items
  for delete
  using (professional_id = auth.uid());

drop trigger if exists food_items_set_updated_at on food_items;
create trigger food_items_set_updated_at
  before update on food_items
  for each row execute function update_updated_at();

-- ── Plano alimentar ──
create table if not exists meal_plans (
  id uuid primary key default gen_random_uuid(),
  patient_id uuid not null references patients(id) on delete cascade,
  professional_id uuid not null references profiles(id) on delete cascade,
  title text not null default 'Plano alimentar',
  status text not null default 'active' check (status in ('active','archived')),
  version integer not null default 1,
  shared_in_journey boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists meal_plans_patient_idx on meal_plans(patient_id, created_at desc);
create index if not exists meal_plans_professional_idx on meal_plans(professional_id);
-- No máximo um plano compartilhado "vigente" por paciente — a Jornada
-- sempre mostra um único plano ativo, nunca um escolhido por acaso.
create unique index if not exists meal_plans_one_shared_per_patient_idx
  on meal_plans(patient_id) where (shared_in_journey = true);

alter table meal_plans enable row level security;

drop policy if exists "meal_plans_owner_rw" on meal_plans;
create policy "meal_plans_owner_rw" on meal_plans
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

drop trigger if exists meal_plans_set_updated_at on meal_plans;
create trigger meal_plans_set_updated_at
  before update on meal_plans
  for each row execute function update_updated_at();

create table if not exists meal_plan_meals (
  id uuid primary key default gen_random_uuid(),
  meal_plan_id uuid not null references meal_plans(id) on delete cascade,
  name text not null,
  time time,
  sort_order integer not null default 0
);

create index if not exists meal_plan_meals_plan_idx on meal_plan_meals(meal_plan_id, sort_order);

alter table meal_plan_meals enable row level security;

drop policy if exists "meal_plan_meals_owner_rw" on meal_plan_meals;
create policy "meal_plan_meals_owner_rw" on meal_plan_meals
  for all
  using (meal_plan_id in (select id from meal_plans where professional_id = auth.uid()))
  with check (meal_plan_id in (select id from meal_plans where professional_id = auth.uid()));

create table if not exists meal_plan_items (
  id uuid primary key default gen_random_uuid(),
  meal_id uuid not null references meal_plan_meals(id) on delete cascade,
  food_item_id uuid references food_items(id) on delete set null,
  custom_label text,            -- usado quando não há food_item_id (alimento digitado livre)
  quantity numeric,
  unit text,
  notes text,
  sort_order integer not null default 0,
  check (food_item_id is not null or custom_label is not null)
);

create index if not exists meal_plan_items_meal_idx on meal_plan_items(meal_id, sort_order);

alter table meal_plan_items enable row level security;

drop policy if exists "meal_plan_items_owner_rw" on meal_plan_items;
create policy "meal_plan_items_owner_rw" on meal_plan_items
  for all
  using (meal_id in (select id from meal_plan_meals where meal_plan_id in (select id from meal_plans where professional_id = auth.uid())))
  with check (meal_id in (select id from meal_plan_meals where meal_plan_id in (select id from meal_plans where professional_id = auth.uid())));

-- ── Substituições alimentares ──
create table if not exists food_substitution_groups (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references profiles(id) on delete cascade,
  label text not null,
  created_at timestamptz not null default now()
);

create index if not exists food_substitution_groups_professional_idx on food_substitution_groups(professional_id);

alter table food_substitution_groups enable row level security;

drop policy if exists "food_substitution_groups_owner_rw" on food_substitution_groups;
create policy "food_substitution_groups_owner_rw" on food_substitution_groups
  for all
  using (professional_id = auth.uid())
  with check (professional_id = auth.uid());

create table if not exists food_substitution_items (
  id uuid primary key default gen_random_uuid(),
  group_id uuid not null references food_substitution_groups(id) on delete cascade,
  food_item_id uuid references food_items(id) on delete set null,
  custom_label text,
  equivalent_quantity numeric,
  unit text,
  check (food_item_id is not null or custom_label is not null)
);

create index if not exists food_substitution_items_group_idx on food_substitution_items(group_id);

alter table food_substitution_items enable row level security;

drop policy if exists "food_substitution_items_owner_rw" on food_substitution_items;
create policy "food_substitution_items_owner_rw" on food_substitution_items
  for all
  using (group_id in (select id from food_substitution_groups where professional_id = auth.uid()))
  with check (group_id in (select id from food_substitution_groups where professional_id = auth.uid()));

-- ── Seed da biblioteca global de alimentos (Tabela TACO, 4ª edição,
-- NEPA-UNICAMP, 2011 — valores de referência por 100 g/100 ml; campo
-- fica null quando a tabela não traz o dado, nunca inventado) ──
insert into food_items (name, category, preparation, kcal, protein_g, carb_g, fat_g, fiber_g, household_measures, source, source_version)
values
  ('Arroz, branco, cru', 'Cereais e derivados', 'cru', 358, 7.2, 78.8, 0.3, 1.6, '[{"label":"1 xícara de chá","grams":180}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Arroz, branco, cozido', 'Cereais e derivados', 'cozido', 128, 2.5, 28.1, 0.2, 1.6, '[{"label":"1 colher de servir","grams":90},{"label":"1 xícara de chá","grams":158}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Arroz, integral, cozido', 'Cereais e derivados', 'cozido', 124, 2.6, 25.8, 1.0, 2.7, '[{"label":"1 colher de servir","grams":90}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Feijão, carioca, cru', 'Leguminosas', 'cru', 329, 20.0, 61.2, 1.3, 18.4, '[{"label":"1 xícara de chá","grams":180}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Feijão, carioca, cozido', 'Leguminosas', 'cozido', 76, 4.8, 13.6, 0.5, 8.5, '[{"label":"1 concha média","grams":80}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Feijão, preto, cozido', 'Leguminosas', 'cozido', 77, 4.5, 14.0, 0.5, 8.4, '[{"label":"1 concha média","grams":80}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Lentilha, cozida', 'Leguminosas', 'cozido', 93, 6.3, 16.3, 0.5, 7.9, '[{"label":"1 concha média","grams":80}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Grão-de-bico, cozido', 'Leguminosas', 'cozido', 164, 8.4, 27.4, 2.6, 7.4, '[{"label":"1 concha média","grams":80}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Macarrão, cozido', 'Cereais e derivados', 'cozido', 111, 3.9, 23.0, 0.4, 1.3, '[{"label":"1 pegador","grams":100}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Pão francês', 'Cereais e derivados', 'preparado', 300, 8.0, 58.6, 3.1, 2.3, '[{"label":"1 unidade","grams":50}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Pão de forma, integral', 'Cereais e derivados', 'preparado', 253, 9.4, 49.9, 3.3, 6.9, '[{"label":"1 fatia","grams":25}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Aveia, flocos', 'Cereais e derivados', 'cru', 394, 13.9, 66.6, 8.5, 9.1, '[{"label":"1 colher de sopa","grams":15}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Batata, inglesa, cozida', 'Verduras, hortaliças e derivados', 'cozido', 52, 1.2, 11.9, 0.0, 1.3, '[{"label":"1 unidade média","grams":100}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Batata-doce, cozida', 'Verduras, hortaliças e derivados', 'cozido', 77, 0.6, 18.4, 0.1, 2.2, '[{"label":"1 unidade média","grams":100}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Mandioca, cozida', 'Verduras, hortaliças e derivados', 'cozido', 125, 0.6, 30.1, 0.3, 1.6, '[{"label":"1 pedaço médio","grams":100}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Alface, crespa, crua', 'Verduras, hortaliças e derivados', 'cru', 11, 1.3, 1.7, 0.2, 1.7, '[{"label":"1 folha","grams":10}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Tomate, cru', 'Verduras, hortaliças e derivados', 'cru', 15, 1.1, 3.1, 0.2, 1.2, '[{"label":"1 unidade média","grams":90}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Cenoura, crua', 'Verduras, hortaliças e derivados', 'cru', 34, 1.3, 7.7, 0.2, 3.2, '[{"label":"1 unidade média","grams":60}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Brócolis, cozido', 'Verduras, hortaliças e derivados', 'cozido', 25, 2.1, 4.4, 0.5, 3.4, '[{"label":"1 xícara de chá","grams":90}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Couve, manteiga, crua', 'Verduras, hortaliças e derivados', 'cru', 27, 2.9, 4.3, 0.5, 3.1, '[{"label":"1 colher de sopa picada","grams":15}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Banana, prata', 'Frutas e derivados', 'cru', 98, 1.3, 26.0, 0.1, 2.0, '[{"label":"1 unidade média","grams":70}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Maçã, crua, com casca', 'Frutas e derivados', 'cru', 56, 0.3, 15.2, 0.0, 1.3, '[{"label":"1 unidade média","grams":130}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Laranja, pêra, crua', 'Frutas e derivados', 'cru', 37, 1.0, 8.9, 0.1, 0.8, '[{"label":"1 unidade média","grams":180}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Mamão, papaia, cru', 'Frutas e derivados', 'cru', 40, 0.5, 10.4, 0.1, 1.0, '[{"label":"1 fatia média","grams":100}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Morango, cru', 'Frutas e derivados', 'cru', 30, 0.9, 6.8, 0.3, 1.7, '[{"label":"1 unidade","grams":12}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Abacate, cru', 'Frutas e derivados', 'cru', 96, 1.2, 6.0, 8.4, 6.3, '[{"label":"1 colher de sopa","grams":30}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Carne, bovina, patinho, cru', 'Carnes e derivados', 'cru', 134, 21.9, 0.0, 4.6, 0.0, '[{"label":"1 bife médio","grams":100}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Carne, bovina, patinho, grelhado', 'Carnes e derivados', 'preparado', 219, 35.9, 0.0, 7.3, 0.0, '[{"label":"1 bife médio","grams":100}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Frango, peito, sem pele, cru', 'Carnes e derivados', 'cru', 119, 21.5, 0.0, 2.6, 0.0, '[{"label":"1 filé médio","grams":100}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Frango, peito, sem pele, grelhado', 'Carnes e derivados', 'preparado', 159, 32.0, 0.0, 2.5, 0.0, '[{"label":"1 filé médio","grams":100}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Tilápia, filé, cru', 'Pescados e frutos do mar', 'cru', 97, 18.4, 0.0, 2.0, 0.0, '[{"label":"1 filé médio","grams":120}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Ovo, de galinha, inteiro, cozido', 'Ovos e derivados', 'cozido', 146, 13.3, 0.6, 9.5, 0.0, '[{"label":"1 unidade","grams":50}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Leite, de vaca, integral', 'Leite e derivados', null, 61, 2.9, 4.3, 3.2, 0.0, '[{"label":"1 copo","grams":200}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Leite, de vaca, desnatado', 'Leite e derivados', null, 35, 3.4, 4.9, 0.2, 0.0, '[{"label":"1 copo","grams":200}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Iogurte, natural, integral', 'Leite e derivados', null, 51, 4.3, 1.9, 3.0, 0.0, '[{"label":"1 pote","grams":200}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Queijo, minas, frescal', 'Leite e derivados', null, 264, 17.4, 3.2, 20.2, 0.0, '[{"label":"1 fatia","grams":30}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Queijo, muçarela', 'Leite e derivados', null, 330, 22.6, 3.0, 25.2, 0.0, '[{"label":"1 fatia","grams":15}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Azeite de oliva, extra virgem', 'Óleos e gorduras', null, 884, 0.0, 0.0, 100.0, 0.0, '[{"label":"1 colher de sopa","grams":13}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Óleo de soja', 'Óleos e gorduras', null, 884, 0.0, 0.0, 100.0, 0.0, '[{"label":"1 colher de sopa","grams":13}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Castanha-do-brasil', 'Nozes e sementes', 'cru', 643, 14.5, 12.3, 63.5, 7.9, '[{"label":"1 unidade","grams":5}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Amendoim, torrado', 'Nozes e sementes', 'preparado', 606, 25.9, 20.3, 49.9, 8.0, '[{"label":"1 colher de sopa","grams":10}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Açúcar, cristal', 'Açúcares e doces', null, 387, 0.0, 99.5, 0.0, 0.0, '[{"label":"1 colher de sopa","grams":20}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Mel, de abelha', 'Açúcares e doces', null, 309, 0.4, 84.0, 0.0, 0.0, '[{"label":"1 colher de sopa","grams":20}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Água de coco', 'Bebidas', null, 22, 0.4, 5.3, 0.1, 0.0, '[{"label":"1 copo","grams":200}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Café, infusão 10%', 'Bebidas', null, 9, 0.4, 1.9, 0.1, null, '[{"label":"1 xícara de café","grams":50}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Suco de laranja', 'Bebidas', null, 36, 0.5, 8.1, 0.1, 0.1, '[{"label":"1 copo","grams":200}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Tapioca (goma hidratada), crua', 'Cereais e derivados', 'cru', 240, 0.0, 59.3, 0.0, null, '[{"label":"1 colher de sopa","grams":15}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Quinoa, grão, cru', 'Cereais e derivados', 'cru', 374, 14.1, 64.2, 6.1, 7.0, '[{"label":"1 colher de sopa","grams":15}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011'),
  ('Granola', 'Cereais e derivados', 'preparado', 424, 10.8, 66.3, 14.0, 6.7, '[{"label":"1 colher de sopa","grams":15}]', 'taco', 'Tabela TACO, 4ª edição, NEPA-UNICAMP, 2011')
on conflict (name) where (professional_id is null) do nothing;

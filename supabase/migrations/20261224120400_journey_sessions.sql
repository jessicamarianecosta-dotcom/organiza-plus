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

-- Serviço escolhido no agendamento.
-- As colunas abaixo já existem em produção (criadas em 21/12/2026 fora deste
-- repositório). Esta migration só registra o estado no repositório e é
-- segura de rodar de novo: não recria nada nem mexe em dados.
-- service_name guarda o nome do serviço no momento do agendamento, para o
-- histórico continuar legível se o serviço for renomeado ou excluído.

alter table appointments add column if not exists service_id uuid references services(id) on delete set null;
alter table appointments add column if not exists service_name text;

-- A função de auditoria do prontuário só deve rodar via trigger (before
-- update em clinical_records), nunca ser chamável diretamente por RPC
-- por um usuário autenticado ou anônimo.
revoke execute on function public.log_clinical_record_edit() from public;

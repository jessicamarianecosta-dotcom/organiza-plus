-- "Combinados" da sessão — o que ficou acertado com o paciente, separado
-- da síntese/evolução/objetivos já existentes no prontuário.
alter table clinical_records add column if not exists agreements text;

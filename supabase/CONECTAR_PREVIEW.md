# Status: migrations já aplicadas em produção

As 6 migrations em `supabase/migrations/` já foram aplicadas no projeto
Supabase real do Organiza+ (`fqxwmvcxxhtgbxsuqaty`), em 24/12/2026,
diretamente via MCP. Nenhum dado existente foi alterado ou removido —
só adições (tabelas, colunas, políticas novas). 5 pacientes foram
migrados automaticamente a partir do histórico de agendamentos já
existente.

Para gerar dados fictícios de demonstração (opcional, sem tocar em
pacientes/profissionais reais):

```bash
SUPABASE_URL=https://fqxwmvcxxhtgbxsuqaty.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=<sua service role key> \
DEMO_PASSWORD=<senha que a conta demo vai ter> \
node scripts/seed-production-demo.mjs
```

O preview da Vercel (projeto `organiza-plus`, branch `claude/fervent-brown-d8x7na`)
já aponta para esse mesmo banco e deve estar com todos os módulos
funcionando agora.

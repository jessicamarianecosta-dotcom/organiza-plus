# Conectar o preview ao Supabase real do Organiza+

Esta sessão não tem acesso MCP ao projeto Supabase real do Organiza+
(`fqxwmvcxxhtgbxsuqaty`) — só enxerga "Vertta Fidelidade" e
"precy-assistente", que não devem ser usados. Por isso as migrations
abaixo precisam ser aplicadas por você (ou por quem tiver acesso ao
projeto), em 2 passos rápidos. Depois disso o preview da Vercel já
funciona com o módulo completo.

## Passo 1 — Rodar as migrations (uma vez)

1. Abra o projeto `fqxwmvcxxhtgbxsuqaty` no [Supabase Studio](https://supabase.com/dashboard) → **SQL Editor**.
2. Cole e rode o arquivo inteiro: `supabase/APPLY_TO_PRODUCTION.sql`.
   - É aditivo: só cria tabelas/colunas novas (`create table if not exists`,
     `add column if not exists`) e políticas de RLS. Não apaga nem altera
     nenhum dado, tabela ou coluna existente.
   - Pode rodar de novo sem erro, se precisar.

## Passo 2 (opcional) — Dados fictícios de demonstração

Para não testar em cima de pacientes/profissionais reais, rode localmente
(nunca aqui nesta sessão, para o `service_role` key do projeto real não
precisar ser compartilhado):

```bash
SUPABASE_URL=https://fqxwmvcxxhtgbxsuqaty.supabase.co \
SUPABASE_SERVICE_ROLE_KEY=<sua service role key> \
node scripts/seed-production-demo.mjs
```

Isso cria **um profissional novo** (`demo.nutri@organizaplus.test` /
`DemoSenha123!`), com pacientes, serviços e uma Jornada fictícios — nenhum
dado real é tocado. Dá para apagar esse profissional depois, pelo
Dashboard do Supabase, sem afetar o resto.

## Passo 3 — Me avisar

Assim que o Passo 1 estiver feito, me avise — eu publico o preview na
Vercel (projeto `organiza-plus`, sem mexer na branch principal nem no
alias de produção) e te mando o link.

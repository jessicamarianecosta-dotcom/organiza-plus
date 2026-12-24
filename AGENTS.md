<!-- BEGIN:nextjs-agent-rules -->
# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` before writing any code. Heed deprecation notices.
<!-- END:nextjs-agent-rules -->

# Acesso ao Supabase real do Organiza+ (LEIA ANTES DE DIZER QUE NÃO TEM ACESSO)

Esta conta tem **duas conexões Supabase MCP diferentes disponíveis ao mesmo
tempo**, cada uma com suas próprias ferramentas:

- `mcp__Supabase_893c449e__*` → só enxerga "Vertta Fidelidade" e
  "precy-assistente". **Não é o projeto do Organiza+.**
- `mcp__Supabase__*` (conector separado, chamado "costajessicamariane" na
  lista de Conectores) → enxerga **`fqxwmvcxxhtgbxsuqaty` (nome "organiza-plus")**,
  que É o projeto real de produção do Organiza+, além de "Precy+".

Antes de concluir "não tenho acesso ao Supabase do Organiza+", **sempre**
chame `mcp__Supabase__list_projects` (não só o `_893c449e`). O acesso já
existe e está liberado.

Se `execute_sql`/`apply_migration`/`list_tables` falharem com
`ECONNREFUSED` ou "Project is currently hibernated", é o compute do banco
dormindo por falta de uso (plano gratuito) — não é falta de permissão.
Tentar de novo depois de alguns segundos/minutos costuma resolver; se não
resolver, pedir para abrir o projeto uma vez no dashboard do Supabase
(supabase.com/dashboard) para acordar o compute.

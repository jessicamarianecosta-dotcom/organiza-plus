# Testes locais (Supabase via Docker)

`supabase/migrations/` contém **apenas** as migrações reais, destinadas ao
projeto Supabase de produção do Organiza+.

`supabase/local_test_baseline.sql` é uma reconstrução aproximada do schema
já existente em produção (profiles, appointments, availability, etc.),
feita para permitir rodar `supabase start` localmente neste ambiente, já
que esta sessão não tem acesso ao projeto Supabase real. **Nunca aplique
esse arquivo em produção.**

Para testar localmente:

```bash
cp supabase/local_test_baseline.sql supabase/migrations/20261224119000_local_only_baseline.sql
supabase start
node scripts/seed-local.mjs
# ao terminar, remova a cópia para não confundir com migrações reais:
rm supabase/migrations/20261224119000_local_only_baseline.sql
```

Login de teste criado pelo seed: `demo.nutri@organizaplus.test`, com a senha que você passar em `DEMO_PASSWORD`
(ex.: `DEMO_PASSWORD=uma-senha-sua node scripts/seed-local.mjs`). Os scripts `scripts/e2e*.mjs` usam a mesma variável.
Nunca escreva a senha no código: este repositório é público.

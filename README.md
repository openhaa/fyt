# fyt

Controle de saúde, dieta e exercícios: **https://fyt.ynfra.pro**

Aplicativo web instalável (iPhone, Android e computador). As telas ficam no GitHub Pages; login e dados ficam no Supabase. Não há servidor próprio.

## Onde fica cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `src/` | Telas, login e acesso aos dados (`src/lib/api.ts`) |
| `shared/` | Regras de treino, jejum, metas, saúde e importação, com testes |
| `supabase/migrations/` | Tabelas, regras de acesso e funções do banco |
| `supabase/tests/` | Testes das regras de acesso, em um Postgres temporário |
| `tools/` | Ferramenta para trazer o histórico do site antigo |

## Desenvolvimento

Requer Node 22 e pnpm (`corepack enable`).

```bash
pnpm install
pnpm dev        # abre em http://localhost:5173, usando o banco do .env
pnpm check && pnpm test && pnpm build
pnpm test:db    # requer PostgreSQL 15 ou mais novo instalado
```

## Segurança

- O arquivo `.env` só tem valores públicos. Senha do banco e chaves secretas nunca entram no repositório.
- Cada linha do banco pertence a um usuário, e as regras de acesso (RLS) impedem que outra pessoa a leia ou altere.
- Dados pessoais, exames e planos alimentares não entram no código: ficam na conta de cada pessoa.

## Configuração do Supabase

1. Aplicar os arquivos de `supabase/migrations/`, em ordem.
2. Em Authentication, desligar o cadastro aberto ("Allow new users to sign up") e definir o tamanho mínimo da senha em 8.
3. Em URL Configuration, usar `https://fyt.ynfra.pro` como Site URL e Redirect URL.
4. Os PDFs do histórico de saúde ficam no bucket privado `saude`, criado pela migração. O backup diário do banco não os inclui.
5. Convidar cada pessoa em Authentication > Users > Invite user.

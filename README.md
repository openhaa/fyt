# fyt

Controle de saúde, dieta e exercícios: **https://fyt.ynfra.pro**

Aplicativo web instalável (iPhone, Android e computador). As telas ficam no GitHub Pages; login e dados ficam no Supabase. Não há servidor próprio.

## Onde fica cada coisa

| Pasta | Conteúdo |
| --- | --- |
| `src/` | Telas, login e acesso aos dados (`src/lib/api.ts`) |
| `src/tutorial/` | Tutorial guiado: `engine.ts` cuida do balão e `guides.ts` guarda os textos. Tela ou função nova ganha seus passos em `guides.ts` na mesma entrega |
| `shared/` | Regras de treino, jejum, metas, saúde, tratamento e importação, com testes |
| `supabase/migrations/` | Tabelas, regras de acesso e funções do banco |
| `supabase/tests/` | Testes das regras de acesso, em um Postgres temporário |
| `supabase/functions/` | Função `lembretes`, que envia o aviso do dia da aplicação |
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
- Cada pessoa pode ligar a verificação em duas etapas em Ajustes. Com ela ligada, o banco só entrega dados à sessão que passou pelo código (`mfa_ok`). Toda tabela nova precisa dessa regra; `pnpm test:db` confere.
- Celular do autenticador perdido, e sem a chave guardada: em Authentication > Users, remover o fator da pessoa (`delete from auth.mfa_factors where user_id = '...'` faz o mesmo no SQL Editor).
- Dados pessoais, exames e planos alimentares não entram no código: ficam na conta de cada pessoa.

## Configuração do Supabase

1. Aplicar os arquivos de `supabase/migrations/`, em ordem.
2. Em Authentication, desligar o cadastro aberto ("Allow new users to sign up") e definir o tamanho mínimo da senha em 8.
3. Em URL Configuration, usar `https://fyt.ynfra.pro` como Site URL e Redirect URL.
4. Os PDFs do histórico de saúde ficam no bucket privado `saude`, criado pela migração. Cada arquivo é guardado com um código; o nome fica na tabela `health_files`. O backup diário do banco não os inclui.
5. Convidar cada pessoa em Authentication > Users > Invite user.

## Lembrete da aplicação

O aviso chega com o aplicativo fechado. No iPhone, só funciona com o fyt instalado na Tela de Início (iOS 16.4 ou mais novo).

1. Gerar um par de chaves com `npx web-push generate-vapid-keys` e um segredo com `openssl rand -hex 32`.
2. Guardar em Edge Functions > Secrets: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` e `LEMBRETES_SEGREDO`.
3. Publicar `supabase/functions/lembretes` sem verificação de JWT: a própria função confere o segredo.
4. Guardar no Vault `lembretes_url` (endereço da função) e `lembretes_segredo` (o mesmo valor do passo 1), e rodar `supabase/lembretes.sql`.

# Prime Tech — site + app PWA

Plataforma da **Prime Tech (Acessórios • Tecnologia — Cajazeiras X, Salvador)**: catálogo com vitrine 3D,
carrinho com finalização pelo WhatsApp, permutas, contas de cliente, painel administrativo e
notificações push programadas.

**Stack:** Next.js 15 (App Router) · Supabase (Postgres, Auth, Storage, RLS, pg_cron) · Brevo (e-mails)
· Web Push (VAPID) · three.js / React Three Fiber · Tailwind CSS 4.

---

## 1. Pré-requisitos

- Node.js 20+
- Um projeto no [Supabase](https://supabase.com) (plano gratuito serve)
- Conta no [Brevo](https://www.brevo.com) com um remetente verificado (para e-mails de cadastro/senha)
- Hospedagem Node para o Next.js (Vercel, Render, Railway, VPS…)

## 2. Configuração

```bash
npm install
cp .env.example .env.local      # preencha as variáveis
npm run vapid                   # gera NEXT_PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY e CRON_SECRET
```

> **Nunca** coloque `SUPABASE_SERVICE_ROLE_KEY`, `VAPID_PRIVATE_KEY`, `BREVO_API_KEY` ou `CRON_SECRET`
> com prefixo `NEXT_PUBLIC_`. Elas só existem no servidor. `npm run setup:check` avisa se isso acontecer.

### Banco de dados (Supabase → SQL Editor)

Execute, **nesta ordem**, os arquivos de `supabase/migrations/`:

1. `20261127000001_schema.sql` — tabelas, gatilhos de segurança, funções
2. `20261127000002_rls.sql` — políticas RLS
3. `20261127000003_storage.sql` — buckets de imagens e políticas
4. `20261127000004_scheduler.sql` — agendador (antes, crie os 2 segredos do Vault indicados no topo do arquivo)

(Ou, com a Supabase CLI: `supabase link` + `supabase db push`.)

### Administrador principal

```bash
npm run setup:admin     # pergunta nome, usuário, e-mail, telefone e senha (a senha não fica salva em lugar nenhum)
npm run setup:check     # confere variáveis, conexão e o admin principal
```

### Supabase Auth (painel do Supabase)

- **Authentication → URL Configuration:** Site URL = `NEXT_PUBLIC_SITE_URL`; adicione `https://SEU-SITE/auth/callback` e `https://SEU-SITE/auth/confirm` às Redirect URLs.
- **Authentication → Rate Limits:** como o login é feito pelo servidor, aumente o limite de “sign-ins” se a loja tiver muito movimento.
- Opcional: **Authentication → SMTP** com as credenciais SMTP do Brevo (usado apenas se `BREVO_API_KEY` não estiver definida).

## 3. Rodando

```bash
npm run dev        # desenvolvimento em http://localhost:3000
npm run build && npm start
```

## 4. Testes

```bash
npm test           # unitários: recorrência das notificações (fuso America/Bahia), mensagens do WhatsApp, validações
npm run test:db    # banco: sobe um PostgreSQL local descartável, aplica as migrações e verifica RLS e regras de segurança
npm run typecheck
```

`test:db` precisa do PostgreSQL instalado (padrão `C:/Program Files/PostgreSQL/17/bin`; ou defina `PG_BIN`).

## 5. Como funciona

| Área | Detalhes |
|---|---|
| **Vitrine 3D** | `components/showcase/` — prato giratório com celulares, fones, caixas de som, smartwatches, carregadores e power banks modelados em 3D (sem imagens estáticas), iluminação de estúdio, sombras de contato, transição com os produtos “caindo” no prato, arraste para girar. Pausa fora da tela, reduz qualidade em aparelhos modestos e respeita “reduzir movimento”. Cada cena leva à categoria no catálogo. |
| **Catálogo** | Filtros reais no banco (`search_products`, sem acentos): categoria, busca por nome/marca/categoria, marca, disponibilidade, ordenação por novidades/preço/nome, paginação. |
| **Carrinho** | Visitante: armazenado no navegador. Logado: salvo no banco (sincroniza entre dispositivos). Finalização abre o WhatsApp com nome, produtos, quantidades, valores, links e total. |
| **WhatsApp** | Número configurável em *Painel → Configurações*. Sem número, usa o link curto da loja e copia a mensagem para colar. |
| **Permutas** | Formulário → registro no banco (visível em *Painel → Permutas*) → WhatsApp com a proposta. Fotos (até 5) para clientes logados. |
| **Contas** | Cadastro (usuário, e-mail, telefone, senha) com confirmação por e-mail (Brevo); login por usuário **ou** e-mail; recuperação de senha que não revela se o e-mail existe. |
| **Administradores** | Só o **principal** adiciona/remove admins, sempre confirmando a própria senha. Remover admin = virar cliente (conta não é excluída). O banco impede remover o principal e o último admin. Registro de auditoria. |
| **Notificações** | *Painel → Notificações → Adicionar notificação*: título, descrição, imagem, link, uma vez / diária / dias da semana / a cada N dias, início, horário e encerramento. O **pg_cron** do Supabase verifica a cada minuto e chama `/api/cron/dispatch`, que envia Web Push com trava contra envio duplicado e calcula o próximo envio. Notificações únicas vão para o histórico após o envio. Pausar, retomar, cancelar, editar, excluir e “Enviar agora”. |
| **PWA** | Manifest, ícones (inclusive maskable), splash, service worker com cache offline, atualização controlada (“Nova versão — Atualizar”), instalação (Android e instruções no iPhone), notificações push com o app fechado, barra de navegação inferior estilo app, bloqueio de pinça apenas no modo app instalado. |

### Notificações no iPhone
O iOS só entrega Web Push para sites **instalados na Tela de Início** (iOS 16.4+). O app mostra essas instruções automaticamente.

### Agendador sem pg_cron
Qualquer serviço de cron pode chamar a cada minuto:
`POST https://SEU-SITE/api/cron/dispatch` com o cabeçalho `Authorization: Bearer <CRON_SECRET>`.

## 6. Estrutura

```
app/                 páginas (App Router), rotas de API e server actions
  actions/           ações do servidor (auth, produtos, notificações, admins, configurações, permutas)
  admin/             painel administrativo
components/          interface (vitrine 3D, catálogo, carrinho, formulários, painel)
lib/                 Supabase, agendamento, WhatsApp, Brevo, Web Push, validações
public/sw.js         service worker
supabase/migrations  esquema, RLS, storage, agendador
scripts/             ícones, VAPID, admin principal, testes de banco
tests/               testes unitários
```

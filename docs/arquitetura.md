# Arquitetura

Um processo Node serve tudo: API, webhooks, páginas estáticas geradas pelo Astro e as páginas da loja renderizadas
na hora. Os dados ficam em arquivos JSON no volume `DATA_DIR`. Uma réplica, um volume com backup.

```text
navegador ──► bin/server.mjs ──► config/routes.mjs ──► app/controllers ──► app/models ──► lib/store.mjs (DATA_DIR)
                    │                                       └──► app/services ──► lib/outbox.mjs ──► app/jobs ──► Listmonk, Twenty, gateway
                    └──► lib/http/pages.mjs ──► dist/client (estático) | dist/server (Astro SSR, recebe o catálogo)
```

## Pastas

Inspirada na convenção sobre configuração do Ruby on Rails, sem ser Rails: a pasta diz o papel e o nome do arquivo diz o
recurso.

```text
app/
  controllers/   um arquivo por recurso; admin/ para a administração
  models/        formato, validação e regras de cada entidade
  services/      casos de uso e sistemas externos (Asaas, Listmonk, Twenty, gateway)
  jobs/          efeitos externos executados pela outbox
  mailers/       envio e modelo HTML, lado a lado
  views/         site Astro: pages/ (URLs), layouts/, components/
  helpers/       funções usadas pelas páginas
  javascript/    código do navegador
  assets/stylesheets/
  content/       radar, registro e vídeos em Markdown
config/          application (montagem), environment (variáveis), routes (API), lancamento.json
lib/             infraestrutura sem regra de negócio: http/, store, outbox, autoload, cli/
lib/tasks/       comandos `pnpm labs`, um arquivo por grupo
bin/             executáveis: server, labs, release/
db/              seeds e consultas do Metabase
test/            integration/, helpers/, lib/ e system/ (build e navegador)
public/          arquivos servidos como estão
```

## Convenções

| Preciso de… | Faça | O que a convenção resolve |
| --- | --- | --- |
| Uma rota de API | Uma linha em `config/routes.mjs`: `['GET', '/api/x', 'recurso#ação', filtros]` | `admin/orders#index` chama `index()` de `app/controllers/admin/orders.mjs`. Nome errado impede o servidor de subir |
| Um recurso novo | `app/controllers/<recurso>.mjs` com `export default (contexto) => ({ index, show, create, update, destroy })` | Carregado sozinho por `lib/autoload.mjs` |
| Um efeito externo (e-mail, CRM, evento) | Função em `app/jobs/<sistema>.mjs` e `outbox.enqueue('<sistema>.<função>', id)` | O tópico é o nome do arquivo mais o da função. Nunca chame o sistema externo dentro da requisição |
| Um comando de operação | `lib/tasks/<grupo>.mjs` com `ajuda` e as ações | Aparece em `pnpm labs ajuda`. Fala com a API de admin, nunca com o disco do servidor |
| Regras e formato de um dado | `app/models/<entidade>.mjs` | Fonte única do formato |
| Falar com um sistema externo | `app/services/<sistema>.mjs`, criado em `config/application.mjs` | Recebe a configuração e `request` (fetch trocável nos testes). Modelos e serviços ficam explícitos ali por causa da ordem de dependência |
| Uma variável de ambiente | `config/environment.mjs` | Único lugar do servidor que lê as variáveis de configuração. Documente em `docs/operacao.md` |
| Um novo tipo de registro salvo | `KINDS` em `lib/store.mjs` | Nome do tipo e formato da chave |
| Permissão de admin | `PERMISSIONS` em `app/models/role.mjs` | Usada no filtro `can` da rota |
| Dado do lançamento | `config/lancamento.json` | Lido pelo servidor e pelas páginas. Sem segredos |
| Página | `app/views/pages/` | O caminho é a URL. A exceção é `/`, que tem duas versões (`home#show`, [operacao.md](operacao.md#página-inicial-em-duas-versões)). `export const prerender = false` quando ler produtos (`Astro.locals.catalogo`) |
| Texto editorial | `app/content/<coleção>/` | Schema em `app/views/content.config.ts` |
| Teste | `test/integration/<área>.test.mjs` | Ambiente da loja pronto em `test/support.mjs` |

Filtros de rota: `origin`, `json`, `limit`, `can`. `test/lib/conventions.test.mjs` garante que toda ação tem rota e que
todo grupo do CLI tem ajuda, para não sobrar código sem uso.

## Segurança

- **Administração:** chave de API (`Authorization: Bearer labs_…`, só o hash é guardado) ou sessão por link de e-mail para `ADMIN_EMAILS`. Cookie `labs_admin` HttpOnly, SameSite=Strict e escrita só com `Origin` do próprio site. Papéis `admin`, `editor`, `suporte`, `leitura`. Toda escrita vai para a auditoria.
- **Clientes:** sem senha. Link de uso único (30 min) abre sessão de 30 dias; logo após a compra, sessão restrita ao produto comprado. Links de cliente e de admin são de tipos diferentes e não se trocam.
- **Pagamento:** o site nunca vê dados de cartão (página do Asaas). Webhook autenticado por token e idempotente por evento. Estorno revoga o acesso dado por aquele pedido.
- **Conteúdo pago:** fica em `DATA_DIR/arquivos/<produto>/`, fora do repositório (que é público) e fora de `dist/`. Download só com acesso e só de arquivos listados no produto.
- **Formulários públicos:** origem, tipo de conteúdo, tamanho do corpo, limite por minuto e chave de idempotência.
- **Fila do lançamento:** sem duplicar por e-mail ou telefone E.164 (índices em `waitlistKeys`). A consulta da posição exige o segredo devolvido só no cadastro. Cada consentimento concedido ou retirado vira um registro em `consents/`.
- **Integrações:** homologação nunca usa o CRM de produção (`CRM_STAGE_*`) nem a lista de produção do Listmonk. Falha externa fica na outbox (`attempts`, `lastError`) e não afeta o cadastro.
- Cabeçalhos de segurança e CSP em `lib/http/respond.mjs`.

## Dados em `DATA_DIR`

`products/`, `orders/`, `grants/` (acessos por e-mail), `apiKeys/`, `audit/`, `links/` (links já usados), `asaasEvents/`,
`leads/`, `events/`, `newsletter/`, `arquivos/`, `waitlist/` (fila), `waitlistKeys/` (e-mail e telefone → inscrição),
`referralCodes/`, `counters/` (sequência da fila; escolha e visitas da página inicial), `consents/` e `outbox/`. Contatos e jobs concluídos expiram em 30 dias; eventos entregues em 90.

## Outbox

Todo efeito externo é um registro em `outbox/` com chave idempotente (`tópico:id`), `attempts`, `checks`, `lastError` e
`nextAt`. O processador roda a cada 30 s. Estados: `pendente`, `feito`, `ignorado` (integração não configurada no
ambiente), `falhou` (12 tentativas) e `expirado` (60 consultas sem confirmação). `pnpm labs outbox listar --estado falhou`
mostra o que parou; `pnpm labs outbox repetir <id>` recoloca na fila.

| Tópico | Faz |
| --- | --- |
| `listmonk.inscrever` | Inscreve na lista própria do ambiente e pede uma confirmação dupla |
| `listmonk.confirmacao` | Consulta se a pessoa confirmou; ao confirmar, credita a indicação e emite `doi_confirmed` |
| `crm.fila`, `crm.contato` | Entrega a inscrição ou o contato ao Twenty, com o mesmo id em toda tentativa |
| `gateway.evento` | Entrega o evento de funil ao gateway (sem dados pessoais) |

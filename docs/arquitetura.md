# Arquitetura

Um processo Node serve tudo: API, webhooks, páginas estáticas geradas pelo Astro e as páginas da loja renderizadas
na hora. Os dados ficam em arquivos JSON no volume `DATA_DIR`. Uma réplica, um volume com backup.

```text
navegador ──► server/app.mjs ──► routes.mjs ──► controllers/ ──► models/ ──► lib/store.mjs (DATA_DIR)
                    │                                  └──────► services/ (Asaas, Listmonk, CRM, gateway)
                    └──► http/pages.mjs ──► dist/client (estático) | dist/server (Astro SSR, recebe o catálogo)
```

## Convenções (onde cada coisa entra)

Como no Rails: o nome e a pasta dizem o papel. Para mudar algo, procure no lugar da convenção.

| Preciso de… | Onde | Regra |
| --- | --- | --- |
| Uma rota de API | `server/routes.mjs` | Uma linha `[método, caminho, ação, filtros]`. Filtros: `origin`, `json`, `limit`, `can` |
| A lógica da rota | `server/controllers/<recurso>.mjs` | Recebe `{ req, params, actor, json }`. Sem regra de negócio além de orquestrar |
| Regras e formato de um dado | `server/models/<entidade>.mjs` | Validação, estados e repositório. Fonte única do formato |
| Falar com um sistema externo | `server/services/<sistema>.mjs` | Recebe a configuração e `request` (fetch injetável nos testes) |
| Uma variável de ambiente | `server/config.mjs` | Único lugar que lê `process.env`. Documente em `docs/operacao.md` |
| Um novo tipo de registro salvo | `server/lib/store.mjs` (`KINDS`) | Nome do tipo e formato da chave |
| Permissão de admin | `server/models/role.mjs` | Permissão nova entra em `PERMISSIONS` e nos papéis |
| Tarefa periódica | `server/jobs/` | Iniciada em `app.mjs` |
| Página | `src/pages/` | Estática por padrão. `export const prerender = false` quando ler produtos (`Astro.locals.catalogo`) |
| Componente, layout, estilo | `src/components/`, `src/layouts/`, `src/styles/` | |
| JS do navegador | `src/scripts/` | Importado pela página com `<script>` |
| Texto editorial | `src/content/<coleção>/` | Schema em `src/content.config.ts` |
| Comando de operação | `bin/labs.mjs` | Fala com a API de admin, nunca com o disco do servidor |
| Teste | `test/<área>.test.mjs` | Ambiente da loja pronto em `test/support.mjs` |

## Segurança

- **Administração:** chave de API (`Authorization: Bearer labs_…`, só o hash é guardado) ou sessão por link de e-mail para `ADMIN_EMAILS`. Cookie `labs_admin` HttpOnly, SameSite=Strict e escrita só com `Origin` do próprio site. Papéis `admin`, `editor`, `suporte`, `leitura`. Toda escrita vai para a auditoria.
- **Clientes:** sem senha. Link de uso único (30 min) abre sessão de 30 dias; logo após a compra, sessão restrita ao produto comprado. Links de cliente e de admin são de tipos diferentes e não se trocam.
- **Pagamento:** o site nunca vê dados de cartão (página do Asaas). Webhook autenticado por token e idempotente por evento. Estorno revoga o acesso dado por aquele pedido.
- **Conteúdo pago:** fica em `DATA_DIR/arquivos/<produto>/`, fora do repositório (que é público) e fora de `dist/`. Download só com acesso e só de arquivos listados no produto.
- **Formulários públicos:** origem, tipo de conteúdo, tamanho do corpo, limite por minuto e chave de idempotência.
- Cabeçalhos de segurança e CSP em `server/http/respond.mjs`.

## Dados em `DATA_DIR`

`products/`, `orders/`, `grants/` (acessos por e-mail), `apiKeys/`, `audit/`, `links/` (links já usados), `asaasEvents/`,
`leads/`, `events/`, `newsletter/` e `arquivos/`. Contatos e eventos entregues expiram (30 e 90 dias).

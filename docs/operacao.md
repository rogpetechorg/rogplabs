# Operação

Configuração, integrações e publicação. Todas as variáveis são lidas em `config/environment.mjs` e ficam só no servidor
(ambiente do app no Dokploy). `GET /healthz` mostra o que está ligado: `recursos: { pagamento, sandbox, acesso, email, admin }`.

## Colocar a loja no ar (passo a passo)

Rode do seu computador ou de um agente, com `DOKPLOY_TOKEN` no ambiente. Comece por `--app homologacao`.

1. **Segredos e administradores.** Gera `ACCESS_SECRET` e `ADMIN_TOKEN` se faltarem e define quem entra em `/admin/`:
   `pnpm labs app configurar --app homologacao --admins "voce@exemplo.com:admin"`
2. **E-mail do link de acesso.** Instala `app/mailers/access-mailer.html` como modelo transacional no Listmonk e grava o id:
   `LISTMONK_URL=… LISTMONK_CREDENTIALS=usuario:token pnpm labs email instalar --app homologacao`
   Grave também `ACCESS_MAIL_CREDENTIALS`: conta de API só do rogpLabs, com `tx:send`, `subscribers:get` e `subscribers:manage`.
   Ela não precisa de `templates`; a instalação do modelo usa outra credencial, uma vez. Em homologação a conta é
   `rogplabs-stage-acesso` e o e-mail vai para o Mailpit, não para a caixa da pessoa.
3. **Asaas.** Com a chave no ambiente (nunca na linha de comando): valida a chave, cria ou atualiza o webhook
   `<origem>/webhooks/asaas` com token novo e grava `ASAAS_API_KEY`, `ASAAS_BASE_URL`, `ASAAS_WEBHOOK_TOKEN`:
   `ASAAS_API_KEY=… ASAAS_WEBHOOK_EMAIL=… pnpm labs asaas conectar --app homologacao --origem https://<homologacao> --deploy`
   A chave diz o ambiente (`_hmlg_` sandbox, `_prod_` produção); o comando recusa chave de produção em homologação e vice-versa.
4. **Produtos.** `pnpm labs produtos importar db/seeds/produtos.json`, conteúdo, arquivos e publicar ([produtos.md](produtos.md)).
5. **Teste com dinheiro real** em homologação (ver checklist abaixo) e repita 1–4 com `--app producao`.

## Variáveis

| Variável | Uso |
| --- | --- |
| `PUBLIC_ORIGIN` | Origem pública. Padrão `https://rogplabs.rogpe.tech` (produção) |
| `DATA_DIR` | Volume persistente (`/app/data` no container). Precisa de backup |
| `TRUST_PROXY` | `true` só atrás do proxy confiável (IP real para limites por minuto) |
| `ADMIN_TOKEN` | Chave raiz da API de admin (32+ caracteres). Use para criar chaves menores |
| `ADMIN_EMAILS` | `email:papel,email:papel` com acesso a `/admin/` por link. O papel é relido a cada requisição |
| `ACCESS_SECRET` | 32+ caracteres; assina links e sessões. Trocar desconecta todos |
| `ACCESS_MAIL_BASE_URL`, `ACCESS_MAIL_CREDENTIALS`, `ACCESS_MAIL_TEMPLATE_ID` | Listmonk transacional (link de acesso) |
| `ASAAS_API_KEY`, `ASAAS_BASE_URL`, `ASAAS_WEBHOOK_TOKEN` | Pagamentos. Gravadas por `pnpm labs asaas conectar` |
| `RECURSOS_RASCUNHOS` | `true` mostra e vende rascunhos (homologação). Fora da produção com Asaas sandbox já é o padrão |
| `CRM_BASE_URL`, `CRM_API_KEY` | Twenty CRM de produção (contatos e fila). Ignoradas fora da produção |
| `CRM_STAGE_BASE_URL`, `CRM_STAGE_API_KEY` | Twenty de homologação. Fora da produção, só estas valem; vazias, o CRM fica desligado |
| `WHATSAPP_NUMERO` | Número que recebe "Confirmar fila <código>", só dígitos com DDI (ex.: `5521999990000`). Vazio esconde o botão. Hoje é a caixa `rogpe.tech \| WhatsApp` do Chatwoot |
| `CHATWOOT_WEBHOOK_SECRET`, `CHATWOOT_INBOX_ID` | Mensagens do WhatsApp para a fila. Gravadas por `pnpm labs chatwoot conectar` |
| `FILA_BONUS_INDICACAO` | Posições que cada indicação confirmada adianta. Padrão em `config/lancamento.json` |
| `EVENT_GATEWAY_URL`, `EVENT_GATEWAY_SOURCE`, `EVENT_GATEWAY_KEY` | Gateway de eventos (medição) |
| `NEWSLETTER_*`, `LISTMONK_LABS_*` | Newsletter, ver abaixo |

## Lançamento

Data de abertura, interesses da lista e textos de consentimento ficam em `config/lancamento.json`. Os cursos da
pré-venda são produtos com `prevenda.inicio` (`db/seeds/produtos.json`); só são publicados com a data de início.
As três primeiras turmas começam em 11/01/2027, data oficial confirmada por Rodolfo em 23/12/2026 (evento e1097).

- **Fila:** `POST /api/fila` grava a inscrição, os consentimentos e os jobs da outbox antes de qualquer chamada externa.
  Repetir o e-mail ou o telefone devolve a posição atual. A indicação (`?ref=<código>`) só adianta quem indicou depois
  da confirmação dupla da pessoa indicada (e-mail no Listmonk ou "Confirmar fila <código>" no WhatsApp).
- **WhatsApp:** não há envio ativo. O Chatwoot avisa `/webhooks/chatwoot` (assinado) a cada mensagem recebida na caixa
  configurada: SAIR ou PARAR retira o consentimento; "Confirmar fila <código>" confirma a inscrição. Outras mensagens não
  são gravadas. Para ligar: `CHATWOOT_URL=… CHATWOOT_TOKEN=… pnpm labs chatwoot conectar <caixa> --app homologacao --deploy`.
  Reserva manual: `pnpm labs fila whatsapp <telefone> "<mensagem>"`.
- **WhatsApp comercial:** os botões de conversa (projetos, contato e página do recurso) abrem o +55 11 99461-1588 com
  mensagem genérica e o assunto. Número e mensagem ficam em `app/helpers/content.ts`. É outro número: não use em
  `WHATSAPP_NUMERO`, porque a confirmação da fila depende da caixa ligada ao Chatwoot.
- **Acompanhar:** `pnpm labs fila listar`, `pnpm labs outbox listar --estado falhou`.
- **Eventos do funil:** `landing_view`, `cta_click`, `form_start`, `form_submit_success`, `doi_confirmed`,
  `queue_link_copied`, `checkout_started`, `payment_confirmed`. Os três de sucesso, confirmação e pagamento saem só do
  servidor. UTM e `ref` da primeira visita ficam no navegador por 90 dias e seguem com a inscrição e com o pedido.

## Antes de vender em produção

- [ ] Lista e preços finais decididos; produtos com conteúdo e arquivos, publicados.
- [ ] `pnpm labs asaas conectar --app producao`; no painel do Asaas, conferir o webhook ativo e sem fila interrompida.
- [ ] Modelo de e-mail instalado e um link de acesso recebido de verdade.
- [ ] Compra de R$ 5 por Pix e por cartão em homologação, liberação, link por e-mail, estorno revogando o acesso.
- [ ] Revisão jurídica de `/termos/#compras` e `/privacidade/#compras`.
- [ ] Backup do volume `DATA_DIR` configurado no Dokploy.

## Publicação

```bash
pnpm labs app publicar --app homologacao   # constrói develop em https://labs.stage.rogpe.tech; rode depois de cada merge
pnpm run deploy:production                 # constrói a branch main; só depois da aprovação do Rodolfo
```

A imagem roda `node bin/server.mjs` na porta 80, usuário não-root, health check em `/healthz`. No host de implantação,
a promoção de uma imagem testada por revisão usa `sh bin/release/promote.sh <revisão>` (sistema de arquivos somente
leitura, limites e rollback). Detalhes de rollback e evidências da publicação de medição em [medicao.md](medicao.md).
Uma réplica com volume persistente; escalar exige trocar o armazenamento local por um banco ou fila compartilhada.

### Publicação de 24/12/2026

- **Versão:** direção Bancada, PR #14, `main` em `627df16`. Rodolfo confirmou no item 41 da Central (evento e1407).
- **Estado:** três cursos publicados a R$ 99,90, com início em 11/01/2027. Sem Asaas em produção, a página do curso leva à
  fila e não pede dados de compra.
- **Ambiente:** `ACCESS_SECRET` e `ADMIN_TOKEN` criados no Dokploy. `ADMIN_EMAILS`, `WHATSAPP_NUMERO`, Chatwoot e Asaas
  continuam sem valor.
- **Volta:** reverter o merge do PR #14 em `main` e rodar `pnpm run deploy:production`. O código anterior é `65d1e32`. A
  versão nova só acrescenta pastas em `/app/data`; não apague o volume. Segundo a Central, os dados entraram no
  backup central cifrado às 10h53, antes da publicação (rogpe-operations, PR 24). A restauração não foi testada aqui.

## Newsletter

O formulário exige autorização para o briefing. O candidato de produção usa a lista pública de duplo opt-in **rogpLabs — Caderno de protótipos** (ID 6, UUID `347d53d1-7a7e-4f46-9f11-ae8db196a5d2`). `NEWSLETTER_PRODUCTION_LIST_UUID`, se configurado, precisa corresponder a essa lista para o envio isolado. Um `PUBLIC_ORIGIN` de homologação exige `NEWSLETTER_LIST_UUID` próprio e recusa os UUIDs de produção conhecido, configurado e histórico.

Para o fluxo de produção, injete `LISTMONK_LABS_OPTIN_CREDENTIALS` pelo cofre no formato usuário:token. A conta de API deve ter leitura e gestão de assinantes exclusivamente na lista 6. No Swarm, se o domínio público estiver inacessível pela rede interna, use o mesmo endereço HTTP DNS de serviço Listmonk em `NEWSLETTER_BASE_URL` e `LISTMONK_LABS_OPTIN_INTERNAL_ORIGIN`. A segunda variável autoriza explicitamente a credencial nesse endereço da rede privada `dokploy-network`. Antes de registrar, o backend compara o catálogo público e as listas que a conta enxerga, incluindo identidade, visibilidade e duplo opt-in. Mantenha desligado o envio automático global no Listmonk compartilhado. O backend usa o endpoint de confirmação do provedor uma única vez após obter o recibo de criação de um assinante pendente na lista 6. Um endereço já conhecido pelo provedor fica para reconciliação, sem reenvio automático.

O recibo local `LABS-N-…` registra o resultado da solicitação. Uma resposta incerta mantém o recibo para conferência antes de outro envio. Recibos locais sem e-mail expiram após 30 dias. Para comprovar o mesmo adaptador em homologação com Mailpit, configure `LISTMONK_LABS_STAGE_OPTIN_CREDENTIALS` com uma conta exclusiva da lista 4 e `NEWSLETTER_BASE_URL=https://stage.listmonk.rogpe.tech`. Use o UUID de homologação `cad0f6ec-12eb-42d8-af6e-03eb96270a27`. Se o teste exigir DNS interno, autorize esse endereço em `LISTMONK_LABS_STAGE_OPTIN_INTERNAL_ORIGIN`, junto da mesma URL em `NEWSLETTER_BASE_URL`. O fluxo público continua disponível em homologação sem a credencial de stage e cobre apenas a associação quando o envio global está desligado. [API oficial do Listmonk](https://listmonk.app/docs/apis/subscribers/)

## CRM e mensuração

`PUBLIC_ORIGIN`, `CRM_BASE_URL`, `CRM_API_KEY`, `EVENT_GATEWAY_URL`, `EVENT_GATEWAY_SOURCE`, `EVENT_GATEWAY_KEY` e `NEWSLETTER_BASE_URL` são configurações exclusivas do servidor. Não entram no build nem no navegador. Em produção, `TRUST_PROXY=true` só é válido atrás do proxy confiável. Use uma única réplica com volume persistente; expansão exige substituir o armazenamento local por uma fila compartilhada.

Tenant `rogpe`, marca `rogpLabs`, sistema `rogplabs.rogpe.tech` e pipeline `sales` são fixados pelo servidor. Contatos usam UUID idempotente no Twenty. Navegação só é coletada após opt-in; valores digitados, consulta da URL, IP e texto dos elementos não entram nos eventos. Contadores de recebimento e entrega ao CRM são operacionais, sem dados pessoais.

[Dashboard privado](https://data.rogpe.tech/dashboard/9-rogplabs-jornada-e-operacao). SQL versionado em `db/metabase/`. A origem de produção é `urn:rogpe:rogplabs:production`; os testes usam `urn:rogpe:rogplabs:stage`. O mapa de alvos e seções é gerado por `test/system/journey.mjs` (`click-map.json` nos artefatos).

As amostras de performance são observações consentidas, não uma certificação de Core Web Vitals. Saída e abandono são inferidos; inscrição recebida não prova confirmação e lead entregue não prova venda. Consentimento e bloqueadores limitam a cobertura.

A retenção local elimina apenas cópias já entregues: contatos e jobs da outbox concluídos após 30 dias e eventos após 90 dias. Registros ainda na fila permanecem para recuperação. A retenção central do CRM/gateway segue sua própria administração. Consulte [medicao.md](medicao.md) para evidências e limites da publicação.

No Swarm de produção, os backends usam os nomes internos dos serviços na rede `dokploy-network`. O teste de staging deve usar essa mesma rede: o retorno pelo IP público do host não responde a partir desse contêiner. Não substitua por IPs de contêiner nem reutilize aliases genéricos de staging.

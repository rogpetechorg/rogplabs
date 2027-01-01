# Operação

Configuração, integrações e publicação. Todas as variáveis são lidas em `config/environment.mjs` e ficam só no servidor
(ambiente do app no Dokploy). `GET /healthz` mostra o que está ligado: `recursos: { pagamento, sandbox, acesso, email, admin }`.

## Colocar a loja no ar (passo a passo)

Rode do seu computador ou de um agente, com `DOKPLOY_TOKEN` no ambiente. Comece por `--app homologacao`.

1. **Segredos e administradores.** Gera `ACCESS_SECRET` e `ADMIN_TOKEN` se faltarem e define quem entra em `/admin/`:
   `pnpm labs app configurar --app homologacao --admins "voce@exemplo.com:admin"`
2. **E-mail do link de acesso.** Instala `app/mailers/access-mailer.txt`, o aviso de reembolso e o aviso de devolução para a equipe como modelos transacionais no Listmonk e grava os ids:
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

## E-mail que dá acesso

Entrada, senha, convite e confirmação saem só em texto simples, sem parte HTML nem botão. A Brevo troca os links do HTML pelo contador de
cliques dela e não deixa desligar isso por mensagem. O link de entrada é de uso único e abre a conta, então não pode passar por ali. Vale
para todas as marcas. O aviso de reembolso continua em HTML porque não leva link de acesso. `test/integration/checkout.test.mjs` recusa a volta do HTML.

**Ao publicar esta mudança, instale o modelo antes, em cada ambiente:** anote o `ACCESS_MAIL_TEMPLATE_ID` atual, rode
`pnpm labs email instalar --app <app>` e só depois publique. O modelo novo se chama "rogpLabs · link de acesso em texto". O antigo fica no
Listmonk e atende a versão no ar até a troca. Sem esse passo, o cliente recebe o código HTML do modelo antigo como texto. Para voltar à
versão anterior do código, restaure também o id anotado.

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
| `ACCESS_MAIL_FROM` | Remetente dos três e-mails da loja (link de acesso, entrada no `/admin/` e reembolso): `rogpLabs <noreply@notify.rogpe.tech>`, autorizado na Brevo. **Obrigatória:** vazia, a loja não envia e o `/healthz` mostra `email: false`. Grave antes de publicar |
| `ACCESS_MAIL_REPLY_TO` | Endereço que recebe as respostas a esses e-mails: `contato@rogpe.tech` |
| `ACCESS_MAIL_REFUND_TEMPLATE_ID` | Modelo do aviso de reembolso total. Vazio, o reembolso encerra o acesso sem avisar o comprador. Instale com `pnpm labs email instalar` e confira `emailReembolso` em `/healthz` |
| `ACCESS_MAIL_ALERT_TEMPLATE_ID` | Modelo do aviso de pedido de devolução para a equipe. Vazio, o pedido fica gravado e o aviso espera na outbox até o modelo existir. Instale com `pnpm labs email instalar` e confira `emailEquipe` em `/healthz` |
| `ASAAS_API_KEY`, `ASAAS_BASE_URL`, `ASAAS_WEBHOOK_TOKEN` | Pagamentos. Gravadas por `pnpm labs asaas conectar` |
| `PAYMENTS_ENABLED` | Use `true` para encaminhar novos pedidos pagos ao rogp-payments. O padrão é desligado. |
| `PAYMENTS_METHODS` | Formas que a loja vende pelo Pay: `pix`, `cartao` ou as duas, separadas por vírgula. Sem a variável, produção vende só por Pix e homologação aceita as duas. O cartão só entra em produção com autorização do Rodolfo. |
| `VENDA_PARA` | Quem pode comprar: `equipe` (só quem entrou em `/admin/` com papel `admin`) ou `publico`. Sem a variável, ou com outro valor, produção fica em `equipe`; homologação fica em `publico`. Grave com `pnpm labs pay venda` |
| `PAYMENTS_BASE_URL`, `PAYMENTS_TOKEN`, `PAYMENTS_WEBHOOK_SECRET` | Origem do Payments, credencial de produto com `customers:write`, `charges:create` e `charges:read`, e segredo exclusivo do webhook da marca e ambiente. Use HTTPS fora do loopback. |
| `PAYMENTS_EXPECTED_PRODUCT_REF`, `PAYMENTS_EXPECTED_ENVIRONMENT`, `PAYMENTS_EXPECTED_ACCOUNT_REF` | Produto, ambiente e conta recebedora autorizados no Payments para a nova coorte. Defina no servidor depois do aceite da conta. |
| `RECURSOS_RASCUNHOS` | `true` mostra e vende rascunhos (homologação). Fora da produção com Asaas sandbox já é o padrão |
| `CRM_BASE_URL`, `CRM_API_KEY` | Twenty CRM de produção (contatos e fila). Ignoradas fora da produção |
| `CRM_STAGE_BASE_URL`, `CRM_STAGE_API_KEY` | Twenty de homologação. Fora da produção, só estas valem; vazias, o CRM fica desligado |
| `WHATSAPP_NUMERO` | Número que recebe "Confirmar fila <código>", só dígitos com DDI (ex.: `5521999990000`). Vazio esconde o botão. Hoje é a caixa `rogpe.tech \| WhatsApp` do Chatwoot |
| `CHATWOOT_WEBHOOK_SECRET`, `CHATWOOT_INBOX_ID` | Mensagens do WhatsApp para a fila. Gravadas por `pnpm labs chatwoot conectar` |
| `FILA_BONUS_INDICACAO` | Posições que cada indicação confirmada adianta. Padrão em `config/lancamento.json` |
| `EVENT_GATEWAY_URL`, `EVENT_GATEWAY_SOURCE`, `EVENT_GATEWAY_KEY` | Gateway de eventos (medição) |
| `NEWSLETTER_*`, `LISTMONK_LABS_*` | Newsletter, ver abaixo |

## Piloto do Payments

Mantenha `PAYMENTS_ENABLED=false` durante a preparação. Atualize primeiro
o Pay para `b1509e5` ou revisão compatível que confira
`expected_account_ref` no PUT de cliente e no POST de cobrança e retorne
`account_ref` nas respostas de vínculo. Com duas contas do simulador,
confirme o 409 no PUT após trocar a conta entre consulta e gravação.
Só então atualize o Labs com a integração desligada. Registre a conta
recebedora aprovada no Payments e confira `product_ref`, `environment`,
`account_ref`, `available` e os escopos via `GET /v1/account`. Configure
os três valores esperados na tabela acima e entregue token e segredo por
referência. Ative apenas a coorte aprovada depois da prova de compra,
conciliação e retorno.

O rogpLabs grava emissor, origem, produto, ambiente, conta esperada,
referência de cliente, chave e corpo do POST antes da primeira escrita
no Pay. Consulta a conta e envia `expected_account_ref` no PUT de cliente
e no POST de cobrança avulsa. O checkout do piloto usa cobranças avulsas.
Antes do POST, o PUT deve confirmar vínculo com a referência de cliente
e a conta gravadas. Um vínculo legado sem conta comprovada fica em
revisão se a cobrança ainda não foi enviada. Um 202 concordante mantém
apenas a repetição do PUT
com posse e a mesma conta. Um 409, resposta divergente ou sem prova
de vínculo mantém o pedido em revisão e bloqueia nova escrita. O
documento segue exclusivamente no PUT e fica fora dos registros do Labs.

Para ligar, carregue o arquivo protegido da credencial no ambiente e rode o comando. Ele confere produto,
ambiente, conta e permissões antes de gravar, e não mostra valores:

```sh
set -a; . /caminho/rogp-pay-stage.env; set +a
pnpm labs pay conferir --app homologacao
pnpm labs pay conectar --app homologacao --deploy
```

A cobrança vence no dia seguinte ao pedido, e a tela do Pix mostra essa data. O QR Code do Asaas pode valer até um
ano, mas a loja não mostra essa validade. Um Pix pago depois do vencimento libera o acesso normalmente.

**Pix sem QR Code.** Em casos raros o Pay devolve a cobrança pendente sem o bloco `pix` e o entrega até 20 segundos depois. A página mostra
"Estamos gerando o seu Pix", consulta o mesmo pedido a cada 5 segundos e troca sozinha para o QR Code. Depois de 60 segundos avisa da
demora e oferece o WhatsApp. Ela nunca cria outro pedido por isso. A página de cobrança do Asaas só é oferecida no cartão.

A loja consulta `GET /v1/account` a cada minuto. A compra só abre com a conta esperada disponível, e a página
mostra apenas os métodos de `allowed_methods` que a loja conhece (Pix e cartão). Conta divergente ou fechada
esconde o formulário e leva à fila. Uma queda do Pay mantém a última resposta boa por cinco minutos.
`GET /healthz` mostra `recursos.emissor` e `recursos.metodos`.

### Limites do Pay

O Pay aceita 600 chamadas por minuto da loja, com no máximo 10 compras em emissão ao mesmo tempo.

- **Vagas de emissão.** Uma vaga cobre do cadastro do cliente até a resposta da cobrança. As vagas ficam em
  `DATA_DIR/emissoes.sqlite` e somam todos os processos que usam o mesmo volume, inclusive os dois que coexistem numa
  publicação. Cada vaga dura 45 s e é renovada antes de cada chamada. Se o processo cair ou o Pay não responder, ela se
  libera no fim do prazo. Com a loja em mais de um servidor, este controle precisa mudar antes.
- **Sem vaga.** O pedido fica gravado e a página avisa que nada foi cobrado. O servidor espera até 20 s por uma vaga, e
  o navegador reenvia sozinho o mesmo pedido por até dez minutos, com atraso sorteado.
- **429 com o código `rate_limited`.** Nada foi gravado. A loja para de chamar o Pay até o fim do `Retry-After`, mantém
  o pedido e o QR Code e repete depois a mesma chave e o mesmo corpo. Um evento conferido nesse intervalo recebe 503 e
  o Pay entrega de novo.
- **Sem resposta conclusiva na emissão** (35 s esgotados, 5xx ou 429 sem esse código). A loja consulta `/verify`. Com
  200, lê a cobrança em `GET /v1/charges/{order_id}`. Só com 404 `not_found` ela repete o envio. Qualquer outra resposta
  leva a uma nova consulta.
- **Prazo.** Se o vencimento passar antes de existir cobrança, o pedido termina como `vencido` com
  `paymentIssue: prazo_sem_cobranca`, e o próximo envio cria outro.
- **CPF ou CNPJ recusado** (422 `invalid_request` ou `provider_rejected` no cadastro do comprador). O pedido termina como `falhou`, com
  `paymentIssue: documento_recusado`, sem cobrança. A pessoa vê o erro ao lado do campo, e a nova tentativa cria outro pedido.

Cadastre `/webhooks/payments` como destino autorizado do produto no Payments.
Se `ASAAS_API_KEY` estiver preenchida, `pay desligar` não fecha a compra: a loja passa a vender direto pelo Asaas. É o caso
de homologação hoje. Para pausar a compra, grave em `PAYMENTS_EXPECTED_ACCOUNT_REF` uma conta diferente da que o Pay
responde, publique e confira `recursos.metodos` vazio em `/healthz`. Pedidos já feitos continuam conciliados.

Para reverter a coorte, rode `pnpm labs pay desligar --app <app> --deploy` (grava `PAYMENTS_ENABLED=false`).
Mantenha os dois emissores configurados enquanto houver pedidos de ambos.
Cada pedido mantém emissor, origem e conta para consultas, confirmações
e estornos, mesmo após troca de configuração ou credencial. Registros
Payments anteriores sem essa identidade exigem revisão manual com a prova
da operação original. Suspensão e estorno assinados de cobrança já
identificada continuam aplicáveis. Pedidos históricos sem emissor
seguem pelo Asaas. Gratuitos seguem direto para o acesso.

Depois do marcador de envio, repetir o pedido começa pela conferência. Consulte
`/v1/account` com a credencial atual para validar produto e ambiente
do pedido. A conta autorizada para novas compras pode ter mudado. Use
a conta gravada no pedido para conferir as respostas da cobrança.
Sem ID comprovado, a consulta começa por
`POST /v1/charges/{order_id}/verify` com a chave idempotente e o corpo
originais. O GET deve concordar com a conta e o ID da prova ou do vínculo
local, além da identidade e do valor do pedido. Resposta ausente,
divergente ou não conclusiva mantém o pedido em revisão. Notificações
assinadas que concedem ou restauram acesso exigem GET conciliado.

O webhook e a consulta usam a sequência da cobrança para aplicar a mesma
transição. A confirmação inicial cria uma concessão, uma intenção de e-mail e
uma conversão. Para um recurso único, o parcial ajusta o valor e conserva a
concessão ativa. O Payments soma somente estornos efetivados distintos. O
integral acumulado revoga a concessão do pedido em definitivo. Quando a
primeira observação já é parcial, o caso fica em revisão antes de qualquer
concessão.

Contestação pedida, em disputa ou aguardando reversão suspende a concessão do
pedido, inclusive em sessões já abertas. Outras compras e benefícios seguem
válidos. A reativação exige consulta atual ao Payments com confirmação ou
recebimento reconciliado, sequência maior e vitória comprovada pelo provedor.
O callback de resolução dispara essa consulta. Respostas ambíguas ficam em
revisão e a reativação da mesma concessão conserva a conversão e a intenção
de e-mail originais. [Eventos de cobrança do Asaas](https://docs.asaas.com/docs/payment-events)

Em caso de falha no callback, consulte a cobrança no Payments e use o reenvio
administrativo com motivo. A consulta autenticada do comprador também recupera
o estado. No rogpLabs, a outbox `payments.entrega` registra o envio. Se a resposta
do Listmonk for inconclusiva, verifique a entrega antes de qualquer novo envio.
O piloto conserva a tentativa para revisão, pois o endpoint transacional usado
pela loja não oferece confirmação idempotente.

Para executar LAB-01 a LAB-10, LAB-CONTA e LAB-CONTA-PUT, indique o
checkout do Pay e os diretórios dos executáveis PostgreSQL e Ruby com
as gems do Pay instaladas. O teste extrai a revisão via Git, inicia
PostgreSQL e Rails em portas dinâmicas, usa contas fictícias e registra
as entregas em memória. Execute dentro do namespace de loopback da VPS.

```sh
LAB_PAYMENTS_SOURCE=/caminho/rogp-payments \
LAB_PAYMENTS_REVISION=b1509e5 \
LAB_POSTGRES_BIN=/caminho/postgresql/bin \
LAB_RUBY_BIN=/caminho/ruby/bin \
bwrap --unshare-all --die-with-parent --bind / / --proc /proc --dev /dev \
  --cap-drop ALL --chdir "$PWD" node test/system/payments-pilot.mjs
```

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
- **Acompanhar:** `pnpm labs fila listar`, `pnpm labs outbox listar --estado falhou`. Link de acesso que não saiu aparece na auditoria como
  `acesso.link_falhou`, com o id da ficha de acesso e sem o e-mail.
- **Eventos do funil:** `landing_view`, `cta_click`, `form_start`, `form_submit_success`, `doi_confirmed`,
  `queue_link_copied`, `checkout_started`, `payment_confirmed`. Os três de sucesso, confirmação e pagamento saem só do
  servidor. UTM e `ref` da primeira visita ficam no navegador por 90 dias e seguem com a inscrição e com o pedido.

## Página inicial em duas versões

Em `/admin/`, a aba **Página inicial** mostra visitas, inscrições, taxa, confirmadas e vendas de cada versão, diz qual vai melhor ou quanto
falta para saber, e tem os botões **Dividir o público**, **Usar só a versão 1** e **Usar só a versão 2**. A escolha vale na próxima página
aberta, sem deploy, e fica na auditoria (`versoes.usar`). Ver exige `versoes:ler` (todos os papéis); escolher exige
`versoes:escrever` (`admin` e `editor`).

```bash
pnpm labs versoes                  # o mesmo quadro
pnpm labs versoes usar 1|2|ambas   # escolhe a versão no ar
```

Pela API, com chave: `GET /api/admin/versoes` e `PUT /api/admin/versoes` com `{ "usar": "1" }`, `"2"` ou `"ambas"`.

- **Arquivos:** a versão 1 é `/index.html` e a 2 é `/inicio/2/index.html` no build, cada uma com `<html data-v="1|2">` e canônico em `/`.
  Sem a versão 2 no build, todos veem a 1. `/inicio/2/` aberto direto volta para `/`.
- **Conferir sem contar:** `/?versao=1` e `/?versao=2`. A aba fica em conferência até ser fechada.
- **Busca:** as duas versões podem ser indexadas, com canônico em `/`. O robô entra no mesmo sorteio das pessoas, sem cookie e fora da
  conta. Com uma versão só no ar, ele recebe essa versão. É o que o Google pede em
  [testes de página](https://developers.google.com/search/docs/crawling-indexing/website-testing): canônico em vez de `noindex` e a
  mesma página para robôs e pessoas.
- Contagem e regra da vencedora: [medicao.md](medicao.md#página-inicial-em-duas-versões).

## Prazo de desistência

`config/desistencia.json` guarda a regra. `dias` é o prazo geral, contado do pagamento. `turma.dias` vale para recurso com data de início:

| Pagamento | Último dia para desistir |
|---|---|
| antes do início da turma | 30 dias depois do início |
| no dia do início ou depois | 30 dias depois do pagamento |

Nos dois casos a devolução é do valor inteiro. Rodolfo decidiu a primeira linha em 28/12/2026 e a segunda em 01/01/2027. Vale o dia do pagamento em
Brasília, não o dia em que o pedido foi criado. A frase da regra é uma só, `withdrawalText` em `app/models/withdrawal.mjs`, usada na página
do curso, na compra, na área do cliente, nos termos, no e-mail da compra e no aviso à equipe. Não apague a data de início depois que a turma
começar: sem ela, a compra nova cai no prazo geral.

**Turma adiada.** O pedido guarda a data de início do dia da compra. O prazo usa a mais tarde entre ela e a data atual do produto: adiar a
turma aumenta o prazo de quem já comprou, antecipar ou apagar a data não diminui. O pedido não é regravado. Se a turma for adiada e depois
antecipada ou ficar sem data, o prazo maior que apareceu nesse meio-tempo também recua, nunca abaixo do que valia na compra.

**Segunda turma é produto novo.** Trocar a data do mesmo produto para abrir outra turma daria a quem já fez a primeira mais 30 dias para pedir
o dinheiro de volta. Por isso, quando a turma já começou (o dia do início conta) e há compra paga não estornada, o servidor recusa levar
`prevenda.inicio` para uma data mais tarde e também recolocar uma data apagada, mesmo que seja a mesma. Vale no painel, na API, na
importação e em `pnpm labs produtos`. Para a turma nova, cadastre o produto com outro `id`.

Se for a mesma turma, adiada na última hora, envie junto no produto `"confirmarAdiamento"` com a data nova, igual à de `prevenda.inicio`:

```json
"prevenda": { "inicio": "2027-01-18" },
"confirmarAdiamento": "2027-01-18"
```

Quem já pagou ganha prazo novo para desistir. A confirmação vale só para aquele envio e aquela data, não fica no produto e aparece na
auditoria como `produto.adiar_turma`, com quem fez, a data antiga (`de`) e a nova (`para`). Antes de a turma começar, a data muda sem confirmação.

Cada pedido guarda a regra do dia da compra, então a mudança não altera compras antigas. `/admin/` e `pnpm labs pedidos listar` mostram o
último dia para desistir. O reembolso continua manual: a loja não recusa nem faz estorno sozinha.

### Pedido de devolução

Na área do cliente, a compra paga mostra "Pedir devolução" até o último dia do prazo. Depois dele, a tela mostra o contato. O pedido grava
`devolucaoPedida` (`em`, `motivo` opcional e `avisadaEm`) no próprio pedido, sem mudar o estado nem o acesso. `/admin/` e
`pnpm labs pedidos listar` mostram a data; o motivo aparece só em `/admin/`.

A equipe recebe um e-mail em `alertas@rogpe.tech` com o número do pedido, o valor, a data do pedido e o prazo, sem dado da pessoa. É o job
`payments.devolucao`, um por pedido, que repete sem limite até sair. Depois de fazer a devolução no rogpay, o aviso de cobrança devolvida
encerra o acesso como antes.

**Volta de versão.** A versão anterior abre os pedidos com `devolucaoPedida` e conserva o campo. Ela não conhece o job: tenta 12 vezes e o marca
como `falhou`. Ao publicar de novo, repita esses jobs em `POST /api/admin/outbox/<id>/repetir`.

## Teste com a loja fechada, abertura e volta

Com `VENDA_PARA=equipe`, o público vê "Compra ainda não aberta", e `POST /api/pedidos` responde 503 a quem não entrou como `admin`.
A regra é do servidor e vale para qualquer emissor. Pedido já criado continua até o fim, mesmo que a venda feche no meio.

1. **Ligar o rogpay com a loja fechada.** Carregue o arquivo da credencial e rode `pnpm labs pay conferir --app producao` e
   `pnpm labs pay conectar --app producao --deploy`. O `/healthz` deve mostrar `pagamento: false`, `metodos: []`,
   `vendaPara: "equipe"`, `metodosEquipe: ["pix"]`, `emissor: "rogp-pay"` e `sandbox: false`.
2. **Comprar com a loja fechada.** O e-mail precisa estar em `ADMIN_EMAILS` com papel `admin`. Entre em `/admin/` pelo link do e-mail
   e, no mesmo navegador, abra a página do curso. O formulário aparece com o aviso de venda fechada.
3. **Abrir.** `pnpm labs pay venda publico --app producao --deploy`. Mude antes os textos que dizem que a compra não abriu.
4. **Fechar de novo.** `pnpm labs pay venda equipe --app producao --deploy`.

Para voltar à versão anterior, primeiro desligue a compra: `pnpm labs pay desligar --app producao --deploy`. Versões anteriores a
esta não conhecem `VENDA_PARA` e venderiam ao público com `PAYMENTS_ENABLED=true`. Só depois publique o código antigo.
**Não restaure o volume por causa de uma volta de código.** Os dados são compatíveis, e a cópia apagaria os pedidos e as inscrições
feitos depois dela. Restaure só se os dados estiverem corrompidos, com a loja parada, e confira antes os pedidos no rogpay.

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

Na fila, o vínculo do assinante e o estado `enviando` ficam gravados antes do
POST de confirmação. Uma recusa explícita de autenticação, permissão, recurso
ausente ou limite permite nova tentativa, após revalidar a lista e o assinante.
Timeout, resposta sem aceite ou 5xx levam a `revisao` e à consulta da
inscrição. Um reinício com `enviando` segue o mesmo caminho. A consulta
distingue confirmação pelo usuário de uma inscrição ainda pendente, mas a
inscrição pendente pode ter recebido o e-mail. Em caso de dúvida, confira
o registro de envio com o operador do Listmonk antes de pedir um novo
disparo. A mesma limitação se aplica ao recibo pendente do briefing.

A saída detectada na consulta revoga somente o consentimento de e-mail da
fila. Repetir o formulário conserva o descadastro conhecido. A consulta
encerra após confirmação ou saída, de modo que o Listmonk segue como fonte
de descadastros posteriores. A recuperação da criação da fila usa a referência
opaca da tentativa associada ao assinante. Se a resposta da associação de um
assinante preexistente se perder, confira a inscrição antes de qualquer
novo envio.

## CRM e mensuração

`PUBLIC_ORIGIN`, `CRM_BASE_URL`, `CRM_API_KEY`, `EVENT_GATEWAY_URL`, `EVENT_GATEWAY_SOURCE`, `EVENT_GATEWAY_KEY` e `NEWSLETTER_BASE_URL` são configurações exclusivas do servidor. Não entram no build nem no navegador. Em produção, `TRUST_PROXY=true` só é válido atrás do proxy confiável. Use uma única réplica com volume persistente; expansão exige substituir o armazenamento local por uma fila compartilhada.

Tenant `rogpe`, marca `rogpLabs`, sistema `rogplabs.rogpe.tech` e pipeline `sales` são fixados pelo servidor. Contatos usam UUID idempotente no Twenty. Navegação só é coletada após opt-in; valores digitados, consulta da URL, IP e texto dos elementos não entram nos eventos. Contadores de recebimento e entrega ao CRM são operacionais, sem dados pessoais.

[Dashboard privado](https://data.rogpe.tech/dashboard/9-rogplabs-jornada-e-operacao). SQL versionado em `db/metabase/`. A origem de produção é `urn:rogpe:rogplabs:production`; os testes usam `urn:rogpe:rogplabs:stage`. O mapa de alvos e seções é gerado por `test/system/journey.mjs` (`click-map.json` nos artefatos).

As amostras de performance são observações consentidas, não uma certificação de Core Web Vitals. Saída e abandono são inferidos; inscrição recebida não prova confirmação e lead entregue não prova venda. Consentimento e bloqueadores limitam a cobertura.

A retenção local elimina apenas cópias já entregues: contatos e jobs da outbox concluídos após 30 dias e eventos após 90 dias. Registros ainda na fila permanecem para recuperação. A retenção central do CRM/gateway segue sua própria administração. Consulte [medicao.md](medicao.md) para evidências e limites da publicação.

No Swarm de produção, os backends usam os nomes internos dos serviços na rede `dokploy-network`. O teste de staging deve usar essa mesma rede: o retorno pelo IP público do host não responde a partir desse contêiner. Não substitua por IPs de contêiner nem reutilize aliases genéricos de staging.

## Publicação de 25/12/2026

- **Versão:** `main` em `0b4720e` (PR #33), com a integração do rogpay (PR #32). Volta: publicar `5c72d69`.
- **Cobrança:** desligada em produção (`PAYMENTS_ENABLED` ausente). A página do curso mostra o preço e leva à fila.
- **Homologação:** ligada ao rogpay no simulador, marca `rogplabs`. O Asaas de teste continua configurado para
  conciliar pedidos antigos.
- **Aceite em homologação:** Pix em 390 px e cartão em 1440 px, do formulário à área do cliente, com um pedido e um
  acesso cada. Evento repetido não muda nada, assinatura inválida recebe 401 e valor adulterado recebe 422. O QR do
  simulador é uma imagem de teste.
- **Para cobrar de verdade:** liberação da marca no Pay de produção e autorização do Rodolfo por método. Depois,
  `pnpm labs pay conectar --app producao --deploy` com a credencial de produção.
- **WhatsApp da fila:** desligado em produção. A caixa ligada à homologação é de teste. A caixa real é compartilhada
  com outras marcas, e o webhook receberia as mensagens de todas. Depende de decisão do Rodolfo.

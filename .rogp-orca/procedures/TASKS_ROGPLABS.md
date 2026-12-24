# Tarefas do rogpLabs

Procedimentos do trabalho recorrente deste repositório. Cada seção é carregada sozinha pelo pacote da tarefa (`rogp_context.py pack <tarefa>`). As fontes citadas são canônicas. Esta página só ordena os passos.

## publicar-conteudo-laboratorio

Quando usar: criar ou atualizar um item do radar, um registro ou um vídeo em `app/content/`.

1. Defina a decisão: qual item do radar muda, para qual recomendação (`adotar`, `testar`, `acompanhar`, `evitar`) e com que evidência. O schema exige critério, próximo passo, ao menos uma evidência, histórico e pergunta (`app/views/content.config.ts`).
2. Separe fato, hipótese, opinião e resultado e credite as referências, conforme a voz aceita (hub `ROGPLABS-20261207-Q05`) e o método de `docs/editorial/WORKFLOW.md`.
3. Para um registro, ligue-o ao item do radar e escreva contexto, o que foi feito, o que aprendemos e a próxima decisão. Use `draft: true` até a revisão.
4. Rode `pnpm run check:all` e confira a rota do item e o sitemap no preview.

Prova de aceite: build verde, item visível em `/radar/<slug>` ou `/registro/<slug>` com data e evidência, e rascunhos fora do sitemap.
Armadilhas: estado "ao vivo" sem entrada datada; mudar a recomendação sem acrescentar a linha no `history`.

## verificar-newsletter

Quando usar: alterar `app/services/newsletter.mjs`, trocar de lista ou credencial, ou comprovar a confirmação em stage ou produção.

1. Confira a lista do ambiente: produção usa a lista 6 (Caderno de protótipos) e stage usa a lista 4 com Mailpit. Stage recusa os UUIDs de produção (`docs/operacao.md`, "Newsletter").
2. Rode `pnpm test`. Os contratos de newsletter cobrem lista ausente, efeito ambíguo, replay de recibo, credencial com escopo excessivo e DNS interno.
3. Para a prova real em stage, siga `docs/medicao.md`, "Aceite do Caderno de protótipos no host": imagem construída e `bin/release/verify-newsletter.sh <sha> <env 0600>` executado com `python3 .rogp-orca/tools/verify.py heavy -- <comando>`, e uma única mensagem no Mailpit.
4. Registre SHA, ID da imagem, protocolo, ID da mensagem, horário e estado da associação na matriz de aceite.

Prova de aceite: associação na lista passou de pendente a confirmada, com a evidência acima registrada.
Armadilhas: tratar HTTP 202 como entrega; ligar o envio automático global do Listmonk compartilhado; apontar o formulário para a lista de outra finalidade.

## promover-release

Quando usar: levar uma revisão revisada da `main` para produção, sempre com autorização explícita do Rodolfo.

1. Rode `pnpm run check:all` no commit revisado.
2. No host de deploy, construa `rogplabs-release:<sha>` e valide-a no ambiente isolado (`docs/operacao.md`, "Publicação").
3. Compare o ID da tag com o ID testado e rode `python3 .rogp-orca/tools/verify.py heavy -- sh bin/release/promote.sh <sha>`, como em `docs/medicao.md`.
4. Confira a convergência do serviço, o volume `rogplabs-production-data:/app/data`, `/healthz`, o contato e os eventos. Registre a imagem anterior para rollback (`docs/medicao.md`, "Runtime e reversão").

Prova de aceite: serviço convergido na imagem testada, `/healthz` 200 e rollback documentado com a tag anterior.
Armadilhas: promover porque o build terminou; publicar direto pelo Dokploy, o que remove somente leitura e limites; remover volume.

## atualizar-mensuracao

Quando usar: mudar telas, seções, formulários ou eventos que entram no gateway e no Metabase.

1. Atualize `docs/measurement-map.json` com os alvos e seções novos (`docs/operacao.md`, "CRM e mensuração").
2. Mantenha só dimensões categóricas. Valores digitados, consulta da URL, IP e texto de elementos não entram. Cubra com contrato em `test/integration/forms.test.mjs`.
3. Ajuste a consulta correspondente em `db/metabase/` e explique os limites: consentimento, bloqueadores, abandono inferido.
4. Rode `pnpm run check:all` e, quando houver navegador, `node test/system/journey.mjs`.

Prova de aceite: contrato verde para a dimensão nova e mapa atualizado no mesmo commit.
Armadilhas: tratar inscrição como confirmação ou lead como venda; misturar a origem de stage com a de produção nas consultas.

## revisar-piloto-editorial

Quando usar: preparar ou revisar um roteiro do rogpLabs antes de entregá-lo ao Studio.

1. Parta de uma tensão concreta da fonte, conforme `docs/editorial/WORKFLOW.md`, e confira cada fato no registro.
2. Abra por uma consequência medida, mostre o experimento e a evidência, explique condições e limites e peça uma reprodução específica.
3. Entregue ao Rodolfo para revisão. Nenhuma ação no Studio acontece antes da aprovação dele.

Prova de aceite: rascunho revisado pelo Rodolfo, com fontes conferidas e status registrado na matriz de aceite.
Armadilhas: publicar ou acionar o Studio sem aprovação explícita; afirmar resultado sem evidência registrada.

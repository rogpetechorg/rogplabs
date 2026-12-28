# rogpLabs: CRM, mensuração e descoberta

## Escopo confirmado em 26/09/2026

O usuário corrigiu o alvo: esta tarefa é exclusivamente do rogpLabs. Preservar o pedido original de mockup antes das telas, CRM na empresa correta, métricas de jornada para Metabase, conteúdo público verificável, SEO, descoberta por IA e publicação funcional. Não alterar o repositório nem o serviço rogpe.tech.

## Página inicial em duas versões

A página inicial tem as versões 1 e 2. `GET /` mostra uma delas; os nomes de trabalho das direções nunca saem em página,
cookie, evento ou API. Regras em `app/models/home-version.mjs`, distribuição e contagem em `app/services/home-versions.mjs`.
Como operar: [operacao.md](operacao.md#página-inicial-em-duas-versões).

**Quem vê o quê.** O público dividido recebe 1 ou 2 por sorteio meio a meio, guardado por 30 dias no cookie
`rogplabs_versao` (só o número). Robô de busca e de prévia de link entra no mesmo sorteio, sem cookie, e não conta. `/?versao=1` e
`/?versao=2` são para conferência: não gravam cookie e a aba toda deixa de medir até ser fechada. A marca segue na inscrição e no
pedido feitos nessa aba. A inscrição e o pedido são gravados normalmente, sem o número da versão.

**Quem entra na conta.** Só quem aceitou a medição e teve a visita contada. O site pede licença para medir, então contar visitas
de todos e inscrições de todos ignoraria a recusa; contar visitas só de quem aceitou e inscrições de todos aumentaria a
taxa. O servidor grava o cookie `rogplabs_medida` na resposta que conta a visita, e só uma inscrição ou um pedido com esse
cookie leva `versaoPagina`. Por isso visitas, inscrições, confirmadas e vendas são das mesmas pessoas, e os números são menores que
o total da fila e dos pedidos. Quem aceita e depois recusa fica nas visitas, mas o que fizer depois não conta, igual nas duas versões.
Com uma versão só no ar, ou sem a versão 2 no build, a contagem para nas duas.

| Número | De onde vem | Por que não conta duas vezes |
| --- | --- | --- |
| Visitas | Contador em `counters/pagina-inicial`, com escrita em fila | Um evento repetido não é gravado de novo; navegador com `rogplabs_medida` não soma |
| Inscrições | Registros da fila com `versaoPagina` | E-mail ou telefone repetido devolve a inscrição existente |
| Confirmadas | As mesmas inscrições com `confirmadoEm` | É um campo do registro, não um contador |
| Vendas | Pedidos com `versaoPagina` e estado `pago` | Webhook repetido não muda o estado; estorno integral deixa de ser venda |

**Regra da vencedora.** Compara a taxa de inscrição por visita. Só aponta vencedora quando:

1. cada versão tem ao menos 200 visitas e as duas somam ao menos 20 inscrições;
2. as visitas estão equilibradas (até 4 desvios-padrão de diferença). O sorteio é meio a meio: um desvio maior indica que uma página
   mede mais gente que a outra, e aí as taxas não se comparam;
3. a evidência chega a 20 no teste sequencial mSPRT (razão de verossimilhança com mistura normal, escala de 3 pontos
   percentuais).

O teste comum de 95% supõe uma única olhada. Olhando todo dia e parando na primeira diferença "significativa", ele erra muito
mais que 5%. O teste sequencial vale para qualquer número de olhadas: com páginas iguais, a chance de um dia apontar uma
vencedora falsa é de no máximo cerca de 5%. `test/helpers/home-version.test.mjs` simula 100 olhadas: a regra fica abaixo de
5% e o teste comum passa de 15%. Em simulação de 26/12/2026 (10 mil visitas por versão, olhada a cada 100), a regra errou de 1% a 2,3%.
Visitas por versão até decidir, na mediana: 1.100 para taxas de 5% contra 8%, 600 para 5% contra 10%, 3.600 para 10% contra 12%.

**Limites.** O resultado vale para quem aceita a medição. Outro navegador, outro aparelho ou cookie apagado conta como outra pessoa, e
duas inscrições com e-mails diferentes no mesmo navegador contam como duas. Os contadores não zeram: se uma das páginas mudar
muito, os números antigos se misturam aos novos. Confirmadas e vendas aparecem para leitura, mas não decidem a vencedora.

**Eventos.** Os eventos da página inicial levam `properties.version` (`1` ou `2`), e `form_submit_success`, `doi_confirmed` e
`payment_confirmed` levam a versão quando a pessoa entrou na conta. `db/metabase/home_versions.sql` mostra o caminho por versão. Ele
conta sessões, não navegadores; o número oficial é o da administração.

## Descoberta

Astro estático, conteúdo em coleções, Nginx e proxy de newsletter Listmonk. O formulário de comunidade abre uma issue para revisão no GitHub; não armazena lead. Há alterações locais anteriores na home, estilos, conteúdo, layout, páginas e verificações. Preservar e validar o conjunto para publicação. Commit inicial: 256147f.

Fontes: AFFiNE CJ1RRsV21c e iCR749dxkUNuulLd-vtmF; README; docs/rogplabs-product-plan.md. Identidade: laboratório editorial público da ROGPE, com método, evidência e limites. Cursos ainda em preparação; não vender turmas inexistentes. Portfólio público deriva dos registros existentes.

## Aceite e execução

1. Mockup HTML independente de home, portfólio e contato antes de alterar as telas.
2. Contato privado encaminhado ao Twenty: tenant rogpe, brand rogpLabs, system rogplabs.rogpe.tech e pipeline sales definidos no servidor. Idempotência, persistência antes da confirmação, retentativa e teste de isolamento.
3. Coleta consentida: páginas, cliques, seções, profundidade, tempo ativo, filtros, etapas de formulário, erros e saída. Não coletar valores digitados nem URL de consulta. Abandono é inferido; cliques externos não equivalem a publicação ou venda.
4. Gateway assinado com origem própria do rogpLabs e dashboard Metabase exclusivo, sem compartilhar identidade analítica com rogpe.tech.
5. SEO por rota, dados estruturados fiéis, sitemap e llms.txt gerados das páginas públicas. Metadados não garantem ranking ou citação por IA.
6. Testes de contrato e runtime; revisão responsiva; staging isolado; promoção do mesmo artefato com rollback. Preservar newsletter e navegação existentes.

## Arquitetura

Manter Astro estático. A entrada de CRM e o coletor exigem um backend que Nginx estático não fornece. Um servidor Node sem dependências de runtime servirá o build, o proxy restrito da newsletter e as duas APIs. Estado durável em volume próprio do rogpLabs, segredos somente no ambiente. Migração de runtime requer smoke de rotas, cache, cabeçalhos, newsletter, CRM e encerramento. Não criar banco ou framework adicional.

## Recursos

Swap local acima do orçamento para builds/E2E. Editar arquivos leves; builds e navegador de testes somente no servidor, sequencialmente, após verificar carga. Não interromper processos do usuário. Nenhum subagente.

## Limitações a explicitar

Consentimento, bloqueadores e falhas de rede limitam cobertura. Última seção/campo observado não comprova motivo da saída. Inscrição enviada não comprova confirmação de newsletter. Entrega ao CRM não comprova venda. Dados analíticos e operacionais permanecem separados.

## Evidência da publicação — 26/09/2026

| Critério | Resultado observado |
|---|---|
| Mockup antes da implementação | `docs/mockup-rogplabs.html`: home, projetos, contato e visão privada de métricas |
| Conteúdo e identidade | Laboratório público rogpLabs; portfólio derivado dos registros existentes; cursos continuam em preparação |
| Isolamento do CRM | Teste público `LABS-E917EE0D`, registro `e917ee0d-9de8-4f02-bbe5-3fa5ad5899bf`, confirmado por GET HTTP 200 no Twenty com brand `rogpLabs`, system `rogplabs.rogpe.tech`, pipeline `sales` |
| Idempotência e persistência | Reenvio após reiniciar staging devolveu o mesmo protocolo e o mesmo ID do CRM |
| Entrega de produção | Snapshot: 1 contato e 25 eventos entregues, nenhum desses registros pendente |
| Metabase | Coleção 11, dashboard 9, perguntas 92/95/96/97/98. Consultas executadas; visão geral mostrou 2 sessões, 1 clique, 0 inscrições, 1 solicitação e 1 entrega ao CRM |
| Testes | 7 contratos aprovados no runtime Node 22; verificação Astro: 19 arquivos, 0 erros/avisos/hints; verificação estática: 16 páginas |
| Navegador | 9 larguras entre 320 e 1440 px, sem overflow; consentimento, recusa, revogação, formulário, filtros, storage bloqueado, 404 e índice público aprovados; 0 erros de JavaScript; 0 violações automáticas WCAG A/AA na página de contato |
| Produção | `https://rogplabs.rogpe.tech/healthz`: HTTP 200, marca rogpLabs, CRM e gateway configurados; serviço convergiu |
| Newsletter | Bloqueada: o formulário público do Listmonk não contém a lista `00329d73-0df1-435b-ab44-ee105ec9b6a7`. API do site retorna HTTP 503, preserva o e-mail no formulário e não encaminha a inscrição para outra lista |

Os primeiros registros são validações técnicas, não demanda comercial. A auditoria automática de acessibilidade não substitui avaliação manual completa. As telas não mudaram entre a revisão do navegador e a promoção final; as últimas correções foram no roteamento interno e na recuperação da fila.

### Runtime e reversão

Artefato promovido: `rogplabs-release:2d65950`, imagem `sha256:5f784620ba05aad8068c712e393d2e915d73153c0bea1066d2765acba727d79d`. Construído a partir do commit 2d65950, testado na mesma rede interna de produção e promovido sem reconstrução.

Imagem anterior Nginx: 49.123.540 bytes. Imagem final Node: 168.371.007 bytes. O crescimento vem da inclusão do runtime necessário às APIs; não houve alegação de redução de imagem. Snapshot em repouso: 13,3 MiB, CPU 0,00%, 11 PIDs. Isso não é um teste de capacidade sob carga. Limites aplicados: 256 MiB, 0,5 CPU e 64 PIDs. Usuário node, filesystem somente leitura, capacidades removidas, logs de 5 MiB com duas rotações, volume `rogplabs-production-data:/app/data`.

`docker buildx build --check` passou sem avisos. Build final, inspeção de camadas e smoke do runtime passaram. A configuração Compose do gateway foi validada antes de atualizar somente sua fonte de eventos. O site é serviço Swarm gerido por aplicação Dokploy; seu gate de configuração é a inspeção do serviço e do volume.

O acesso público ao próprio host não respondia a partir do Swarm. CRM, gateway e Listmonk usam nomes internos específicos de produção em `dokploy-network`, persistidos no Dokploy. A origem `urn:rogpe:rogplabs:stage` continua separada da origem de produção nas consultas, embora ambas entrem no gateway central. Os contatos sintéticos usam nomes ou contextos de teste. Os eventos iniciais de validação estão registrados neste relatório.

A publicação automática por push foi desativada. `bin/release/promote.sh` mantém os limites e a imagem por revisão. Imagens anteriores foram preservadas; a publicação original tem a tag `rogplabs-rollback:256147f-6063c`. Nenhum volume foi removido. Uma reversão deve preservar `/app/data` e verificar novamente os endpoints e o CRM.

### Pendência e próximo passo

Restaurar no Listmonk a lista pública rogpLabs com o UUID original, confirmar double opt-in, domínio público e envio de confirmação. O serviço estava sob recuperação em outra tarefa e não foi reiniciado ou alterado por esta entrega. Depois da restauração, o backend volta a verificar a presença da lista a cada 60 segundos; validar o fluxo de confirmação com um destinatário autorizado antes de declarar a newsletter funcional. Não apontar o formulário para a lista padrão de outra finalidade.

### Handoff

Publicado rogpLabs com home editorial, portfólio, contato privado, SEO e índice para IA. CRM e telemetria têm roteamento fixo para rogpLabs; gateway assinado e cinco consultas em dashboard privado. Sete testes de contrato, nove viewports e entrega real confirmados. Fila de produção entregue; rollback e volume preservados. Única pendência observada: newsletter depende da lista original no Listmonk. Próxima ação: concluir a recuperação dessa lista na tarefa responsável e testar confirmação; não alterar os serviços de outras marcas.

## Aceite do Caderno de protótipos no host

Use o checkout descartável do SHA aprovado, com o ambiente de stage fornecido por arquivo 0600. Antes do POST, confirme que a instância de stage entrega somente no Mailpit e que o envio automático global segue desligado. O arquivo aceita exatamente `PUBLIC_ORIGIN` de stage, `NEWSLETTER_BASE_URL=https://stage.listmonk.rogpe.tech`, `NEWSLETTER_LIST_UUID=cad0f6ec-12eb-42d8-af6e-03eb96270a27`, `LISTMONK_LABS_STAGE_OPTIN_CREDENTIALS` da conta exclusiva da lista 4 e `LABS_MAILPIT_ADDRESS` com um endereço de teste inédito em `.test` ou `.invalid`.

Após o deploy Games, construa e valide a imagem no mesmo host. Os comandos guardam a referência da imagem no registro do build e o script de aceite usa seu ID imutável. O `rogp-gate heavy` espera a vez na fila da máquina, a mesma do portão local. A fila é por usuário do sistema: rode com o mesmo usuário dos outros builds e deploys do host, porque outro usuário entra em outra fila e não protege contra execuções simultâneas. Se o comando `rogp-gate` não estiver no PATH, use o lançador `python3 .rogp-orca/tools/verify.py` com os mesmos argumentos: os dois chamam o motor único da máquina.

```sh
rogp-gate heavy -- docker buildx build --load -t "rogplabs-release:$SHA" .
rogp-gate heavy -- sh bin/release/verify-newsletter.sh "$SHA" "$STAGE_ENV_FILE"
```

O aceite cria somente um contêiner sem publicação de portas e um volume novo. Confirme no Mailpit uma única mensagem para o endereço exclusivo após o POST e o replay. Abra o link no domínio de stage e confirme que a associação da lista 4 passou de pendente a confirmada. Registre SHA, ID da imagem, protocolo, ID da mensagem no Mailpit, horário e estado da associação. O recebimento de HTTP 202 registra o pedido e o replay. A entrega e o clique são provas separadas.

Para a promoção, compare o ID da tag com o ID testado e use `rogp-gate heavy -- sh bin/release/promote.sh "$SHA"` após todos os gates. A reversão para a imagem anterior verificada usa `rogp-gate heavy -- sh bin/release/promote.sh 2d65950`. O script de promoção verifica o volume `rogplabs-production-data:/app/data` antes de atualizar a imagem e precisa ser seguido de conferência da convergência, do volume e de `/healthz`.

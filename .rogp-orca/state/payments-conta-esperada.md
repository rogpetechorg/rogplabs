# Conta esperada e prova de tentativa no piloto Payments

Base Labs `6ea2109` e contrato Pay `4f31a53`. O piloto continua
desligado por padrão. O [guia de operação](../../docs/operacao.md#piloto-do-payments)
descreve ativação, atribuição da conta e reversão.

| Critério | Alteração e prova |
| --- | --- |
| Limites | O cliente HTTP conhece as rotas do Pay. O serviço de pedidos decide sobre a identidade, conciliação e os efeitos. A API Pay permanece intacta. |
| Regressão | Na base, o teste isolado obteve 201 em vez de revisão após a troca simulada. A regressão de sistema confirmou 409 na troca de vínculo entre leitura e POST, bloqueio no GET divergente e recuperação comprovada com a mesma chave e corpo originais. |
| Segurança | Origem, produto, ambiente, conta, corpo e chave ficam no pedido antes da emissão. O fluxo exige prova original quando não tem ID e compara conta e ID na leitura. Respostas divergentes não liberam compras. |
| Execução | A configuração é exclusiva do servidor. O teste usa simulador, PostgreSQL descartável e Listmonk falso em namespace de rede privada. |
| Evolução | O vínculo original de um pedido novo sobrevive à rotação. Pedidos Payments sem identidade comprovada ficam em revisão para liberação, preservando a suspensão e revogação de cobrança já conhecida. |
| Verificação | LAB-01 a LAB-10 e LAB-CONTA passaram com Pay `4f31a53`. As evidências ficam na área privada `$HOME/.local/state/rogp-pay/labs-conta-esperada-20261224`. O contrato Pay atende a conferência. |

Antes da ativação, verifique a referência da recebedora, a credencial e os
escopos no ambiente autorizado. Reconcilie os pedidos do piloto antigo
sem conta registrada por evidência do emissor original. O ambiente real,
o transporte HTTPS e o Listmonk real exigem validação operacional própria.

## Conferência no PUT de cliente

Esta extensão parte de Labs `967f87d` e usa o Pay `b1509e5`. O piloto
continua desligado. O [guia de operação](../../docs/operacao.md#piloto-do-payments)
registra a dependência e a ordem de ativação.

| Critério | Alteração e prova |
| --- | --- |
| Limites | O cliente HTTP serializa o PUT. O serviço de pedidos usa a conta persistida antes da escrita e valida o retorno. O piloto emite cobranças avulsas. |
| Regressão | Na base, repetir o checkout com posse após 409 provocou outro PUT. O teste exige revisão sem nova escrita e cobre retornos de cliente sem conta, conta diferente e ID divergente. |
| Segurança | A credencial confirma origem, produto e ambiente para novas operações e para leitura histórica. Recuperação exige a conta e a cobrança originais. A suíte cobre isolamento, rotação e ausência de concessão em divergência. |
| Execução | O ensaio LAB-CONTA-PUT troca o vínculo antes de entregar o PUT e verifica zero cadastros no banco e no simulador, mesmo após restaurar o vínculo e repetir o pedido. |
| Evolução | Preserve as chaves e registros do piloto, suspensão e revogação. A reversão desliga novas compras e mantém conciliação dos pedidos existentes. |
| Verificação | Rode os testes de integração, LAB-01 a LAB-10 e as regressões de conta com cópia limpa do Pay em loopback, e `python3 .rogp-orca/tools/verify.py`. |

Próximo aceite é confirmar a revisão compatível do Pay no ambiente
autorizado e ativar somente após a conferência operacional da conta, da
credencial e dos escopos da coorte.

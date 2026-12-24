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

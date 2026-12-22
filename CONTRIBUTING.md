# Como contribuir

Use as [Discussões](https://github.com/rogpetechorg/rogplabs/discussions) para perguntas, contrapontos e ideias ainda abertas. Use Issues para pedidos de vídeo, bugs do site e propostas que já possam virar trabalho concreto.

Antes de abrir um pedido, procure por uma conversa ou item do radar relacionado. Explique o problema, o contexto e o que você já tentou. Não publique chaves, dados pessoais ou informações privadas.

Alterações de conteúdo devem manter as fontes e datas verificáveis. Rode `pnpm run check:all` antes de enviar um pull request.

## Branches (gitflow)

| Branch | Para quê | Sai de | Volta para |
| --- | --- | --- | --- |
| `main` | O que pode ir para produção | | |
| `develop` | Integração. É o que roda em homologação (<https://labs.stage.rogpe.tech>) | | |
| `feature/<tema>` | Trabalho do dia a dia | `develop` | `develop`, por PR |
| `release/<versão>` | Fechamento de uma entrega | `develop` | `main` e `develop` |
| `hotfix/<tema>` | Correção urgente em produção | `main` | `main` e `develop` |

Apague a branch depois do merge. Só Rodolfo aprova merge em `main` e publicação em produção. Os hooks repetem o portão
local em cada commit e push.

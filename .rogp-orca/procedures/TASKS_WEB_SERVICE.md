# Tarefas de serviço web

Cada seção é carregada sozinha pelo pacote de tarefa. Combine com o perfil `software` para correção e revisão de código.

## alterar-contrato-api

Quando usar: mudar rota, payload, código de status ou semântica consumida por outro sistema.

1. Identifique todos os consumidores (front, apps, integrações, jobs). Sem consumidor conhecido, registre como hipótese.
2. Capture a requisição, a resposta e um erro representativo atuais num teste pelo ponto de entrada (padrão de contrato do projeto).
3. Prefira mudança compatível: campo novo opcional, versão nova da rota ou período de convivência com data de remoção.
4. Atualize documentação do contrato e o ADR quando a compatibilidade for quebrada de propósito.

Prova de aceite: teste de contrato antigo e novo passando; consumidores atualizados ou com prazo registrado.
Armadilhas: renomear campo sem versão; mudar formato de data, moeda ou ID sem avisar o consumidor.

## migrar-dados

Quando usar: alterar esquema ou reprocessar dados persistidos.

1. Descreva o estado antes e depois e a regra para cada linha existente, inclusive nulos e duplicados.
2. Escreva a migração idempotente e reversível; teste numa cópia com volume e casos reais anonimizados.
3. Meça duração e bloqueios; planeje janela, ordem de deploy (código compatível com os dois esquemas) e backup.
4. Execute, confira contagens e amostras e registre o resultado no checkpoint.

Prova de aceite: contagens antes/depois batem com a regra; reexecução não altera nada; reversão testada.
Armadilhas: migração que só funciona com o código novo já no ar; apagar coluna antes de todos os leitores mudarem.

## integrar-servico-externo

Quando usar: conectar pagamento, frete, e-mail, IA ou outra API de terceiros.

1. Leia a documentação oficial da versão usada; registre limites, autenticação, idempotência e webhooks.
2. Isole a integração atrás de uma interface do projeto; credenciais só por variável de ambiente ou cofre.
3. Trate timeout, repetição com chave de idempotência e resposta parcial; registre o ID remoto de cada operação.
4. Teste com sandbox do fornecedor e com respostas gravadas de erro.

Prova de aceite: operação completa em sandbox com ID remoto registrado e repetição segura comprovada.
Armadilhas: repetir cobrança ou envio após timeout sem consultar o estado remoto; segredo em log.

## diagnosticar-producao

Quando usar: erro, lentidão ou dado inconsistente em ambiente implantado.

1. Fixe o escopo: desde quando, quais usuários, qual versão implantada e qual mudança recente.
2. Colete evidência antes de mexer: logs com ID de requisição, métricas, consulta ao dado afetado.
3. Formule uma hipótese por vez e teste com a menor ação reversível.
4. Corrija pelo fluxo de entrega normal; registre causa, impacto e prevenção.

Prova de aceite: sintoma não se repete na versão corrigida, com a evidência de antes e depois.
Armadilhas: alterar dado de produção à mão sem registro; reiniciar e perder a evidência.

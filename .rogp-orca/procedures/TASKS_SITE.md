# Tarefas de site

Cada seção é carregada sozinha pelo pacote de tarefa. A criação de landing page segue o procedimento próprio `LANDING_PAGE.md`.

## publicar-alteracao-site

Quando usar: alterar texto, página ou componente de um site já publicado.

1. Confira domínio, ambiente e revisão no brief; identifique a rota e a ação de conversão afetadas.
2. Verifique cada afirmação de produto, preço ou prazo contra a revisão do perfil no hub e cite a fonte.
3. Rode o build local e abra a rota em preview, em largura de celular e de desktop.
4. Publique pelo caminho de deploy do projeto e confira a rota publicada; registre o caminho de rollback.

Prova de aceite: rota publicada com o conteúdo novo, build identificado e rollback descrito.
Armadilhas: copiar preço ou promessa do site antigo sem conferir a revisão atual; publicar direto sem preview.

## revisar-seo-acessibilidade

Quando usar: antes de publicar página nova ou depois de redesign.

1. Confira título, descrição, URL canônica, Open Graph e dados estruturados da página.
2. Rode a verificação de acessibilidade e corrija contraste, rótulos de formulário, ordem de foco e texto alternativo.
3. Meça LCP, CLS e INP no preview com a ferramenta do projeto; registre os números.

Prova de aceite: relatório com os achados corrigidos e as medidas antes e depois.
Armadilhas: corrigir só a nota da ferramenta; esconder conteúdo para leitor de tela sem motivo.

## medir-conversao

Quando usar: verificar se uma mudança no site afetou a ação de conversão.

1. Defina o evento de conversão, a janela e a linha de base no mesmo período anterior.
2. Confira se o evento dispara uma vez por ação no preview e em produção.
3. Compare meta e observado com denominador e fonte; registre a decisão para o próximo ciclo no canvas.

Prova de aceite: números com fonte, janela e denominador; decisão registrada.
Armadilhas: comparar períodos com campanhas diferentes; contar visitas de teste.

// Página "Como funciona": uma tarefa real deste repositório (commit fe6fbc5, 23/12/2026), com as respostas encurtadas.
// Medidas de 26/12/2026 no commit fddd0ab, para refazer antes de mudar o texto:
//   projeto: caracteres de todos os arquivos de texto versionados, sem pnpm-lock.yaml (1.263.949)
//   busca:   caracteres de `rogp_context.py search "quando começam os cursos"` (4.431)
//   pacote:  tokens informados por `rogp_context.py pack implementar-mudanca --goal "Fixar 11/01/2027 como início dos três cursos"` (7.993)
// Conversão: 4 caracteres por token.
export const medida = { data: '26/12/2026', projeto: Math.round(1_263_949 / 4), busca: Math.round(4_431 / 4), pacote: 7_993 };

export const pastas = [
  { nome: 'briefs/', papel: 'O pedido: o que muda e como saber que ficou pronto' },
  { nome: 'docs/', papel: 'O mapa: onde está cada informação do projeto' },
  { nome: 'GLOSSARY.md', papel: 'O dicionário: o que cada palavra quer dizer aqui' },
  { nome: 'knowledge/', papel: 'O que já aprendemos e pode ser usado de novo' },
  { nome: 'decisions/', papel: 'As escolhas feitas, com o motivo' },
  { nome: 'procedures/', papel: 'O manual: o passo a passo de cada tipo de tarefa' },
  { nome: 'tools/', papel: 'As ferramentas: scripts que buscam, conferem e salvam' },
  { nome: 'state/', papel: 'O ponto onde paramos, com a prova e o próximo passo' },
];

export const passos = [
  { nome: 'Pedir', quem: 'Uma pessoa pede', usa: ['briefs/'], titulo: 'O pedido chega em português', texto: 'Um modelo curto ajuda a dizer o que mudar, onde e como saber que ficou pronto. Assim o agente não precisa adivinhar.', saida: 'Pedido\nFixar 11/01/2027 como início dos três cursos.\n\nPronto quando\nA data aparece em todas as páginas e um teste confere.' },
  { nome: 'Buscar', quem: 'O agente usa o MCP', usa: ['tools/', 'docs/'], titulo: 'O agente procura antes de abrir arquivos', texto: 'MCP é uma tomada padrão que liga a IA às ferramentas. Por ela, o agente pergunta e recebe o endereço do trecho certo, com arquivo e linha.', saida: 'search_context("quando começam os cursos")\n\nGLOSSARY.md, linhas 22 a 31\nadmin.test.mjs, linhas 87 a 110\n\nLeitura: cerca de 1,1 mil tokens' },
  { nome: 'Entender', quem: 'O agente lê', usa: ['GLOSSARY.md', 'knowledge/', 'decisions/'], titulo: 'As palavras têm um só significado', texto: 'O dicionário evita que cada um entenda uma coisa. As decisões antigas ficam guardadas com o motivo, e ninguém rediscute o que já foi resolvido.', saida: 'Pré-venda dos cursos\nTrês cursos vendidos antes de o conteúdo existir.\nSem a data de início, o produto não é publicado.' },
  { nome: 'Preparar', quem: 'O agente usa o MCP', usa: ['procedures/', 'tools/'], titulo: 'Só o necessário entra na conversa', texto: 'Um script junta o manual da tarefa e os trechos relacionados, com limite de tamanho. É como receber a pasta do caso, e não o arquivo inteiro da empresa.', saida: 'build_task_pack("implementar-mudanca")\n\nManual da tarefa\nTrechos com arquivo e linha\nPonto onde paramos\n\nTamanho: 7.993 de 8.000 tokens' },
  { nome: 'Fazer', quem: 'O agente trabalha', usa: [], titulo: 'O agente muda os arquivos do projeto', texto: 'Cada mudança fica no histórico, com data e autor. Dá para ver o que mudou e voltar atrás.', saida: '8 arquivos, 33 linhas novas, 11 retiradas\n\napp/helpers/catalog.ts\napp/views/pages/index.astro\napp/views/pages/recursos/[id].astro\ntest/integration/admin.test.mjs\ne outros 4' },
  { nome: 'Conferir', quem: 'Um script confere', usa: ['tools/'], titulo: 'Quem diz que está pronto é o teste', texto: 'O mesmo script roda os testes, a revisão automática do código e a busca por falhas de segurança. Se algo falhar, o agente corrige antes de entregar.', saida: 'verify.py\n\ntestes       ok\nlint         ok\ntipos        ok\nsegurança    ok\n\n14 verificações, 0 falhas' },
  { nome: 'Salvar', quem: 'O agente usa o MCP', usa: ['state/'], titulo: 'O trabalho fica anotado, com prova', texto: 'O agente grava o que fez, como conferiu e o que falta. Perto do limite da conversa, um lembrete automático pede essa anotação.', saida: 'record_checkpoint\n\nEtapa: data fixada nos três cursos\nProva: 14 verificações, 0 falhas\nPróxima ação: Rodolfo aceita a homologação' },
  { nome: 'Continuar', quem: 'Outra conversa assume', usa: ['state/', 'tools/'], titulo: 'Amanhã, ninguém começa do zero', texto: 'Uma conversa nova, ou outro agente, lê a anotação. Antes de seguir, o script confere se ela ainda vale para o projeto como está agora.', saida: 'handoff_check\n\nestado: fresco\ntem prova: sim\nmesmo ponto do projeto: sim\n\nPode continuar.' },
];

export const custo = [
  ['Resultado grande vira arquivo', 'Quando um comando devolve mais de 20 mil letras, só o começo e o fim entram na conversa. O resto fica salvo para consulta.'],
  ['Conversa longa tem limite', 'Um medidor avisa em 150 mil tokens e pede para trocar de conversa em 200 mil. O ponto salvo permite continuar.'],
  ['Script faz o que é repetido', 'Conferir, buscar e somar são tarefas de script. A IA fica com o que exige leitura e escolha.'],
];

export const permissoes = [
  ['Consultar', 'Buscar trechos, listar tarefas, montar o pacote, medir a conversa e ler a memória.'],
  ['Anotar e conferir', 'Salvar o ponto do trabalho, guardar memória, receber a tarefa de outro agente e rodar as verificações.'],
  ['Propor', 'Lições novas viram proposta. Só entram depois que uma pessoa aprova.'],
  ['Fica com uma pessoa', 'Publicar no site, cobrar e trocar senhas exigem autorização.'],
];

export const scripts = [
  ['rogp_context.py search', 'Quando você quer saber onde algo foi decidido ou explicado.'],
  ['rogp_context.py pack', 'No começo de uma tarefa, para juntar só o que ela precisa.'],
  ['rogp_context.py checkpoint', 'Ao terminar uma etapa, para guardar resultado, prova e próximo passo.'],
  ['rogp_context.py handoff', 'Ao retomar o trabalho, para saber se a anotação ainda vale.'],
  ['verify.py', 'Antes de dizer que terminou.'],
];

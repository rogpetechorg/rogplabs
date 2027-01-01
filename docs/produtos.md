# Produtos: formato, cadastro e papéis

Um produto é o que aparece em `/recursos` e é vendido. O formato é validado em `app/models/product.mjs`;
o exemplo completo está em `db/seeds/produtos.json`.

## Formato

```json
{
  "id": "kit-prompts-operacionais",
  "tipo": "kit",
  "titulo": "Kit de prompts operacionais",
  "resumo": "Uma ou duas frases que aparecem na lista.",
  "descricao": "Texto longo da página do produto (opcional).",
  "preco": 3900,
  "ordem": 30,
  "radar": ["coding-com-gates"],
  "entregaveis": ["Prompts com cópia em um clique", "Quando usar e quando evitar"],
  "prevenda": { "inicio": "2027-01-15" },
  "conteudo": {
    "aulas":    [{ "titulo": "Aula 1", "video": "ID11CARACTE", "duracao": "12 min", "resumo": "" }],
    "prompts":  [{ "titulo": "Revisar escopo", "uso": "Quando usar", "texto": "..." }],
    "arquivos": [{ "titulo": "Skills", "arquivo": "skills.zip" }]
  }
}
```

| Campo | Regra |
| --- | --- |
| `id` | Minúsculas, números e hífens. Vira a URL `/recursos/<id>/`. Não muda depois de criado |
| `tipo` | `aula`, `curso`, `kit`, `pack` ou `arquitetura` |
| `preco` | Centavos. `0` = gratuito (só e-mail); pago entre 500 e 10000000 |
| `ordem` | Menor aparece antes |
| `radar` | Slugs de `app/content/radar/` de onde o produto saiu |
| `conteudo.aulas[].video` | ID do vídeo **não listado** no YouTube |
| `conteudo.arquivos[].arquivo` | Nome de um arquivo enviado para o produto |
| `prevenda.inicio` | Opcional. Produto vendido antes do conteúdo existir; a data `AAAA-MM-DD` aparece na página e na área do cliente |
| `confirmarAdiamento` | Só no envio, não fica no produto. Repete a data de `prevenda.inicio` para adiar uma turma que já começou e tem compra paga ([regra](operacao.md#prazo-de-desistência)) |
| `teste` | Opcional. `true` cria o produto de teste da equipe ([abaixo](#produto-de-teste-da-equipe)). Não muda depois de criado |
| `estado` | `rascunho` → `publicado` → `arquivado`. Muda só pelas ações publicar, despublicar e arquivar |

Campos desconhecidos são recusados, com a lista do que corrigir.

## Regras

- Todo produto novo ou importado entra como **rascunho**. Rascunho aparece só em homologação.
- **Publicar** exige conteúdo (ao menos uma aula, prompt ou arquivo) e todos os arquivos listados já enviados. Em **pré-venda**, exige a data de início no lugar do conteúdo.
- Edição usa `versao`: envie `If-Match: <versao>` (ou `--versao N` na CLI) para não sobrescrever a edição de outra pessoa.
- **Apagar** só vale para rascunho sem pedidos. Produto vendido é **arquivado**: sai da loja e quem comprou mantém o acesso.
- **Despublicar** devolve a rascunho um produto publicado ou arquivado.
- A importação confere o arquivo inteiro, inclusive se um produto já publicado continua publicável, e grava tudo ou nada. `--simular` faz
  a mesma conferência e mostra o que seria criado ou atualizado.

## Produto de teste da equipe

Todo teste em produção usa um produto com `"teste": true`, de valor baixo, pago pelo rogpay. Ele segue o caminho do curso: formulário, QR Code,
aviso, acesso, e-mail de compra e reembolso.

- **Quem vê:** só quem entrou em `/admin/` com papel `admin`, no mesmo navegador, em `/recursos/<id>/`. Para os outros, a página e o pedido
  respondem 404, mesmo com a venda aberta ao público. Ele não entra na lista, na API pública, no mapa do site nem nas métricas de venda.
- **Valor:** vem do campo `preco` do cadastro, de 500 a 1000 centavos. O teto de R$ 10,00 está em `app/models/product.mjs`. O mínimo é o de
  todos os produtos: em 29/12/2026 o Asaas de testes recusou R$ 1,00 e R$ 4,99 e aceitou R$ 5,00 em Pix, boleto e cartão. O pedido usa sempre o preço do cadastro, nunca um valor enviado pelo navegador.
- **Id próprio:** `teste` não muda depois de criado, para quem pagou o valor de teste nunca ganhar acesso a um curso.

```bash
pnpm labs produtos importar db/seeds/produto-teste.json   # ou depois de mudar "preco", para atualizar o valor
pnpm labs produtos publicar teste-da-equipe
pnpm labs produtos despublicar teste-da-equipe            # quando o teste acabar
```

O valor é R$ 5,00. O servidor manda `test: true` ao rogpay só neste produto; nos outros o campo não existe. **Publique só com o
rogpay 0.5.4 ou mais novo no mesmo ambiente**, porque os anteriores recusam o campo.

O rogpay aceita o teste enquanto o operador dele deixa uma janela aberta. Sem janela, no limite de compras ou acima de R$ 10,00, a página
mostra "O teste está fechado agora", o pedido termina sem cobrança e um novo clique, mais tarde, faz outro.

## Três jeitos de cadastrar

**Arquivo JSON + CLI** (pessoa ou agente):

```bash
export LABS_URL=https://rogplabs.rogpe.tech LABS_TOKEN=<chave>
pnpm labs produtos importar catalogo.json --simular
pnpm labs produtos importar catalogo.json
pnpm labs arquivos enviar pack-skills-agentes ./skills.zip
pnpm labs produtos publicar pack-skills-agentes
pnpm labs produtos exportar backup.json
```

**Tela `/admin/`**: entrar pelo link do e-mail (só `ADMIN_EMAILS`), editar o JSON do produto, enviar arquivo,
importar, publicar, ver pedidos, gerir chaves e auditoria.

**API** (qualquer agente com HTTP):

| Método e caminho | Permissão |
| --- | --- |
| `GET /api/admin/produtos`, `GET /api/admin/produtos/:id` | `produtos:ler` |
| `PUT /api/admin/produtos/:id` (cria ou substitui) | `produtos:escrever` |
| `POST /api/admin/produtos/importar` `{ "produtos": [...], "simular": true }` | `produtos:escrever` |
| `POST /api/admin/produtos/:id/publicar` · `/despublicar` · `/arquivar` | `produtos:publicar` |
| `DELETE /api/admin/produtos/:id` | `produtos:escrever` |
| `PUT /api/admin/produtos/:id/arquivos/:nome` (corpo binário, até 200 MB) | `produtos:escrever` |
| `GET /api/admin/pedidos?estado=pago` · `GET /api/admin/acessos?email=` | `pedidos:ler` |
| `POST /api/admin/acessos/conceder` · `/revogar` · `/link` | `acessos:escrever` |
| `GET/POST /api/admin/chaves` · `DELETE /api/admin/chaves/:id` | `chaves:gerir` |
| `GET /api/admin/auditoria` | `auditoria:ler` |

Cabeçalho: `Authorization: Bearer <chave>`. Erros de validação voltam como `422` com `campos`.

## Papéis

| Papel | Pode |
| --- | --- |
| `admin` | Tudo, inclusive chaves e auditoria |
| `editor` | Criar, editar, importar, enviar arquivos e publicar produtos |
| `suporte` | Ver produtos e pedidos; conceder, revogar e reenviar acesso; operar a fila (WhatsApp SAIR, confirmação) e repetir entregas |
| `leitura` | Ver produtos, pedidos e a fila |

Dê a cada agente a própria chave com o menor papel que resolve a tarefa:
`pnpm labs chaves criar "agente de catálogo" --papel editor`. A chave aparece uma vez; revogue com `pnpm labs chaves revogar <id>`.
A chave raiz é `ADMIN_TOKEN`: use-a só para criar as demais.

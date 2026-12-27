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

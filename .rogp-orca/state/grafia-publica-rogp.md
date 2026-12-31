# grafia-publica-rogp

**Etapa e resultado** As 13 linhas do levantamento de 31/12/2026 usam rogpe.tech, conforme o glossário central na revisão 4bc8070 e o item 64 (e5171). O projeto usa Node 24 nesta máquina e Astro 7.5.2 com saída estática. Consultei em 31/12/2026 as referências oficiais do [build do Astro](https://docs.astro.build/en/reference/cli-reference/#astro-build) e da [leitura de arquivos no Node](https://nodejs.org/docs/latest-v24.x/api/fs.html#fsreadfilesyncpath-options).

**Artefato** app/views/, public/manifest.json e test/system/site.mjs

**Verificação** 1. O teste reutiliza a verificação do build. 2. A regressão foi detectada para ambas as grafias em HTML e para a grafia antiga no JSON-LD, no manifesto e em `llms.txt`. O teste aceitou identificadores internos em script e atributo. 3–4. O teste lê artefatos locais e tem as mesmas permissões da verificação existente. 5. Conferi as 13 linhas, as frases na íntegra e o diff vazio em `config/vendedor.json`. 6. Build e `check:site` aprovados em 20 páginas. Portão completo na fila. 7–12. A revisão textual usa os fluxos, papéis, mensagens em português, componentes, campos e layout existentes.

**Bloqueio** nenhum registrado

**Próxima ação** Confirmar o portão completo e o hook de envio, abrir o PR para develop e entregar a revisão à Central.

**Contexto** 86075 tokens · continuar (codex)

**Perfil** rogplabs · r8 · site

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-31T15:52:06Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/grafia-publica-rogp",
 "head": "5d61fba989edcab5beee1cdd43c6061f204c42b6",
 "head_subject": "Merge pull request #53 from rogpetechorg/feature/checkpoint-compra",
 "dirty": [
  " M app/views/components/SiteFooter.astro",
  " M app/views/layouts/BaseLayout.astro",
  " M app/views/pages/contato.astro",
  " M app/views/pages/index.astro",
  " M app/views/pages/inicio/2/index.astro",
  " M app/views/pages/llms.txt.ts",
  " M app/views/pages/privacidade.astro",
  " M public/manifest.json",
  " M test/system/site.mjs"
 ],
 "dirty_count": 9,
 "diffstat": "9 files changed, 33 insertions(+), 13 deletions(-)",
 "fingerprint": "8cfa1c83a5b0cc0b",
 "recent_commits": [
  "5d61fba Merge pull request #53 from rogpetechorg/feature/checkpoint-compra",
  "0f39118 Atualizar o checkpoint da compra",
  "e3f92c2 Não partir palavras nos títulos dos cursos",
  "524ac0e Registrar o checkpoint da compra e da área do cliente",
  "d0faba5 Merge pull request #52 from rogpetechorg/feature/area-do-cliente"
 ],
 "commands": [],
 "commands_since_previous": null,
 "session": {
  "orca_agent_session_id": "e1a980e9-5507-4fcd-8a90-b151dce16097",
  "codex_thread_id": "01a2ccc6-86fd-70c1-9ae8-5109d6c31046"
 },
 "meter": {
  "client": "codex",
  "tokens": 86075,
  "window": 475000,
  "action": "continuar",
  "percent_of_limit": 43.0
 }
}
```

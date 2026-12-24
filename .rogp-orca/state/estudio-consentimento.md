# estudio-consentimento

**Etapa e resultado** Retratos de estúdio, aviso abaixo da abertura e desempate do histórico por canal

**Artefato** public/fotos/rodolfo-estudio-abertura.webp e public/fotos/rodolfo-estudio-autor.webp

**Verificação** 37 testes, check:all, verify.py e Chromium em 390, 768 e 1440 px com recusa, recarga, aceite e revogação entre abas

**Bloqueio** Produção sem configuração do Asaas, acesso administrativo e WhatsApp

**Próxima ação** Conferir o deploy de develop em labs.stage e validar os perfis antes de promover o PR 14

**Contexto** 24313 tokens · continuar (claude)

## Evidência

```json
{
 "schema": 1,
 "created_at": "2026-12-23T01:40:25Z",
 "reason": "publish",
 "git": true,
 "branch": "feature/estudio-consentimento",
 "head": "26abb7ac9dc39ac2ceea747557a7add10ad16b15",
 "head_subject": "Merge pull request #17 from rogpetechorg/feature/checkpoint-integracoes",
 "dirty": [
  " M DESIGN.md",
  " M app/assets/stylesheets/global.css",
  " M app/assets/stylesheets/home.css",
  " M app/services/waitlist.mjs",
  " M app/views/pages/index.astro",
  " M docs/decisoes/2026-12-22-direcao-referencias.md",
  " M public/analytics.js",
  " M test/integration/waitlist.test.mjs",
  " M test/system/journey.mjs",
  "?? public/fotos/rodolfo-estudio-abertura.jpg",
  "?? public/fotos/rodolfo-estudio-abertura.webp",
  "?? public/fotos/rodolfo-estudio-autor.jpg",
  "?? public/fotos/rodolfo-estudio-autor.webp"
 ],
 "dirty_count": 13,
 "diffstat": "9 files changed, 71 insertions(+), 21 deletions(-)",
 "fingerprint": "dc17d4344f460c3e",
 "recent_commits": [
  "26abb7a Merge pull request #17 from rogpetechorg/feature/checkpoint-integracoes",
  "864a5e8 Registrar checkpoint das integrações de homologação",
  "e68ff1d Merge pull request #16 from rogpetechorg/feature/whatsapp-automatico",
  "8597c82 Processar mensagens do WhatsApp da fila pelo webhook do Chatwoot",
  "454445e Merge pull request #15 from rogpetechorg/feature/datas-das-turmas"
 ],
 "commands": [
  {
   "ts": "2026-12-22T18:07:40Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "46c2f903183cbc99a3cc0954fbbf2f9940478ff7",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "c0818b137418c424"
  },
  {
   "ts": "2026-12-22T18:09:28Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "3c264a012f22110697850c22c5efa1363d5b5029",
   "client": null,
   "stage": "pre-push",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-22T18:37:55Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "454445ee127d31697688bc299eb418a794c8845c",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "d49b47c38d01f355"
  },
  {
   "ts": "2026-12-22T18:38:12Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "454445ee127d31697688bc299eb418a794c8845c",
   "client": null,
   "stage": "pre-commit",
   "summary": "4 ok, 0 falha(s)",
   "fingerprint": "09fcb7cb4d9f4f8d"
  },
  {
   "ts": "2026-12-22T18:39:16Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "8597c8275cc64ff8cc1afbaebb4e5dcbfd8a321e",
   "client": null,
   "stage": "pre-push",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-22T18:42:16Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-commit",
   "exit": 0,
   "head": "e68ff1d48fda2450e1a68dfc84884ec19a427f0e",
   "client": null,
   "stage": "pre-commit",
   "summary": "3 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-22T18:43:44Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage pre-push",
   "exit": 0,
   "head": "864a5e8ff5f5008fe4933ad5ca614ae54ad514a0",
   "client": null,
   "stage": "pre-push",
   "summary": "13 ok, 0 falha(s)",
   "fingerprint": "96a296d224f285c6"
  },
  {
   "ts": "2026-12-23T01:40:23Z",
   "kind": "gate",
   "command": "python3 .<usuario>/tools/verify.py --stage full",
   "exit": 0,
   "head": "26abb7ac9dc39ac2ceea747557a7add10ad16b15",
   "client": null,
   "stage": "full",
   "summary": "14 ok, 0 falha(s)",
   "fingerprint": "b5f292c0b40d17e1"
  }
 ],
 "commands_since_previous": 1,
 "session": {},
 "meter": {
  "client": "claude",
  "tokens": 24313,
  "window": 1000000,
  "action": "continuar",
  "percent_of_limit": 12.2
 }
}
```

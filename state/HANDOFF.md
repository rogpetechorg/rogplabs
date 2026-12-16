# rogpLabs launch handoff

The [acceptance matrix](../docs/launch-acceptance.md) records the verified site and channel identity, staging proof and release gates. [Draft PR #1](https://github.com/rogpetechorg/rogplabs/pull/1) carries the fixes on `launch/rogplabs-acceptance` in the main project checkout. The baseline was `6f612bd`, the tested application revision was `96f8acb`, and the [pinned profile](../docs/profile-pointer.json) is rogpLabs r6 with YouTube r4. The [editorial pilot](../docs/editorial/pilot-channel-link.md) is a draft for Rodolfo.

Resume with the authorized Labs Listmonk list, the Studio evidence and refreshed package review, then verify actual staging provider delivery and rollback. Rodolfo owns the decision to release or publish.

## 2026-12-11 continuity item 3

The draft PR now includes the approved Clinic preview and community CTA, consented contact and newsletter intake, receipt replay protection and cross-page UTM categories. Workspace staging passed the final suite recorded in `.launch-local/continuity-final.log`. The two public Listmonk reads still omit the Labs list, and Docker still rejects socket access. The next acceptance step needs the authorized staging list and mailbox, Twenty and gateway destination access, and an isolated container stage with rollback. No provider write was attempted.

QA-7 authorizes one staging opt-in confirmation to the QA-7 authorized mailbox. The public provider catalog has no Labs list and neither candidate staging host passed TLS validation. No confirmation was sent. The next real journey starts with authenticated proof of the staging list and a read-only check of the prior send history.

## 2026-12-16 · Integrações do redesign

Worktree Orca `labs-integracoes`, baseada em `1d73e66`. Perfil rogpLabs r7 em `eb5d797`, decisão da Clínica `ROGPLABS-20261207-Q10`. A alteração permite configurar o UUID renovado de produção, com validação exata no catálogo e proteção contra reuso em stage. Dois contratos focados validaram a troca e o isolamento. A matriz registra a evidência de oferta, cobrança, Instagram e disponibilidade dos serviços. O próximo passo operacional é restaurar o Listmonk e confirmar os UUIDs nos respectivos ambientes.

O candidato da newsletter live está na worktree `labs-listmonk-live`. O catálogo público confirmou o UUID da lista editorial e a autorização da credencial de envio deve ser restrita à lista 6. A prova real depende dessa credencial e do gate de release. O teste local cobre o disparo individual e a prevenção de repetição com o provedor simulado.

# rogpLabs launch acceptance

Baseline `6f612bd6fed78241ce67c3b44abe603bcdd547ef` on `origin/main`. Profile [rogpLabs r6, YouTube r4](../profile-pointer.json). Launch remains gated on staging, rollback and Rodolfo’s review.

| Check | Status | Evidence and next action |
| --- | --- | --- |
| Live site and profile | Verified | The live homepage, health endpoint and sitemap returned HTTP 200. Profile commit and version resolved in the read-only checkout. |
| YouTube identity and site CTAs | Reproduced and fixed in branch | The live home used `@rodolfog.peixoto`, which returned 404. The other personal candidate `@rodolfogpeixoto` also returned 404. YouTube’s public HTML for `@rogpLabs` and the registered channel ID resolves to title **rogpLabs** and ID `UCIZEqdzCZVFv5SCtVc78gJA`. Home, episode fallback and footer now share the verified channel URL. The fallback says it opens the channel. |
| Links and assets | Public read checks passed | Built public HTTPS link destinations resolved after redirects with the recorded YouTube defect and the intentional 404 page. Discussions returned 200. The logged-out GitHub issue entry redirects to sign-in. Live favicon and 1200×630 social PNG matched the checked-in SHA-256 values. Live mailbox delivery and authenticated issue creation remain unverified. |
| Node staging HTTP | Passed | The built preview returned three verified YouTube CTAs, the matching social image, a genuine 404 and HTTP 202 from the newsletter fixture. |
| Build and contract suite | Passed | `pnpm run check:all` at `96f8acb` passed seven contracts, Astro checks and the 16-page site build and verifier. The contracts use test upstreams for CRM, signed events, idempotency and newsletter isolation. |
| Chromium staging | Passed | `scripts/e2e.mjs` passed nine widths from 320 to 1440 px, consent/refusal/revocation, contact intake and privacy, radar filter, storage-denied behavior, 404 and SEO. 19 analytics events, zero console errors and zero axe WCAG A/AA violations on contact. |
| Mobile keyboard and contrast | Passed after fix | At 390 px, Tab and Enter opened the skip target, mobile menu and Radar filter. The home label originally measured 2.5:1. The existing inverse label style gives 8.57:1 and the home axe rerun reported zero violations. The browser opened the expected channel and GitHub issue preview URLs with navigation intercepted, and confirmed the newsletter fixture response. YouTube’s public identity and GitHub’s sign-in redirect were checked independently. |
| Release verifier | Fixed | The baseline smoke check failed on a stale literal URL assertion. The verifier now recognizes the default Listmonk base and relative subscription endpoint, which the runtime assembles separately. |
| Newsletter | Provider blocked | The public Listmonk form omits the configured Labs list. The service fails closed in this state. Recover the intended list and run an authorized double opt-in test before release. |
| Brand and editorial | Located | [Source-based method and Studio workflow](../editorial/WORKFLOW.md). The homepage’s main CTA opens the Radar. The header offers the briefing, and the homepage links to Discussions for open participation. The approved future site direction makes free community the primary CTA. |
| Editorial pilot | Draft for review | [O link abriu. Era o canal certo?](../editorial/pilot-channel-link.md), based on the reproduced defect and staged HTTP proof. |
| Studio manifests | Package blocked | Read-only check of the T01 package at Studio `6491ea12` rejected three absent authorship evidence files and an expired review. The historical Labs Shorts batch has 32 distinct slots and all bridge descriptions match their related-video IDs. This checks file consistency. Studio delivery and link persistence require an authorized Studio check. T11 checkpoint `7f68379` records MP4 QA failure and unfinished package links. |
| Release and rollback | Gated | Docker socket access is denied to this workspace user. The deploy and promotion scripts reserve production deployment, and the previous rollback image is documented in [measurement release](../medicao.md). Confirm the real staging image, upstream connectivity, rollback and product review before promotion. |
| Trial or purchasing | Outside this release | Scope contains the existing site and editorial preview. |

Workspace evidence is in `.launch-local/stage-final.log` and `.launch-local/artifacts/`. Staging is the built Astro site on the real Node app with loopback-only binding and temporary data. The newsletter upstream is a fixture. The browser contact journey proves local intake; the contract suite covers simulated upstream delivery.

Public endpoints checked on 2026-12-10. [Live site](https://rogplabs.rogpe.tech/) · [YouTube handle](https://www.youtube.com/@rogpLabs) · [YouTube channel ID](https://www.youtube.com/channel/UCIZEqdzCZVFv5SCtVc78gJA) · [Discussions](https://github.com/rogpetechorg/rogplabs/discussions)

## Continuity item 3 · 2026-12-11

| Check | Status | Evidence and next action |
| --- | --- | --- |
| Offer and community | Preview | Profile decisions `ROGPLABS-20261207-Q09`, `Q10` and `Q13`. Home prioritizes participation and links the existing free discussion surface. The Clinic has its own page with the approved pilot format, conditional availability and a contact CTA. |
| Private intake | Local | Native name, email and phone validation, separate reply permissions and a persisted receipt. Twenty receives only the authorized reply details using its existing fields. Confirm destination validation on the authorized staging tenant, including WhatsApp-only records. |
| Listmonk | External blocker | Both the public subscription form and `GET /api/public/lists` omit the existing Labs UUID. Staging refuses the production UUID and requires its own configuration. Provider confirmation, address-level deduplication, resend, revocation and unsubscribe await the authorized staging list and mailbox. Local receipt tests cover repeated requests and ambiguous upstream responses without repeating the effect. |
| Attribution and activation | Partial | Source and medium are allowlisted and retained in the tab after measurement consent. Contact receipt is locally observable. Gateway delivery, confirmed opt-in and downstream activation await destination access. |
| Deployment | External blocker | Docker still denies socket access. No authorized staging Listmonk list, test mailbox, Twenty tenant or gateway receipt has been supplied in this execution. Deploy and rollback remain gated. |

Workspace result for item 3 is in `.launch-local/continuity-final.log`. Nine contracts and the 17-page build passed. Chromium passed nine widths, keyboard navigation, the phone format check, the persisted contact and newsletter fixture receipts, and consented UTM attribution across navigation. Home and contact reported zero axe A/AA violations. Chromium logged zero page errors. The test excluded the submitted phone, free-text values and raw campaign string from telemetry.

## QA-7 · 2026-12-11

The QA-7 authorized mailbox is available for a single confirmation after the staging list and send history are verified. The public Listmonk API returned three active lists and zero Labs matches. Neither candidate staging hostname presented a trusted TLS certificate, and this workspace exposed no authenticated Listmonk administration or mailbox search. The Gmail connector search did not return results because the call failed. No upstream subscription request was sent.

The backend now checks the exact configured UUID in Listmonk’s public lists API. Receipts are scoped to the origin, provider base and list UUID. An old or mismatched receipt remains unresolved and cannot trigger another POST with the same key. Resume once the Labs staging list, double opt-in settings and prior send history can be verified.

## Integrações do redesign · 2026-12-16

| Frente | Evidência | Próxima condição |
| --- | --- | --- |
| Newsletter | Rodolfo indicou **rogpLabs — Caderno de protótipos** para produção. O relato de retomada confirma a lista 4 pública com duplo opt-in em stage e registra falha de resolução de `db` após essa consulta. O banco e o UUID da lista de stage ainda pendem de nova verificação. A API pública de produção retornou 404 e o endpoint oficial do Dokploy e seu conector retornaram 502. | Recuperar a consulta de stage e obter do Listmonk o UUID da lista de produção pelo nome aprovado. Configurar `NEWSLETTER_PRODUCTION_LIST_UUID` apenas com esse UUID. |
| Pagamento | O perfil rogpLabs r7 aprova o piloto da Clínica de Agentes de IA por R$ 149, 45 minutos e cinco vagas. Os preços de kits e workshops seguem como hipóteses. O brief da biblioteca aponta o Asaas e a integração do rogpGames como referência técnica. O registro do rogpGames menciona uma liquidação histórica no Sandbox, com autenticação atual pendente naquele registro. | Confirmar abertura e condições comerciais da Clínica, entrega e conta Asaas de homologação do Labs antes de integrar o checkout. |
| Instagram | O hub registra YouTube como canal próprio e a busca pública pelo nome da marca no Instagram não confirmou um perfil próprio. | Obter o URL do perfil ou o identificador da conta profissional acompanhado de confirmação de titularidade. |

Em nova consulta, o conector Dokploy respondeu com saúde normal e identificou os composes oficiais de produção e homologação. O catálogo público de produção respondeu HTTP 200 com a lista padrão e duas listas de Vereda, sem lista Labs. O host oficial de homologação, `stage.listmonk.rogpe.tech`, respondeu HTTP 400 na consulta de listas. A decisão de oferta `ROGPLABS-20261207-Q10` aprova o piloto e seu preço. O brief da loja define o Asaas como destino técnico. Os registros consultados não documentam autorização para executar uma operação Sandbox da Clínica.

Na retomada, o catálogo oficial de homologação voltou a responder HTTP 200 e mostrou `rogpLabs / stage` com UUID `cad0f6ec-12eb-42d8-af6e-03eb96270a27`. A confirmação no Mailpit foi comprovada na execução relatada por Rodolfo. O catálogo de produção ainda não mostra **rogpLabs — Caderno de protótipos**.

Rodolfo autorizou preparar e comprovar em Sandbox a oferta registrada da Clínica. O insumo pendente é a identificação da conta ou subconta Asaas Sandbox do rogpLabs e a referência da credencial dessa conta no cofre ou ambiente de homologação. O primeiro check autenticado deve conferir a conta no endpoint Sandbox oficial antes de criar a operação de teste. A evidência de checkout deve conter a referência da cobrança e sua confirmação no Sandbox.

## Lista editorial live · 2026-12-16

O catálogo público confirma **rogpLabs — Caderno de protótipos**, UUID `347d53d1-7a7e-4f46-9f11-ae8db196a5d2`. Rodolfo conferiu ID 6, visibilidade pública e duplo opt-in. O candidato usa esse UUID e exige uma conta de API restrita à lista 6 para disparar a confirmação individual após a criação inédita e pendente. A flag global permanece desligada para preservar o fluxo atual do Games. A confirmação de produção está condicionada à credencial exclusiva do Labs e à comprovação do envio no candidato. Acesso à lista pública prova roteamento, e o teste local com provedor simulado cobre escopo excessivo, ausência de credencial, repetição do recibo e e-mail já cadastrado.

O Postiz de produção, na organização ROGPE, confirmou o Instagram `rogplabs` como um perfil ativo da marca em 16/12. O candidato inclui o link no rodapé. A URL pública foi localizada pelo registro de conta do Postiz. [Instagram rogpLabs](https://www.instagram.com/rogplabs/)

A credencial exclusiva da lista 6 foi validada em leitura. O catálogo autenticado retornou apenas a lista editorial ativa, pública e com duplo opt-in. As listas 1 e 2 retornaram 403. A pré-verificação do candidato passou usando somente GET.

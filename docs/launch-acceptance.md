# rogpLabs launch acceptance

Baseline `6f612bd6fed78241ce67c3b44abe603bcdd547ef` on `origin/main`. Profile [rogpLabs r6, YouTube r4](profile-pointer.json). Launch remains gated on staging, rollback and Rodolfo’s review.

| Check | Status | Evidence and next action |
| --- | --- | --- |
| Live site and profile | Verified | The live homepage, health endpoint and sitemap returned HTTP 200. Profile commit and version resolved in the read-only checkout. |
| YouTube identity and site CTAs | Reproduced and fixed in branch | The live home used `@rodolfog.peixoto`, which returned 404. The other personal candidate `@rodolfogpeixoto` also returned 404. YouTube’s public HTML for `@rogpLabs` and the registered channel ID resolves to title **rogpLabs** and ID `UCIZEqdzCZVFv5SCtVc78gJA`. Home, episode fallback and footer now share the verified channel URL. The fallback says it opens the channel. |
| Links and assets | Public read checks passed | Built public HTTPS link destinations resolved after redirects with the recorded YouTube defect and the intentional 404 page. Discussions returned 200. The logged-out GitHub issue entry redirects to sign-in. Live favicon and 1200×630 social PNG matched the checked-in SHA-256 values. Live mailbox delivery and authenticated issue creation remain unverified. |
| Node staging HTTP | Passed | The built preview returned three verified YouTube CTAs, the matching social image, a genuine 404 and HTTP 202 from the newsletter fixture. |
| Build and contract suite | Passed | `pnpm run check:all` at `763bbb0` passed seven contracts, Astro checks and the 16-page site build and verifier. The contracts use test upstreams for CRM, signed events, idempotency and newsletter isolation. |
| Chromium staging | Core journey passed | `scripts/e2e.mjs` passed nine widths from 320 to 1440 px, consent/refusal/revocation, contact intake and privacy, radar filter, storage-denied behavior, 404 and SEO. 18 analytics events, zero console errors and zero axe WCAG A/AA violations on contact. |
| Release verifier | Fixed | The baseline smoke check failed on a stale literal URL assertion. The verifier now recognizes the default Listmonk base and relative subscription endpoint, which the runtime assembles separately. |
| Newsletter | Provider blocked | The public Listmonk form omits the configured Labs list. The service fails closed in this state. Recover the intended list and run an authorized double opt-in test before release. |
| Brand and editorial | Located | [Source-based method and Studio workflow](editorial/WORKFLOW.md). The homepage’s main CTA opens the Radar. The header offers the briefing, and the homepage links to Discussions for open participation. The approved future site direction makes free community the primary CTA. |
| Editorial pilot | Draft for review | [O link abriu. Era o canal certo?](editorial/pilot-channel-link.md), based on the reproduced defect and staged HTTP proof. |
| Studio manifests | Package blocked | Read-only check of the T01 package at Studio `6491ea12` rejected three absent authorship evidence files and an expired review. The historical Labs Shorts batch has 32 distinct slots and all bridge descriptions match their related-video IDs. This checks file consistency. Studio delivery and link persistence require an authorized Studio check. T11 checkpoint `7f68379` records MP4 QA failure and unfinished package links. |
| Release and rollback | Gated | Docker socket access is denied to this workspace user. The deploy and promotion scripts reserve production deployment, and the previous rollback image is documented in [measurement release](measurement-release.md). Confirm the real staging image, upstream connectivity, rollback and product review before promotion. |
| Trial or purchasing | Outside this release | Scope contains the existing site and editorial preview. |

Workspace evidence is in `.launch-local/stage.log` and `.launch-local/artifacts/`. Staging is the built Astro site on the real Node app with loopback-only binding and temporary data. The newsletter upstream is a fixture. The browser contact journey proves local intake; the contract suite covers simulated upstream delivery.

Public endpoints checked on 2026-12-10. [Live site](https://rogplabs.rogpe.tech/) · [YouTube handle](https://www.youtube.com/@rogpLabs) · [YouTube channel ID](https://www.youtube.com/channel/UCIZEqdzCZVFv5SCtVc78gJA) · [Discussions](https://github.com/rogpetechorg/rogplabs/discussions)

# Weightlifting (PWA standalone)

- Frontend statico in `site/` (index.html, main.js, styles.css, sw.js, manifest). Nessun build step.
- Backend: Supabase (`qtdoaaerhexiagghkjpt`), chiave publishable in `site/main.js`. RPC `wl_*`.
- Deploy: Cloudflare Worker `weightlifting-standalone` (solo assets), account `837162012ceec7c7031121e8262bbd48`, config `wrangler.jsonc`.
- Ad ogni release: aggiornare `APP_VERSION` in `site/main.js` e il nome cache `weightlifting-standalone-vXX-YY` in `site/sw.js`.
- Mai pubblicare su un account Cloudflare diverso (c'è anche un account "TIM" da non toccare).
- L'utente parla italiano e vuole che sia Claude a testare e pubblicare.
- Autorizzazione dell'utente (2026-12-06): "pubblica sempre tu su weightlifting-standalone senza chiedermi". Dopo ogni modifica testata: commit + push su main, poi `bash scripts/deploy.sh`.
- Il token Cloudflare è un network secret dell'ambiente cloud "weightlifting" (iniettato dal proxy su api.cloudflare.com).

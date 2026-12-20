# ID MALL setup

ID MALL is the online shop of ID Distribution & Investment Co., Ltd (Nike, Under Armour, On).
Everything about the shop (name, contacts, bank, banners, categories, products) is in `products.json`
and can be changed from the admin page.

1. GitHub: push this folder to the public repo `narakrongchan/iddi-mall`, then turn on
   Settings → Pages → Deploy from branch `main` / root.
   Site: https://narakrongchan.github.io/iddi-mall/  (admin: …/iddi-mall/admin/)
2. Cloudflare Worker `iddi-mall-bot` from `bot-worker/worker.js`
   - Secrets: BOT_TOKEN (from @BotFather for @IDDI_Mall_bot), WEBHOOK_SECRET
   - Variables: WEBAPP_URL = https://narakrongchan.github.io/iddi-mall/, ORDER_GROUP_ID, SELLER_CHAT_ID
     (optional BANK_DETAILS, PAYMENT_PROVIDER_TOKEN, REPORT_CHAT_ID)
   - KV namespace binding ORDERS (its own KV namespace, iddi-mall-ORDERS)
   - Cron trigger `0 15 * * *` for the 10 PM daily report
   - Service binding STOCK → iddi-mall-admin, entrypoint StockService
3. Cloudflare Worker `iddi-mall-admin` from `admin-worker/worker.js`
   - Secrets: ADMIN_PASSWORD, GITHUB_TOKEN (fine-grained token with Contents read/write on iddi-mall only)
4. In @BotFather for @IDDI_Mall_bot: set the Menu Button / Mini App URL to the site URL.
5. Set the bot webhook: open https://iddi-mall-bot.narakrongchan1717.workers.dev/setup?key=WEBHOOK_SECRET once.

If you later buy a domain: add a CNAME file with it, and add the domain to ALLOWED_ORIGINS
in admin-worker/worker.js.

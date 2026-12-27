# Publish Twiggy Genie on Vercel

This version uses Node.js 24, Vercel Functions and Postgres. You need a GitHub account, Vercel account and a Postgres connection. No AI key is required.

## 1. Put the code on GitHub

1. Download **Twiggy-Genie-Vercel.zip** and extract it using **Extract All** on Windows or by double-clicking on macOS.
2. Go to [Create a repository](https://github.com/new). Name it **twiggy-genie**, choose **Public** for the hackathon, and leave the initialization options unchecked.
3. In the empty repository, click **uploading an existing file**. Drag the contents of the extracted folder into GitHub. Keep the subfolders intact. Click **Commit changes**.
4. Check that **package.json**, **vercel.json**, **api/**, **scripts/**, **data/** and **web/** are visible on the first page of the repository. Uploading just the ZIP will not work. Never upload passwords, .env files, database URLs or node_modules.

## 2. Create a database

1. Sign in to [Neon](https://console.neon.tech/) and create a PostgreSQL project. Use a dedicated database. Pick a region near your Vercel function if possible.
2. Choose **Connect** and copy the pooled connection string. Keep the full string including its TLS parameters. Treat it like a password.

You can also connect Neon from Vercel's Marketplace. If you use that route, verify that the integration sets **DATABASE_URL** for Production and redeploy after connecting.

## 3. Deploy

1. Open [Vercel New Project](https://vercel.com/new), select your GitHub repository and click **Import**.
2. Use the directory containing package.json as the root. Choose **Other** if asked about the framework. Leave build and output overrides off. The included configuration runs npm run build, serves dist/ and routes /api/*, /mcp and /health to one Node.js function.
3. Expand **Environment Variables**. Add **DATABASE_URL** with the Neon connection string from step 2. Include Production. Keep the value private.
4. Click **Deploy**. The app creates its own twiggy_* tables on the first API request. No manual SQL or dataset import is needed.

## 4. Verify before submitting

- Visit the production URL with **/health** appended. Expect `{"ok":true}`. A 503 about DATABASE_URL means you must set the variable and redeploy.
- Try “Order something spicy under ₹300 in 30 minutes, no peanuts.” Check the tool trace and review the cart. No order is placed until you agree.
- Open the production URL in a private window. The judges need a publicly reachable production domain without a Vercel sign-in wall. The MCP server itself always requires a Twiggy bearer token.
- Submit the GitHub repository URL, production URL and production URL followed by **/mcp**. A GET on /mcp in a browser is not a valid MCP test. See [README](README.md) for the POST /api/eval/token and MCP Inspector commands.

For local tests use a separate Postgres database. Test accounts and orders are written to it. The web app is a demo and does not send real orders or collect payments.

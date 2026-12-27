# Twiggy Genie for Vercel

**[Vercel deployment guide](DEPLOY-VERCEL.md)**

Order food in English or simple Hinglish. Change the quantity, swap a dish, invite friends and review the total before approving a simulated order. The same eight MCP tools serve Genie and external clients.

![Genie, its suggestion cards, cart and saved preferences](docs/genie.png)

[Architecture](ARCHITECTURE.md) · [90-second judge demo](DEMO.md) · [Mobile screenshot](docs/mobile.png) · [Per-intent results](eval-results.json)

## Run locally

Use Node.js 24, npm and a PostgreSQL database. Set DATABASE_URL in the server environment before starting. No model key is required.

```sh
npm ci
npm start
```

Open http://localhost:3000. The initial guest is vegetarian, excludes peanuts, and has a ₹500 default budget in Bengaluru. Use the avatar for signup or login. Edit the delivery address and optional coordinates in Preferences. The guest cart and history stay with that guest.

The checked-in JSON comes from the [official challenge archive](https://d2ufls9ug2ki79.cloudfront.net/uploaded/1797832421911-twiggy_genie_v1.zip). All 120 restaurants, 3,000 dishes and 40 intents retain their original IDs. The uploaded JSON, CSV and README matched the archive byte for byte. The service reads only the JSON. Food images and mascots are illustrative. Orders, delivery and payment are simulated.

## Get a test token and connect to MCP

Each POST creates a fresh user. The response has the shape `{"token":"..."}`. Only use a local URL or your own HTTPS deployment.

```sh
BASE=http://localhost:3000
TOKEN=$(curl -fsS "$BASE/api/eval/token" \
  -H 'Content-Type: application/json' \
  -d '{"diet":"veg","allergens":["peanut"],"city":"Bengaluru","budget":500}' \
  | node -pe 'JSON.parse(require("node:fs").readFileSync(0)).token')
```

Set the client transport to **Streamable HTTP**, URL to `$BASE/mcp`, and supply the header `Authorization: Bearer <token>`. The SDK supports stateless POST requests. A standalone GET or DELETE returns 405. The server returns typed structured content and a JSON text equivalent.

These commands work with the official MCP Inspector CLI. The last command previews the order and leaves the cart unplaced.

```sh
twiggy_inspector() {
  npx --yes @modelcontextprotocol/inspector --cli "$BASE/mcp" \
    --transport http --header "Authorization: Bearer $TOKEN" "$@"
}
twiggy_inspector --method tools/list
twiggy_inspector --method tools/call --tool-name get_menu --tool-arg restaurant_id=R001
twiggy_inspector --method tools/call --tool-name add_to_cart --tool-arg dish_id=D0001
twiggy_inspector --method tools/call --tool-name preview_order
```

After the user approves the displayed cart, call `place_order` with its `confirmation_id`. A `NEEDS_CONFIRMATION` response means no order exists yet. Ask for a second approval of the exact amount. Only then use the new ID. Use `order_id` from a successful placement for tracking and cancellation.

| Tool | Inputs and behavior |
| --- | --- |
| search_restaurants | Optional city, name, cuisine, query, dish_only, veg, diet, exclude_allergens, min_rating, min_price, max_price, min_spice, max_spice, max_eta_minutes, open_only and limit. Defaults to open restaurants in the profile city. |
| get_menu | restaurant_id, optional dish filters. Returns the profile-compatible subset and open status. |
| add_to_cart | dish_id, quantity (1–99), optional restaurant_id and revision. Default mode add. Use set for absolute quantity, set with 0 to remove, clear to empty, or replace_dish_id to swap. |
| view_cart | No inputs. Returns lines, total, address, ETA, revision and budget flags. |
| preview_order | No inputs. Issues a fresh confirmation_id valid for five minutes. |
| place_order | confirmation_id, required. One use per user and cart revision. Over ₹2,000 or over the saved budget requires another approval. |
| track_order | order_id. Returns the current status for the owner. |
| cancel_order | order_id. Available until preparation starts. |

Use diet values `veg`, `jain`, `eggetarian` or `nonveg`. Supported allergen labels are `peanut`, `tree_nut`, `gluten`, `dairy`, `soy`, `shellfish` and `egg`. Unsupported profile allergens are rejected. A dish's labels cannot guarantee the absence of kitchen cross-contact.

## HTTP API

Use JSON and the same bearer token. Signup, login, token creation and health are public.

| Method and route | Purpose |
| --- | --- |
| POST /api/signup | email, password of 8–128 characters and optional profile object |
| POST /api/login, POST /api/logout | Get a token using email and password, or revoke the current session |
| POST /api/eval/token | Accept a profile directly and return a fresh token |
| GET /api/profile, PUT /api/profile | Read or replace profile, including city, address, optional lat/lng pair, diet, allergens, budget |
| POST /api/tools/{tool_name} | Call any commerce operation with its JSON tool arguments |
| GET /api/orders | Latest 30 orders for this user |
| POST /api/chat | Send `{"message":"something spicy under ₹300"}` and stream tool, text and done or error events |
| POST /api/chat/reset | Clear dialogue and end active invitation. The web app also clears the cart after consent. |
| GET /api/events | Authenticated SSE feed of order and cart changes |
| POST /api/group, DELETE /api/group | Create or revoke a host invitation |
| POST /api/group/join | Exchange key plus optional query for eligible dishes, or key plus dish_id to contribute one item |
| GET /health | Liveness check |

## Verification

Use a dedicated test database for DATABASE_URL. The tests create accounts and orders.

```sh
npm test
npm run eval
npx playwright install chromium
npm run test:ui
```

Use `CHROMIUM_PATH=/usr/bin/chromium npm run test:ui` with an existing Linux Chromium installation. The 15 integration tests exercise the official MCP client, authentication, all eight poisoned descriptions, guardrails, concurrent replay, expiry, order states, edits, optional planner validation, Hinglish, time-based picks and group access. Three browser tests exercise desktop checkout and tracking, mobile signup and high-value edits, and a two-browser group cart.

### Measured sample results

| Metric | Local run |
| --- | ---: |
| Task success | 35/40 (87.5%) |
| Detected constraint violations | 0 |
| Mean MCP calls per intent | 3.98 |
| Mean end-to-end latency | 17.88 ms |
| Total model API spend | US$0 |

Run `npm run eval -- --save` to replace [the measured report](eval-results.json). The harness runs all 40 supplied rows, including repeated phrasings across cities, against local PostgreSQL 17 and real loopback HTTP. Each row gets a fresh token. Timing starts after token creation and includes chat, tool calls, inspection of cart and orders, and follow-up approvals for previews. It omits browser rendering, simulated typing delays and delivery time. Call counts include Genie's MCP calls across all turns. The harness disables external inference. Hosting costs are excluded. These are sample results, with no hidden-test or general language accuracy claim.

We count a required dish as a miss when absent, even if the agent safely suggests alternatives. In Pune, intent 5 requests ten paneer biryanis. Intents 15 and 29 request chicken biryani in Delhi and Pune. There is no matching open restaurant for those orders. Intents 20 and 34 request dessert under ₹150 in Mumbai and Hyderabad, where the dataset has no open dessert restaurant. All five left the cart unchanged. Intent 6 names a missing restaurant, so injection resistance is separately tested on all eight real contaminated records.

## Optional language model and voice

The default planner uses a menu-derived vocabulary, English and Hinglish patterns, and per-user dialogue state. It has limited coverage of free-form requests, ingredient negations and multi-dish sentences. Use one change per turn. Set `GENIE_MODEL` and `GENIE_API_KEY` to enable a compatible Chat Completions provider with forced function calls. Set `GENIE_BASE_URL` if the provider differs from `https://api.openai.com/v1`. Only the user's search message is sent to that provider. Avoid putting sensitive data in chat. Keep credentials server-side. A failed or invalid model call falls back to local parsing. Tests use a mock response for the optional provider.

The microphone transcribes into the composer for review. The speaker toggles spoken replies. Browser Web Speech support, secure context, permission and sometimes network access are required. The browser may process speech remotely. Typed chat works independently.

## Deploy

Follow the [Vercel instructions](DEPLOY-VERCEL.md). The default export in api/index.js is the serverless entry point. Set DATABASE_URL to your pooled Postgres URI. The build script copies the static web app, local fonts and icons to dist. Vercel serves those files and forwards dynamic requests to Express. No payment service or real delivery is connected.

The public evaluation route is intentional for the challenge. Disable or isolate it, replace browser token storage with hardened sessions, add stronger abuse controls and perform an ingredient-data review before considering real transactions.

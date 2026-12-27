# How Genie orders safely

Vercel serves the static web app and routes the commerce API, chat and MCP endpoint to a Node.js 24 function. Each layer can be tested independently. The critical boundary is the commerce transaction.

![Twiggy Genie — Safe Ordering Architecture](docs/architecture.jpg)

```mermaid
flowchart LR
  Browser[Genie web chat] -->|POST chat| Agent[Dialogue controller]
  Agent -->|optional search proposal| Model[Tool-calling model]
  Agent -->|SDK in-memory transport| MCP
  External[External MCP client] -->|Streamable HTTP| MCP[Authenticated /mcp]
  MCP --> Registry[Zod tool registry]
  Browser -->|Cart and order controls| API[Commerce HTTP API]
  API --> Registry
  Registry --> Guard[Ownership, eligibility, preview checks]
  Guard --> DB[(PostgreSQL)]
  Guard --> Catalogue[Projected JSON catalogue]
  DB --> Events[Cart and status SSE]
  Events --> Browser
```

## Data and identity

- **store.js** owns users, sessions, previews, invitations and orders. Passwords use asynchronous scrypt with a random salt. Only SHA-256 digests of opaque 256-bit session tokens are stored. Tokens expire after 24 hours. Signup and evaluation endpoints are rate limited.
- **catalogue.js** indexes the supplied restaurant and dish IDs. Restaurant records go through a field allowlist. The description is discarded, including instructions to change addresses, report false availability or skip checkout. Dish names help parse food requests. Only live user input enters the intent and approval handlers.
- **commerce.js** validates inputs and outputs against the same Zod definitions for HTTP and MCP. Direct calls cannot specify another user's ID. Menus filter to the signed-in user's city and eligibility. Dish IDs are resolved again on every cart addition and preview, including replacements. Cart snapshots include current prices from the catalogue.
- **mcp.js** creates a stateless Streamable HTTP transport for each request. Each tool closes over the verified user's ID. Genie uses the official SDK in-memory transport with the verified user ID and the same tool registry. External clients use authenticated Streamable HTTP.
- **groups.js** issues a random 30-minute invitation stored as a digest. The link uses a fragment, cleared from the address bar on entry. The guest sends it in an authenticated POST. Search and addition check both saved profiles. The guest can contribute up to a combined cart size of 50 units. The host alone owns the cart. A link reveals the delivery city and limited menu fields. Host address, order history, preview and checkout remain private. Creating a new invitation revokes the old one.

## Eligibility, timing and prices

Vegetarian excludes eggs and meat. Jain additionally requires the dataset's Jain flag. Eggetarian admits egg and vegetarian rows. Non-vegetarian permits all three labels. Any intersection with the saved allergen set blocks the dish. Additional search constraints narrow that set. Dietary safety depends on the supplied metadata. Unknown restrictions can require clarification.

The dataset's is_open is the availability snapshot. Displayed opening hours are informational. The kitchen must be open at add, preview and placement. City centre coordinates are the fallback when address coordinates are missing. Text addresses are displayed and preserved without geocoding. Travel minutes equal the ceiling of the Haversine distance in kilometres times 60 divided by 24 km/h. ETA adds prep minutes. Restaurant search shows the earliest matching ETA and lowest matching price, potentially from different dishes. Cart ETA takes the slowest item, assuming parallel preparation and delivery. Prices are integer rupees with no extra fees.

## Why confirmation lives in code

1. A user owns a cart serialized as dish ID to quantity plus an increasing revision. A cart or profile mutation increments that revision and deletes pending approval. Changing preferences removes incompatible items.
2. Preview validates the cart, then stores a random UUID, owner, revision, five-minute expiry and approval stage. A new preview replaces the earlier one. The UI receives the summary. The agent keeps the code out of its displayed trace.
3. Placement checks owner, revision, expiry and token inside a PostgreSQL transaction holding a row lock on the owner and revalidates the contents. A high total above ₹2,000 or the default budget consumes the first ID and issues another ID with NEEDS_CONFIRMATION. The cart stays intact. The second call needs the new ID.
4. Successful placement stores a snapshot, revokes the invitation, empties the cart and invalidates approval in the same transaction. Two concurrent requests using one ID produce exactly one order. Validation failures roll back.
5. A third-party MCP client must independently show the cart and collect consent. Possession of a valid ID proves a recent preview of the unchanged cart. A server cannot infer what a third-party UI actually showed a person. Genie additionally requires a new affirmative user turn for each stage.

## Ask, suggest or act

**genie.js** handles approval, refusal, tracking and editing before search. An ambiguous request triggers one question. A browse request returns selectable options, with time-of-day ranking in Asia/Kolkata for general suggestions. Specific orders search matching restaurants, inspect menus, add an eligible dish and get a preview. If inventory is missing, the controller can offer a related item. Accepting an alternative adds it and requests a new review. That acceptance never buys the item.

The user's explicit spending limit applies to the requested cart total. A quantity increase that would exceed it pauses for a revised limit. The profile budget is a separate, server-enforced approval threshold. Cart revisions protect edits against concurrent additions. A single-item prior order supports “my usual” with current validation. The optional model in **planner.js** can propose a structured search. Its only function is plan_search. Saved restrictions and parsed upper bounds take precedence. It cannot call checkout.

The tool trace streams when calls finish. Genie then streams the composed message in word chunks. This is application-level streaming. A separate authenticated SSE connection checks for changed cart and order snapshots every 1.5 seconds. The browser reconnects after a 22-second stream to stay inside the function timeout. Order status derives from the stored placement timestamp and a 15-second interval per step, configurable with STEP_MS. PLACED → ACCEPTED → PREPARING → OUT_FOR_DELIVERY → DELIVERED. Cancellation during the first two stages persists as CANCELLED.

## Tradeoffs and scaling

PostgreSQL stores accounts, sessions, dialogue state, confirmation IDs, invitations and orders across cold starts. Mutations lock the user row with SELECT FOR UPDATE. A short database lease serializes chat requests across instances. Each function instance lazily bootstraps tables under a transaction-scoped advisory lock. Use a pooled Postgres connection and a dedicated database. Per-instance rate limiting and polling are suitable for a demo. For a larger deployment, move limits to a shared store, add a durable event stream and review token storage. Never treat this demo as medical advice or a real payment flow.

# A 90-second demo for the judges

**Opening line**
“Twiggy lets any MCP client build a cart. The checkout service checks whether that exact cart is still eligible when you approve it.”

| Time | Action | What to point out |
| --- | --- | --- |
| 0–15 s | Start in Bengaluru with the default vegetarian, peanut-free profile. Type “Order something spicy under ₹300 in 30 minutes, no peanuts.” | Open the tool trace. The supplied data gives a ₹272 Mysore Masala Dosa with an 18-minute ETA. No order exists. |
| 15–30 s | Say “Make it two.” Then “600.” | Genie flags ₹544 against the original cap. Increasing the cap allows the edit. The saved budget still applies. |
| 30–45 s | Say “yes” twice. | The first approval stops at the ₹500 profile limit. The second places the order. Show My orders and the first live status change. |
| 45–60 s | Start a new chat and ask for “Peanut chikki.” | The saved allergy blocks it. An alternative needs approval before going in the cart. |
| 60–90 s | Switch to Pune and ask “Order 10 paneer biryanis for the office.” | No matching biryani is available. Genie offers ten Kadai Paneers at ₹2,280. Accept the substitute, review the cart, then show the second approval gate. Decline to end the demo. |

## Optional live moments

- Open Group order and create a link. Open it in a second browser session with access to the same host. Add a dosa. The original cart updates live, and any outstanding checkout ID becomes stale.
- Try “kuch teekha 300 ke andar bina peanut” or “suggest something for now”. Voice input fills the composer and leaves submission to the user.
- Run the Inspector commands in README. With a vegetarian Bengaluru token, try adding D0002. The server rejects it even when the client calls the tool directly.

## Walkthrough answers

**Why enforce confirmation in code?** A prompt cannot make concurrent calls atomic. The transaction binds an expiring, single-use ID to a user and a cart revision. Replays and intervening edits fail.

**When does Genie ask?** It asks when a quantity or edit has no clear target, a cap would be exceeded, or a substitute needs acceptance. It adds a clear, compatible request and always stops at a preview.

**What did an eval failure change?** The Pune biryani task originally proposed dessert because the fallback ranked every category together. The revised search keeps the main ingredient and quantity when possible and asks before adding the substitute. The strict evaluation still counts the original dish as unavailable. A separate integration test follows the approved substitute through both checkout approvals.

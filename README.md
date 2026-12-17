# Review Replay

Review Replay suggests labels for support tickets. A reviewer can save a correction under the current labeling guideline. On the next ticket, the app checks for earlier rulings with the same case condition and guideline version, then shows the ruling behind its suggestion.

## Run it

Install Node.js 22 or newer. From this folder, run:

```powershell
npm start
```

Open http://127.0.0.1:4173. Sample mode runs without an account. It uses fictional tickets and stores rulings in memory until the server stops.

For Hindsight Cloud or a running self-hosted Hindsight server, use the settings in `.env.example` as a reference. Set `MEMORY_MODE=hindsight`, set `HINDSIGHT_URL` to the server's base URL, and choose a dedicated bank under `HINDSIGHT_BANK`. Cloud requires `HINDSIGHT_API_KEY` in the server's environment. Keep the key out of source control. The app listens on localhost.

## Demo

1. Review **T-104** under **v1**. It suggests **Cancellation**.
2. Open **T-097**, choose **Use example ruling**, and save. The ruling says a charge after confirmed cancellation belongs under **Billing dispute**.
3. Choose **New session**, then review **T-104** again. The suggestion changes to **Billing dispute**, with **T-097** cited on screen.
4. Review the same ticket under **v2**. It asks for a review because the earlier ruling belongs to v1. **T-118** also asks for review because cancellation was never confirmed.

**Start fresh demo** opens an empty ruling scope. Previously saved rulings stay in their original scope. Use **New session** to show that another session can reuse them.

## How the recommendation works

The app sends reviewer rulings to Hindsight using [retain](https://docs.hindsight.ai/api-reference/retain-memories/). It attaches the approved label, reason, and ticket ID as metadata. [Recall](https://docs.hindsight.ai/api-reference/recall-memories/) uses strict tags for the demo scope, guideline version, and case condition. The app checks the tags and metadata again before applying a label. If applicable rulings disagree, it sends the ticket for review.

The three sample tickets include their account facts and case conditions. The baseline label is fixed so the demo isolates the effect of memory. The app uses a small decision engine to apply the recalled ruling. It has no ticket ingest or customer-data connection.

Run `npm test` to check how rulings carry over, how guideline versions stay isolated, and how the Hindsight request and response are handled.


## Groq explanations

Set `GROQ_API_KEY` in the server environment to generate a concise explanation with Groq and GPT-OSS 120B. Ticket text, account facts, and the decision are sent to Groq. The decision and its source remain subject to the review rules above. Without the key, the app uses the original explanation.


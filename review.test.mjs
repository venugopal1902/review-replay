import assert from "node:assert/strict";
import { test } from "node:test";
import { createMemory } from "./memory.mjs";
import { cases, recommend, rulingTags } from "./review.mjs";

const [ticket, example, unconfirmed] = cases;
const reason = "Use Billing dispute when a confirmed cancellation predates the charge.";
const scope = "review-test";

test("a ruling carries across tickets and stays within its guideline and demo", async () => {
  const memory = createMemory({ mode: "sample", bank: "test" });
  const review = async (version, item = ticket, run = scope) =>
    recommend(item, version, await memory.recall(run, version, item));

  assert.equal((await review("v1")).label, "Cancellation");
  await memory.retain(scope, "v1", example, "Billing dispute", reason);
  assert.equal((await review("v1")).label, "Billing dispute");
  assert.equal((await review("v1")).source.ticket, example.id);
  assert.equal((await review("v2")).label, "Needs review");
  assert.equal((await review("v1", unconfirmed)).label, "Needs review");
  assert.equal((await review("v1", ticket, "other-demo")).label, "Cancellation");

  await memory.retain(scope, "v1", example, "Cancellation", "Keep this in the cancellation queue.");
  assert.equal((await review("v1")).label, "Needs review");
});

test("the Hindsight adapter retains synchronously and filters recall by exact scope", async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    const body = JSON.parse(options.body);
    calls.push({ url, body, auth: options.headers.Authorization });
    if (url.endsWith("/recall")) {
      const { tags, metadata } = calls[0].body.items[0];
      return Response.json({ results: [
        { id: "other-version", tags: rulingTags(scope, "v2", ticket.condition), metadata },
        { id: "approved", tags, metadata, text: "A reviewer confirmed the billing label." },
      ] });
    }
    return Response.json({ success: true });
  };

  const memory = createMemory({ mode: "hindsight", url: "https://example.test/", key: "test-key", bank: "demo", fetcher });
  await memory.retain(scope, "v1", example, "Billing dispute", reason);
  assert.equal(calls[0].url, "https://example.test/v1/default/banks/demo/memories");
  assert.equal(calls[0].auth, "Bearer test-key");
  assert.equal(calls[0].body.async, false);

  const results = await memory.recall(scope, "v1", ticket);
  assert.deepEqual(calls[1].body.tags, rulingTags(scope, "v1", ticket.condition));
  assert.equal(calls[1].body.tags_match, "all_strict");
  assert.equal(results.length, 1);
  assert.equal(recommend(ticket, "v1", results).source.id, "approved");
});

test("the Hindsight adapter surfaces an outage instead of using sample memory", async () => {
  const fetcher = async () => new Response(null, { status: 503 });
  const memory = createMemory({ mode: "hindsight", url: "https://example.test", bank: "demo", fetcher });
  await assert.rejects(memory.recall(scope, "v1", ticket), /HTTP 503/);
});


import { createHash } from "node:crypto";
import { rulingTags } from "./review.mjs";

function makeItem(scope, version, ticket, label, reason) {
  const tags = rulingTags(scope, version, ticket.condition);
  const id = createHash("sha256")
    .update(JSON.stringify([scope, version, ticket.id, label, reason]))
    .digest("hex").slice(0, 24);

  return {
    document_id: `ruling-${id}`,
    content: `A reviewer labeled ticket ${ticket.id} "${label}" under guideline ${version}. "${ticket.text}" ${ticket.facts} Reviewer's reason: ${reason}`,
    context: "Approved support ticket label",
    tags,
    metadata: { version, condition: ticket.condition, ticket: ticket.id, label, reason },
  };
}

export function createMemory({ mode, url, key, bank, fetcher = fetch }) {
  const sampleRulings = new Map();
  const bankPath = `/v1/default/banks/${encodeURIComponent(bank)}/memories`;

  async function post(path, body) {
    const headers = { "Content-Type": "application/json" };
    if (key) headers.Authorization = `Bearer ${key}`;

    let response;
    try {
      response = await fetcher(`${url.replace(/\/+$/, "")}${path}`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(45_000),
      });
    } catch {
      throw new Error("Hindsight did not respond. Check the server address and try again.");
    }
    if (!response.ok) {
      throw new Error(`Hindsight returned HTTP ${response.status}. Check the bank and API credentials.`);
    }
    return response.json();
  }

  return {
    async retain(scope, version, ticket, label, reason) {
      const item = makeItem(scope, version, ticket, label, reason);
      if (mode === "sample") {
        sampleRulings.set(item.document_id, { ...item, id: item.document_id, text: item.content });
        return;
      }
      const result = await post(bankPath, { items: [item], async: false });
      if (result.success !== true) throw new Error("Hindsight did not confirm the save.");
    },

    async recall(scope, version, ticket) {
      const tags = rulingTags(scope, version, ticket.condition);
      if (mode === "sample") {
        return Array.from(sampleRulings.values()).filter(item => tags.every(tag => item.tags.includes(tag)));
      }
      const result = await post(`${bankPath}/recall`, {
        query: `Approved reviewer label for this support ticket. ${ticket.text} ${ticket.facts}`,
        tags,
        tags_match: "all_strict",
        types: ["world", "experience"],
        max_tokens: 1000,
      });
      if (!Array.isArray(result.results)) throw new Error("Hindsight sent an incomplete recall response.");
      return result.results.filter(item => Array.isArray(item?.tags) && tags.every(tag => item.tags.includes(tag)));
    },
  };
}


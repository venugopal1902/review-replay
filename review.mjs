export const labels = ["Cancellation", "Billing dispute", "Account access"];
export const versions = ["v1", "v2"];
export const cases = [
  {
    id: "T-104",
    title: "Charged after cancelling",
    text: "I cancelled on Monday. Why did another charge come through on Thursday?",
    facts: "Cancellation confirmed. Charge posted after cancellation.",
    condition: "confirmed-post-cancellation-charge",
    baseline: "Cancellation",
  },
  {
    id: "T-097",
    title: "Renewed after the plan ended",
    text: "My plan was already closed when the renewal showed up on my statement.",
    facts: "Account closure confirmed. Renewal posted two days later.",
    condition: "confirmed-post-cancellation-charge",
    baseline: "Cancellation",
  },
  {
    id: "T-118",
    title: "Cancellation still unconfirmed",
    text: "I thought I had stopped my plan, but the payment just went through.",
    facts: "Cancellation date missing. Charge confirmed.",
    condition: "unverified-cancellation-charge",
    baseline: "Cancellation",
  },
];

export function rulingTags(scope, version, condition) {
  return ["review-replay", `run:${scope}`, `guide:${version}`, `case:${condition}`];
}

export function recommend(ticket, version, memories) {
  if (ticket.condition === "unverified-cancellation-charge") {
    return {
      label: "Needs review",
      reason: "Check whether cancellation was confirmed before the charge.",
      source: null,
    };
  }

  const approved = memories.filter(({ metadata }) =>
    metadata?.version === version &&
    metadata?.condition === ticket.condition &&
    labels.includes(metadata?.label) &&
    typeof metadata?.reason === "string" &&
    typeof metadata?.ticket === "string"
  );

  // A conflicting ruling needs a reviewer, even when one result ranks higher.
  if (new Set(approved.map(({ metadata }) => metadata.label)).size > 1) {
    return { label: "Needs review", reason: "Past rulings disagree for this guideline.", source: null };
  }

  const ruling = approved[0];
  if (ruling) {
    return {
      label: ruling.metadata.label,
      reason: ruling.metadata.reason,
      source: { id: ruling.id, ticket: ruling.metadata.ticket, text: ruling.text },
    };
  }

  if (version === "v2") {
    return { label: "Needs review", reason: "There is no applicable ruling under guideline v2.", source: null };
  }

  return {
    label: ticket.baseline,
    reason: "The ticket centers on a cancellation. No reviewer ruling was found for this case.",
    source: null,
  };
}


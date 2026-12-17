const element = id => document.getElementById(id);

let setup;
let ticket;
let session = 1;
let scope = sessionStorage.getItem("review-run") || crypto.randomUUID();
sessionStorage.setItem("review-run", scope);
const earlierReviews = new Map();

async function request(path, data) {
  const options = data ? {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(data),
  } : {};
  const response = await fetch(path, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

function notice(message, error = false) {
  element("notice").textContent = message;
  element("notice").classList.toggle("error", error);
}

function clearResult() {
  element("outcome").hidden = true;
  element("result").hidden = true;
  element("empty-result").hidden = false;
}

function clearRuling() {
  element("ruling-form").reset();
  element("example").hidden = ticket.id !== "T-097";
}

function showTicket(next) {
  ticket = next;
  for (const button of element("queue").children) {
    button.setAttribute("aria-pressed", String(button.dataset.ticket === ticket.id));
  }
  element("ticket-id").textContent = ticket.id;
  element("ticket-title").textContent = ticket.title;
  element("ticket-text").textContent = ticket.text;
  element("ticket-facts").textContent = ticket.facts;
  clearResult();
  clearRuling();
  notice("");
}

function currentCase() {
  return { scope, ticketId: ticket.id, version: element("version").value };
}

function showResult(result, review) {
  const key = `${review.version}:${review.ticketId}`;
  const previous = earlierReviews.get(key);
  const comparison = element("comparison");
  comparison.hidden = !previous || previous === result.label;
  if (!comparison.hidden) comparison.textContent = `Earlier review: ${previous}. Now: ${result.label}.`;
  if (!previous) earlierReviews.set(key, result.label);

  const outcome = element("outcome");
  outcome.textContent = result.source ? "Ruling applied" : "No ruling applied";
  outcome.hidden = false;
  element("result-label").textContent = result.label;
  element("result-reason").textContent = result.reason;
  element("source").hidden = !result.source;
  if (result.source) {
    element("source-ticket").textContent = `${result.source.ticket} · Guideline ${review.version}`;
    element("source-text").textContent = result.source.text;
  }
  element("empty-result").hidden = true;
  element("result").hidden = false;
}

async function runAction(message, action) {
  const controls = [...document.querySelectorAll("button, select, textarea")];
  controls.forEach(control => { control.disabled = true; });
  notice(message);
  try {
    await action();
  } catch (error) {
    notice(error.message || "The request could not be completed.", true);
  } finally {
    controls.forEach(control => { control.disabled = false; });
  }
}

function initialize(data) {
  setup = data;
  const engine = element("engine");
  engine.textContent = setup.mode === "hindsight" ? "Hindsight configured" : "Sample memory";
  engine.classList.toggle("sample", setup.mode === "sample");

  for (const item of setup.cases) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "ticket-option";
    button.dataset.ticket = item.id;
    const id = document.createElement("span");
    id.className = "mono";
    id.textContent = item.id;
    button.append(id, item.title);
    button.addEventListener("click", () => showTicket(item));
    element("queue").append(button);
  }
  setup.versions.forEach(version => element("version").add(new Option(version)));
  setup.labels.forEach(label => element("label").add(new Option(label)));
  showTicket(setup.cases[0]);
}

element("review").addEventListener("click", () => runAction("Checking for past rulings…", async () => {
  clearResult();
  const review = currentCase();
  const result = await request("/api/review", review);
  showResult(result, review);
  if (setup.mode === "hindsight") element("engine").textContent = "Hindsight connected";
  notice("");
}));

element("ruling-form").addEventListener("submit", event => {
  event.preventDefault();
  runAction("Saving the reviewer ruling…", async () => {
    const review = currentCase();
    await request("/api/rulings", {
      ...review,
      label: element("label").value,
      reason: element("reason").value,
    });
    clearRuling();
    if (setup.mode === "hindsight") element("engine").textContent = "Hindsight connected";
    notice(`Ruling saved for ${review.ticketId} under guideline ${review.version}.`);
  });
});

element("example").addEventListener("click", () => {
  element("label").value = "Billing dispute";
  element("reason").value = "When cancellation is confirmed and the charge came afterward, label the ticket Billing dispute.";
});

element("version").addEventListener("change", () => {
  clearResult();
  clearRuling();
  notice("");
});

element("new-session").addEventListener("click", () => {
  session += 1;
  element("session-label").textContent = `Session ${String(session).padStart(2, "0")}`;
  showTicket(setup.cases[0]);
  notice("New session opened. Saved rulings are still available.");
});

element("new-run").addEventListener("click", () => {
  scope = crypto.randomUUID();
  sessionStorage.setItem("review-run", scope);
  session = 1;
  earlierReviews.clear();
  element("session-label").textContent = "Session 01";
  element("version").value = setup.versions[0];
  showTicket(setup.cases[0]);
  notice("Started a fresh demo with an empty ruling scope.");
});

request("/api/setup").then(initialize).catch(() => {
  notice("The review desk could not load. Refresh the page to try again.", true);
  document.querySelectorAll("button, select, textarea").forEach(control => { control.disabled = true; });
});


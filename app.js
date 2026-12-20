// Renders the "All work" page from data/work-items.json.

const STATUS_LABELS = {
  todo: "To do",
  in_progress: "In progress",
  client_review: "Client review",
  blocked: "Blocked",
  done: "Done",
};

const PRIORITY_RANK = { urgent: 0, high: 1, normal: 2, low: 3 };

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function formatDue(iso) {
  const [, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

// Whole days from date a to date b (both YYYY-MM-DD). Positive if b is later.
function daysBetween(a, b) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

// An item goes into the FIRST group whose test passes, so order matters.
const GROUPS = [
  { key: "overdue", label: "Overdue", test: (i, t) => i.status !== "done" && i.due < t },
  { key: "blocked", label: "Blocked", test: (i) => i.status === "blocked" },
  { key: "client", label: "Waiting on client", test: (i) => i.status === "client_review" },
  { key: "week", label: "Due in the next 7 days", test: (i, t) => i.status !== "done" && daysBetween(t, i.due) <= 7 },
  { key: "later", label: "Later", test: (i) => i.status !== "done" },
  { key: "done", label: "Done", test: (i) => i.status === "done" },
];

function sortItems(items) {
  return [...items].sort(
    (a, b) => a.due.localeCompare(b.due) || PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority]
  );
}

function groupItems(items, today) {
  const buckets = Object.fromEntries(GROUPS.map((g) => [g.key, []]));
  for (const item of items) {
    const group = GROUPS.find((g) => g.test(item, today));
    buckets[group.key].push(item);
  }
  return GROUPS.map((g) => ({ ...g, items: sortItems(buckets[g.key]) }));
}

function renderSummary(items, today) {
  const open = items.filter((i) => i.status !== "done");
  const cards = [
    { cls: "danger", label: "Overdue", n: open.filter((i) => i.due < today).length },
    { cls: "danger", label: "Blocked", n: open.filter((i) => i.status === "blocked").length },
    { cls: "warn", label: "Waiting on client", n: open.filter((i) => i.status === "client_review").length },
    { cls: "", label: "Due today", n: open.filter((i) => i.due === today).length },
    { cls: "", label: "Due this week", n: open.filter((i) => i.due >= today && daysBetween(today, i.due) <= 7).length },
  ];
  return cards
    .map((c) => `<div class="summary-card ${c.cls}"><span class="n">${c.n}</span><span class="l">${c.label}</span></div>`)
    .join("");
}

function renderGroupHeader(group) {
  return `<tr class="group-row ${group.key}"><th colspan="9">${group.label} <span class="count">${group.items.length}</span></th></tr>`;
}

function renderRow(item, today) {
  const done = item.status === "done";
  const overdue = !done && item.due < today;
  const daysLate = overdue ? daysBetween(item.due, today) : 0;
  return `
    <tr class="${done ? "is-done" : ""}">
      <td class="id">${escapeHtml(item.id)}</td>
      <td class="title">${escapeHtml(item.title)}</td>
      <td class="client">${escapeHtml(item.client)}</td>
      <td class="brand-cell">${escapeHtml(item.brand)}</td>
      <td class="type">${escapeHtml(item.type)}</td>
      <td><span class="status ${item.status}">${STATUS_LABELS[item.status]}</span></td>
      <td><span class="priority ${item.priority}">${escapeHtml(item.priority)}</span></td>
      <td class="owners">${item.owners.map(escapeHtml).join(" · ")}</td>
      <td class="due ${overdue ? "is-overdue" : ""}">${formatDue(item.due)}${overdue ? ` <small>${daysLate}d late</small>` : ""}</td>
    </tr>`;
}

async function main() {
  const res = await fetch("data/work-items.json");
  const { today, items } = await res.json();

  const clients = [...new Set(items.map((i) => i.client))];
  document.getElementById("subtitle").textContent = `${items.length} items across ${clients.length} clients`;
  document.getElementById("client-links").innerHTML = clients
    .map((c) => `<a class="nav-link" href="#">${escapeHtml(c)}</a>`)
    .join("");

  // Summary strip, inserted just above the table.
  const tbody = document.getElementById("rows");
  let strip = document.getElementById("summary");
  if (!strip) {
    strip = document.createElement("div");
    strip.id = "summary";
    strip.className = "summary";
    tbody.closest("table").before(strip);
  }
  strip.innerHTML = renderSummary(items, today);

  // Grouped list: skip empty groups.
  tbody.innerHTML = groupItems(items, today)
    .filter((g) => g.items.length)
    .map((g) => renderGroupHeader(g) + g.items.map((i) => renderRow(i, today)).join(""))
    .join("");
}

main();
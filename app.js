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

const $ = (id) => document.getElementById(id);

const state = {
  mode: "normal", // normal | empty | x5
  q: "",
  client: "",
  status: "",
  owner: "",
  collapsed: { done: true },
};
let source = null; // { today, items } exactly as loaded

const urlMode = new URLSearchParams(location.search).get("data");
if (["normal", "empty", "x5"].includes(urlMode)) state.mode = urlMode;

/* ---------- helpers ---------- */

function formatDue(iso) {
  const [, month, day] = iso.split("-").map(Number);
  return `${MONTHS[month - 1]} ${day}`;
}

function escapeHtml(text) {
  return String(text).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function daysBetween(a, b) {
  const [ay, am, ad] = a.split("-").map(Number);
  const [by, bm, bd] = b.split("-").map(Number);
  return Math.round((Date.UTC(by, bm - 1, bd) - Date.UTC(ay, am - 1, ad)) / 86400000);
}

/* ---------- data modes and filters ---------- */

function applyMode(items, mode) {
  if (mode === "empty") return [];
  if (mode === "x5") {
    return Array.from({ length: 5 }, (_, n) =>
      items.map((i) => (n === 0 ? i : { ...i, id: `${i.id}-${n + 1}` }))
    ).flat();
  }
  return items;
}

function matches(item) {
  const q = state.q.trim().toLowerCase();
  if (q && ![item.id, item.title, item.client, item.brand, item.type].some((v) => String(v).toLowerCase().includes(q))) return false;
  if (state.client && item.client !== state.client) return false;
  if (state.status && item.status !== state.status) return false;
  if (state.owner && !item.owners.includes(state.owner)) return false;
  return true;
}

function hasFilters() {
  return Boolean(state.q || state.client || state.status || state.owner);
}

/* ---------- grouping ---------- */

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
  for (const item of items) buckets[GROUPS.find((g) => g.test(item, today)).key].push(item);
  return GROUPS.map((g) => ({ ...g, items: sortItems(buckets[g.key]) }));
}

/* ---------- rendering ---------- */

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

function renderGroupHeader(group, collapsed) {
  return `<tr class="group-row ${group.key}"><th colspan="9">
    <button type="button" class="group-toggle" data-group="${group.key}" aria-expanded="${!collapsed}">
      <span aria-hidden="true">${collapsed ? "▸" : "▾"}</span> ${group.label} <span class="count">${group.items.length}</span>
    </button></th></tr>`;
}

function renderRow(item, today) {
  const done = item.status === "done";
  const overdue = !done && item.due < today;
  const daysLate = overdue ? daysBetween(item.due, today) : 0;
  return `
    <tr class="item ${done ? "is-done" : ""}">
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

function renderEmpty(noData) {
  const body = noData
    ? `<strong>No work yet</strong>When jobs are added they will show up here, grouped by what needs attention first.`
    : `<strong>Nothing matches these filters</strong>Try a different search or clear the filters.<br><button type="button" id="clear-inline">Clear filters</button>`;
  return `<tr class="empty-row"><td colspan="9"><div class="empty">${body}</div></td></tr>`;
}

function render() {
  const { today, items } = source;
  const all = applyMode(items, state.mode);
  const shown = all.filter(matches);
  const clientCount = new Set(all.map((i) => i.client)).size;

  $("subtitle").textContent = `${shown.length} of ${all.length} items across ${clientCount} clients`;
  $("summary").innerHTML = renderSummary(shown, today);
  $("clear").hidden = !hasFilters();

  if (shown.length === 0) {
    $("rows").innerHTML = renderEmpty(all.length === 0);
    return;
  }

  $("rows").innerHTML = groupItems(shown, today)
    .filter((g) => g.items.length)
    .map((g) => {
      const collapsed = state.collapsed[g.key] && state.status !== "done";
      return renderGroupHeader(g, collapsed) + (collapsed ? "" : g.items.map((i) => renderRow(i, today)).join(""));
    })
    .join("");
}

/* ---------- setup ---------- */

function fillSelect(id, allLabel, options) {
  $(id).innerHTML =
    `<option value="">${allLabel}</option>` +
    options.map(([value, label]) => `<option value="${escapeHtml(value)}">${escapeHtml(label)}</option>`).join("");
}

function clearFilters() {
  Object.assign(state, { q: "", client: "", status: "", owner: "" });
  $("q").value = "";
  $("f-client").value = "";
  $("f-status").value = "";
  $("f-owner").value = "";
  render();
}

async function main() {
  try {
    const res = await fetch("data/work-items.json");
    source = await res.json();
  } catch (err) {
    $("rows").innerHTML = `<tr><td colspan="9"><div class="empty"><strong>Could not load data</strong>Run the page from a local server, not from file://.</div></td></tr>`;
    return;
  }

  const clients = [...new Set(source.items.map((i) => i.client))];
  const owners = [...new Set(source.items.flatMap((i) => i.owners))].sort();

  $("client-links").innerHTML = clients.map((c) => `<a class="nav-link" href="#">${escapeHtml(c)}</a>`).join("");
  fillSelect("f-client", "All clients", clients.map((c) => [c, c]));
  fillSelect("f-status", "All statuses", Object.entries(STATUS_LABELS));
  fillSelect("f-owner", "All owners", owners.map((o) => [o, o]));
  $("data-mode").value = state.mode;

  $("q").addEventListener("input", (e) => { state.q = e.target.value; render(); });
  $("f-client").addEventListener("change", (e) => { state.client = e.target.value; render(); });
  $("f-status").addEventListener("change", (e) => { state.status = e.target.value; render(); });
  $("f-owner").addEventListener("change", (e) => { state.owner = e.target.value; render(); });
  $("clear").addEventListener("click", clearFilters);
  $("data-mode").addEventListener("change", (e) => { state.mode = e.target.value; render(); });

  $("theme").addEventListener("click", () => {
    const root = document.documentElement;
    const next = root.dataset.theme === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    try { localStorage.setItem("theme", next); } catch (e) {}
  });

  $("rows").addEventListener("click", (e) => {
    const toggle = e.target.closest(".group-toggle");
    if (toggle) {
      const key = toggle.dataset.group;
      state.collapsed[key] = !state.collapsed[key];
      render();
    } else if (e.target.id === "clear-inline") {
      clearFilters();
    }
  });

  render();
}

main();
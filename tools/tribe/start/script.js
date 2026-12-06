// My Tribe start page.
// Picks are made on this page and kept only in this browser's storage. Older app
// versions hand picks over after "#" (for example #giants,republican); the part
// after "#" never reaches the server, so a person's teams and party stay on their phone.
(() => {
  const STORE = "mytribe.picks";
  const ACTIVE = "mytribe.active";
  const PACKS = "../packs/";
  const GROUPS = ["Politics", "Baseball", "Football"];
  const DIVISION_ORDER = ["AL East", "AL Central", "AL West", "NL East", "NL Central", "NL West",
    "AFC East", "AFC North", "AFC South", "AFC West", "NFC East", "NFC North", "NFC South", "NFC West"];
  const $ = (sel) => document.querySelector(sel);
  const el = (tag, attrs = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "text") node.textContent = v;
      else if (k === "style") node.style.cssText = v;
      else if (k.startsWith("on")) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v);
    }
    node.append(...kids.filter(Boolean));
    return node;
  };

  let index = [];
  let picks = [];
  let draft = [];
  let active = null;
  let pickerGroup = "Politics";
  let query = "";
  const packCache = new Map();
  const peeking = new Map(); // tribe id -> rival id being shown instead

  const store = {
    get: (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback; } catch (e) { return fallback; } },
    set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
  };
  const known = (id) => index.find((t) => t.id === id);
  const fullName = (t) => (t.city ? t.city + " " + t.name : t.name);
  const status = (msg) => { $("[data-status]").textContent = msg; };

  function picksFromHash() {
    const raw = decodeURIComponent(location.hash.slice(1));
    if (!raw) return null;
    const ids = raw.split(",").map((s) => s.trim().toLowerCase()).filter(known);
    history.replaceState(null, "", location.pathname + location.search);
    return ids.length ? ids : null;
  }

  function loadPack(id) {
    if (!packCache.has(id)) {
      packCache.set(id, fetch(PACKS + encodeURIComponent(id) + ".json").then((r) => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }).catch((e) => { packCache.delete(id); throw e; }));
    }
    return packCache.get(id);
  }

  // ---- Home: one tribe at a time, switched with the chips at the top ----
  function renderTabs() {
    const tabs = $("[data-tabs]");
    tabs.replaceChildren();
    tabs.hidden = picks.length < 2;
    for (const id of picks) {
      const t = known(id);
      tabs.append(el("button", {
        type: "button", class: "tribe-tab", "aria-pressed": String(id === active),
        style: "--tribe:" + t.color,
        onclick: () => { active = id; store.set(ACTIVE, id); renderTabs(); renderTribe(); },
      }, el("span", { class: "dot", "aria-hidden": "true" }), t.short));
    }
    tabs.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  async function renderTribe() {
    const box = $("[data-tribes]");
    const ownerId = active;
    const shownId = peeking.get(ownerId) || ownerId;
    const shown = known(shownId);
    box.replaceChildren(el("section", { class: "card tribe-card", style: "--tribe:" + shown.color },
      el("p", { class: "data-note", text: "Loading " + shown.short + "…" })));
    try {
      const pack = await loadPack(shownId);
      if (active !== ownerId || (peeking.get(ownerId) || ownerId) !== shownId) return; // switched meanwhile
      const parts = [tribeCard(pack, ownerId)];
      if (pack.more) {
        try { parts.push(moreCard(await loadPack(pack.more))); } catch (e) {}
      }
      box.replaceChildren(...parts);
    } catch (e) {
      box.replaceChildren(el("section", { class: "card tribe-card", style: "--tribe:" + shown.color },
        el("p", { class: "data-note", text: "Couldn't load " + shown.short + ". Check your connection and reload." })));
    }
  }

  function linkList(links) {
    const list = el("ul", { class: "tribe-links" });
    for (const link of links) {
      let host = "";
      try { host = new URL(link.url).hostname.replace(/^www\./, ""); } catch (e) { continue; }
      list.append(el("li", {}, el("a", { href: link.url },
        el("span", { class: "mark", "aria-hidden": "true", text: link.name.replace(/^(The |r\/)/, "").charAt(0).toUpperCase() }),
        el("span", {}, el("strong", { text: link.name }), el("small", { text: link.note || host })))));
    }
    return list;
  }
  const sections = (pack) => pack.sections.flatMap((s) => [el("h3", { class: "link-section", text: s.title }), linkList(s.links)]);

  function tribeCard(pack, ownerId) {
    const isPeek = pack.id !== ownerId;
    const owner = known(ownerId);
    const rival = known(pack.rival);
    let flip = null;
    if (isPeek) {
      flip = el("button", { type: "button", class: "flip-link", text: "← Back to " + owner.short,
        onclick: () => { peeking.delete(ownerId); renderTribe(); } });
    } else if (rival) {
      flip = el("button", { type: "button", class: "flip-link", text: "⇄ See " + rival.short,
        onclick: () => { peeking.set(ownerId, rival.id); renderTribe(); } });
    }
    const eyebrow = isPeek ? "The other side" : (pack.division || pack.group);
    return el("section", { class: "card tribe-card" + (isPeek ? " is-peek" : ""), style: "--tribe:" + pack.color },
      el("div", { class: "card-heading" },
        el("div", {}, el("p", { class: "eyebrow", text: eyebrow }), el("h2", { text: fullName(pack) })), flip),
      ...sections(pack));
  }

  function moreCard(more) {
    const count = more.sections.reduce((n, s) => n + s.links.length, 0);
    return el("details", { class: "card more-card" },
      el("summary", {}, el("span", { text: more.title }), el("small", { text: count + " links" })),
      ...sections(more));
  }

  function renderHome() {
    if (!picks.includes(active)) {
      const saved = store.get(ACTIVE, null);
      active = picks.includes(saved) ? saved : picks[0];
    }
    renderTabs();
    renderTribe();
  }

  // ---- Picker: search, or browse Politics / Baseball / Football by division ----
  function openPicker() {
    draft = picks.slice();
    query = "";
    $("[data-picker-search]").value = "";
    renderPicker();
    $("[data-picker]").hidden = false;
    $("[data-picker-cancel]").hidden = picks.length === 0;
    document.body.classList.add("is-picking");
    window.scrollTo(0, 0);
  }

  function pickButton(t, withGroup) {
    const on = draft.includes(t.id);
    const sub = [t.city, withGroup ? t.group : ""].filter(Boolean).join(" · ");
    return el("button", {
      type: "button", class: "pick", "aria-pressed": String(on), style: "--tribe:" + t.color,
      onclick: () => { draft = on ? draft.filter((x) => x !== t.id) : draft.concat(t.id); renderPicker(); },
    }, el("span", { class: "pick-name", text: t.name }), sub ? el("span", { class: "pick-city", text: sub }) : null);
  }

  function renderPicker() {
    $("[data-picker-groups]").replaceChildren(...GROUPS.map((g) => {
      const n = draft.filter((id) => known(id)?.group === g).length;
      return el("button", { type: "button", class: "seg", "aria-pressed": String(!query.trim() && g === pickerGroup),
        onclick: () => { pickerGroup = g; query = ""; $("[data-picker-search]").value = ""; renderPicker(); } },
        g, n ? el("span", { class: "seg-count", text: String(n) }) : null);
    }));

    const list = $("[data-picker-list]");
    list.replaceChildren();
    const q = query.trim().toLowerCase();
    if (q) {
      const hits = index.filter((t) => [t.name, t.city, t.short, t.division, t.group].join(" ").toLowerCase().includes(q));
      if (!hits.length) list.append(el("p", { class: "data-note", text: "No team or party matches “" + query.trim() + "”." }));
      else list.append(el("div", { class: "pick-grid" }, ...hits.map((t) => pickButton(t, true))));
    } else {
      const inGroup = index.filter((t) => t.group === pickerGroup);
      const divisions = [...new Set(inGroup.map((t) => t.division))]
        .sort((a, b) => DIVISION_ORDER.indexOf(a) - DIVISION_ORDER.indexOf(b));
      for (const d of divisions) {
        if (d) list.append(el("p", { class: "picker-group", text: d }));
        list.append(el("div", { class: "pick-grid" }, ...inGroup.filter((t) => t.division === d).map((t) => pickButton(t, false))));
      }
    }

    const done = $("[data-picker-done]");
    done.textContent = draft.length ? `Done (${draft.length})` : "Pick one";
    done.disabled = !draft.length;
    $("[data-picker-names]").textContent = draft.length ? draft.map((id) => known(id).short).join(", ") : "Tap a team or party";
  }

  function closePicker() {
    $("[data-picker]").hidden = true;
    document.body.classList.remove("is-picking");
    window.scrollTo(0, 0);
  }
  $("[data-picker-search]").addEventListener("input", (e) => {
    query = e.target.value;
    const keep = e.target.selectionStart;
    renderPicker();
    e.target.focus();
    e.target.setSelectionRange(keep, keep);
  });
  $("[data-picker-done]").addEventListener("click", () => {
    if (!draft.length) return;
    const added = draft.filter((id) => !picks.includes(id));
    picks = draft.slice();
    store.set(STORE, picks);
    if (added.length) { active = added[0]; store.set(ACTIVE, active); }
    peeking.clear();
    closePicker();
    renderHome();
  });
  $("[data-picker-cancel]").addEventListener("click", closePicker);
  $("[data-change]").addEventListener("click", openPicker);

  $("[data-today]").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  fetch(PACKS + "index.json")
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((data) => {
      index = data.tribes;
      const fromApp = picksFromHash();
      if (fromApp) store.set(STORE, fromApp);
      picks = (fromApp || store.get(STORE, [])).filter(known);
      if (picks.length) renderHome(); else openPicker();
    })
    .catch(() => status("Couldn't load the tribes. Check your connection and reload."));
})();

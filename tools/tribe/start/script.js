// My Tribe start page.
// Picks arrive from the app after "#" (for example #giants,republican). The
// part after "#" never reaches the server, so a person's teams and party stay
// on their phone. The page then keeps them in this browser's storage.
(() => {
  const STORE = "mytribe.picks";
  const PACKS = "../packs/";
  const $ = (sel) => document.querySelector(sel);
  const el = (tag, attrs = {}, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "text") node.textContent = v;
      else if (k === "style") node.style.cssText = v;
      else node.setAttribute(k, v);
    }
    node.append(...kids.filter(Boolean));
    return node;
  };

  let index = [];
  let picks = [];
  let draft = [];
  const packCache = new Map();
  const peeking = new Map(); // tribe id -> rival id being shown instead

  const readStore = () => { try { return JSON.parse(localStorage.getItem(STORE)) || []; } catch (e) { return []; } };
  const writeStore = (list) => { try { localStorage.setItem(STORE, JSON.stringify(list)); } catch (e) {} };
  const known = (id) => index.find((t) => t.id === id);
  const status = (msg) => { $("[data-status]").textContent = msg; };

  function picksFromHash() {
    const raw = decodeURIComponent(location.hash.slice(1));
    if (!raw) return null;
    const ids = raw.split(",").map((s) => s.trim().toLowerCase()).filter(known);
    history.replaceState(null, "", location.pathname + location.search);
    return ids.length ? ids : null;
  }

  async function loadPack(id) {
    if (!packCache.has(id)) {
      packCache.set(id, fetch(PACKS + encodeURIComponent(id) + ".json").then((r) => {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      }));
    }
    return packCache.get(id);
  }

  async function renderTribes() {
    const box = $("[data-tribes]");
    const tabs = $("[data-tabs]");
    box.replaceChildren();
    tabs.replaceChildren();
    tabs.hidden = picks.length < 2;
    for (const id of picks) {
      const t = known(id);
      tabs.append(el("a", { href: "#tribe-" + id }, el("span", { style: "background:" + t.color }), t.name));
    }
    for (const id of picks) {
      const shownId = peeking.get(id) || id;
      const card = el("section", { class: "card tribe-card", id: "tribe-" + id, style: "--tribe:" + known(shownId).color });
      box.append(card);
      try {
        card.append(...tribeCard(await loadPack(shownId), id));
      } catch (e) {
        card.append(el("p", { class: "data-note", text: "Couldn't load " + known(shownId).name + ". Check your connection and reload." }));
      }
    }
  }

  function tribeCard(pack, ownerId) {
    const isPeek = pack.id !== ownerId;
    const owner = known(ownerId);
    const rival = known(pack.rival);
    const flip = el("button", { type: "button", class: "flip-link" });
    if (isPeek) {
      flip.textContent = "← Back to " + owner.name;
      flip.addEventListener("click", () => { peeking.delete(ownerId); renderTribes(); });
    } else if (rival) {
      flip.textContent = "⇄ See " + rival.name;
      flip.addEventListener("click", () => { peeking.set(ownerId, rival.id); renderTribes(); });
    }
    const heading = el("div", { class: "card-heading" },
      el("div", {}, el("p", { class: "eyebrow", text: isPeek ? "The other side" : pack.group }), el("h2", { text: pack.name })),
      (isPeek || rival) ? flip : null);
    const list = el("ul", { class: "tribe-links" });
    for (const link of pack.links) {
      let host = "";
      try { host = new URL(link.url).hostname.replace(/^www\./, ""); } catch (e) { continue; }
      list.append(el("li", {}, el("a", { href: link.url },
        el("span", { class: "mark", "aria-hidden": "true", text: link.name.replace(/^(The |r\/)/, "").charAt(0).toUpperCase() }),
        el("span", {}, el("strong", { text: link.name }), el("small", { text: link.note || host })))));
    }
    return [heading, list];
  }

  function openPicker() {
    draft = picks.slice();
    renderPicker();
    $("[data-picker]").hidden = false;
    $("[data-picker-cancel]").hidden = picks.length === 0;
    document.body.classList.add("is-picking");
    window.scrollTo(0, 0);
  }

  function renderPicker() {
    const list = $("[data-picker-list]");
    list.replaceChildren();
    const seen = new Set();
    const groups = [...new Set(index.map((t) => t.group))];
    for (const group of groups) {
      list.append(el("p", { class: "picker-group", text: group }));
      for (const t of index.filter((x) => x.group === group)) {
        if (seen.has(t.id)) continue;
        const pair = [t, known(t.rival)].filter(Boolean);
        pair.forEach((p) => seen.add(p.id));
        const row = el("div", { class: "picker-pair" });
        pair.forEach((p, i) => {
          if (i) row.append(el("span", { class: "vs", text: "vs" }));
          const b = el("button", { type: "button", class: "pick", style: "background:" + p.color, "aria-pressed": String(draft.includes(p.id)), text: p.name });
          b.addEventListener("click", () => {
            draft = draft.includes(p.id) ? draft.filter((x) => x !== p.id) : draft.concat(p.id);
            renderPicker();
          });
          row.append(b);
        });
        list.append(row);
      }
    }
    const done = $("[data-picker-done]");
    done.textContent = draft.length ? `Done (${draft.length})` : "Pick one";
    done.disabled = !draft.length;
    $("[data-picker-names]").textContent = draft.length ? draft.map((id) => known(id).name).join(", ") : "Tap a team or party";
  }

  function closePicker() {
    $("[data-picker]").hidden = true;
    document.body.classList.remove("is-picking");
    window.scrollTo(0, 0);
  }
  $("[data-picker-done]").addEventListener("click", () => {
    if (!draft.length) return;
    picks = draft.slice();
    writeStore(picks);
    peeking.clear();
    closePicker();
    renderTribes();
  });
  $("[data-picker-cancel]").addEventListener("click", closePicker);
  $("[data-change]").addEventListener("click", openPicker);

  $("[data-today]").textContent = new Date().toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });

  fetch(PACKS + "index.json")
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((data) => {
      index = data.tribes;
      const fromApp = picksFromHash();
      if (fromApp) writeStore(fromApp);
      picks = (fromApp || readStore()).filter(known);
      if (picks.length) renderTribes(); else openPicker();
    })
    .catch(() => status("Couldn't load the tribes. Check your connection and reload."));
})();

/* Veille → ReadCube
   Chargé par le marque-page « Ajouter à ReadCube » sur app.readcube.com.
   Lit les articles transmis par la page de veille (adresse #veille=…), affiche une fenêtre
   de validation (dossier + tags #), puis importe par DOI, range et tague dans la bibliothèque. */
(function () {
  "use strict";
  if (window.__veilleRC) { window.__veilleRC.open(); return; }
  if (!/readcube\.com$/.test(location.hostname)) { alert("Ouvrez d'abord votre bibliothèque ReadCube (app.readcube.com), puis cliquez sur le marque-page."); return; }

  var SYNC = "https://sync.readcube.com", SERV = "https://services.readcube.com", Q = "client=webapp";
  var state = { cid: null, lists: [], byPath: {}, tags: [], doiIndex: null };

  function b64dec(s) { s = s.replace(/-/g, "+").replace(/_/g, "/"); while (s.length % 4) s += "="; return decodeURIComponent(escape(atob(s))); }
  function uuid() { return (crypto.randomUUID ? crypto.randomUUID() : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) { var r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); })); }
  function api(path, opt) {
    opt = opt || {}; var url = SYNC + path + (path.indexOf("?") >= 0 ? "&" : "?") + Q;
    return fetch(url, { method: opt.method || "GET", credentials: "include", headers: opt.body ? { "Content-Type": "application/json" } : {}, body: opt.body ? JSON.stringify(opt.body) : undefined })
      .then(function (r) { if (!r.ok) throw new Error("HTTP " + r.status + " " + path); return r.status === 204 ? {} : r.json(); });
  }
  function readPayload() {
    var m = location.hash.match(/veille=([^&]+)/);
    if (!m) return null;
    try { return JSON.parse(b64dec(m[1])); } catch (e) { return null; }
  }

  function loadContext() {
    var m = location.pathname.match(/library\/([0-9a-f-]{36})/i);
    var pc = m ? Promise.resolve(m[1]) : fetch(SERV + "/collections?" + Q, { credentials: "include" }).then(function (r) { return r.json(); })
      .then(function (j) { var c = (j.collections || []).filter(function (c) { return !c.shared; })[0] || (j.collections || [])[0]; return c && c.id; });
    return pc.then(function (cid) {
      state.cid = cid;
      return Promise.all([api("/collections/" + cid + "/lists"), api("/collections/" + cid + "/items/tags")]);
    }).then(function (r) {
      setLists((r[0].lists || r[0]).filter(function (l) { return !l.deleted; }));
      state.tags = ((r[1] && r[1].tags) || []).filter(function (t) { return t.charAt(0) === "#"; });
    });
  }

  function setLists(ls) {
    state.raw = ls; var by = {}; ls.forEach(function (l) { by[l.id] = l; });
    function path(id) { var l = by[id], p = []; while (l) { p.unshift(l.name); l = l.parent_id && by[l.parent_id]; } return p.join(" > "); }
    state.lists = ls.map(function (l) { return { id: l.id, path: path(l.id) }; }).sort(function (a, b) { return a.path.localeCompare(b.path, "fr"); });
    state.byPath = {}; state.lists.forEach(function (l) { state.byPath[l.path.toLowerCase()] = l.id; });
  }
  /* Création d'un dossier (même appel que l'application ReadCube) */
  function createList(name, parentId) {
    var id = uuid();
    return api("/collections/" + state.cid + "/lists", { method: "POST", body: { list: { id: id, collection_id: state.cid, parent_id: parentId || null, name: name } } })
      .then(function (j) { var l = (j && j.list) || { id: id, name: name, parent_id: parentId || null }; setLists(state.raw.concat([l])); return l.id || id; });
  }

  function buildDoiIndex() {
    if (state.doiIndex) return Promise.resolve(state.doiIndex);
    var idx = {}, sid = null, n = 0;
    function page() {
      return api("/collections/" + state.cid + "/items?size=200" + (sid ? "&scroll_id=" + encodeURIComponent(sid) : "")).then(function (j) {
        (j.items || []).forEach(function (it) { if (!it.deleted && it.ext_ids && it.ext_ids.doi) idx[it.ext_ids.doi.toLowerCase()] = it.id; });
        n += (j.items || []).length; sid = j.scroll_id;
        if (j.items && j.items.length && n < (j.total || 0)) return page();
      });
    }
    return page().then(function () { state.doiIndex = idx; return idx; });
  }

  function resolveDoi(item) {
    if (item.doi) return Promise.resolve(item.doi);
    var q = "https://api.crossref.org/works?rows=1&select=DOI,title&query.bibliographic=" + encodeURIComponent(item.titre + " " + (item.revue || ""));
    return fetch(q).then(function (r) { return r.json(); }).then(function (j) {
      var it = j.message && j.message.items && j.message.items[0];
      if (!it) return null;
      var norm = function (s) { return (s || "").toLowerCase().replace(/[^a-z0-9]/g, ""); };
      var t1 = norm(item.titre), t2 = norm((it.title || [""])[0]);
      return (t1.slice(0, 40) === t2.slice(0, 40)) ? it.DOI : null;
    }).catch(function () { return null; });
  }

  function sendOne(item, listIds, tags) {
    var res = { item: item, ok: false, msg: "" };
    return resolveDoi(item).then(function (doi) {
      if (!doi) throw new Error("DOI introuvable : importez cet article à la main");
      item.doi = doi;
      var existing = state.doiIndex && state.doiIndex[doi.toLowerCase()];
      if (existing) { res.dup = true; return existing; }
      var id = uuid();
      return api("/collections/" + state.cid + "/bulk", { method: "POST", body: { data: [{ type: "item", action: "create", data: { ext_ids: { doi: doi }, merge: true, resolve: true, skip_resolve: false, id: id }, id: id }], include_lists: true } })
        .then(function () { return new Promise(function (r) { setTimeout(r, 1500); }); })
        .then(function () { return api("/collections/" + state.cid + "/items/" + id).then(function () { return id; }, function () { state.doiIndex = null; return buildDoiIndex().then(function (ix) { return ix[doi.toLowerCase()]; }); }); });
    }).then(function (id) {
      if (!id) throw new Error("article importé mais introuvable ensuite");
      var steps = [];
      (listIds || []).forEach(function (listId) { steps.push(api("/collections/" + state.cid + "/lists/" + listId + "/add_items", { method: "POST", body: { item_ids: [id] } })); });
      if (tags.length) steps.push(api("/collections/" + state.cid + "/bulk_single", { method: "POST", body: { type: "item", action_name: "add_tags", data: [{ id: id, data: { tags: tags } }] } }));
      return Promise.all(steps);
    }).then(function () { res.ok = true; return res; }, function (e) { res.msg = e.message; return res; });
  }

  /* ---------- Interface (même charte que la page de veille) ---------- */
  var css = [
    "#vrc{--bg:#07090c;--panel:rgba(20,25,32,.86);--p2:rgba(255,255,255,.04);--st:rgba(255,255,255,.09);--st2:rgba(255,255,255,.16);--ink:#f2f5f7;--mut:#9aa4ae;--dim:#5f6973;--ok:#34d399;--no:#fb7185;--wait:#fbbf24;--b1:#34d399;--b2:#60a5fa;--b3:#c084fc;",
    "position:fixed;inset:0;z-index:2147483646;display:grid;place-items:center;background:rgba(3,6,8,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);font:400 14px/1.5 Geist,Inter,system-ui,-apple-system,'Segoe UI',sans-serif;color:var(--ink);color-scheme:dark;animation:vrcIn .18s ease-out}",
    "@media (prefers-color-scheme: light){#vrc{--panel:rgba(255,255,255,.9);--p2:rgba(15,23,42,.035);--st:rgba(15,23,42,.09);--st2:rgba(15,23,42,.18);--ink:#0b1220;--mut:#556070;--dim:#8a94a3;--ok:#059669;--no:#e11d48;--wait:#d97706;color-scheme:light;background:rgba(15,23,42,.35)}}",
    "@keyframes vrcIn{from{opacity:0}to{opacity:1}}",
    "#vrc *{box-sizing:border-box}",
    "#vrc .box{position:relative;width:min(720px,94vw);max-height:90vh;overflow:auto;background:var(--panel);border:1px solid var(--st2);border-radius:22px;box-shadow:0 30px 90px rgba(0,0,0,.5);backdrop-filter:blur(24px) saturate(1.4);-webkit-backdrop-filter:blur(24px) saturate(1.4);padding:22px 24px;display:grid;gap:16px}",
    "#vrc .box::before{content:'';position:absolute;inset:0 0 auto;height:140px;border-radius:22px 22px 0 0;pointer-events:none;background:radial-gradient(60% 100% at 15% 0%,color-mix(in srgb,var(--b1) 22%,transparent),transparent 70%),radial-gradient(50% 100% at 90% 0%,color-mix(in srgb,var(--b3) 18%,transparent),transparent 70%)}",
    "#vrc .hd{position:relative;display:flex;align-items:center;gap:12px}",
    "#vrc .lg{width:34px;height:34px;border-radius:50%;flex:none;display:grid;place-items:center;font:700 12px/1 Geist,system-ui;color:#06120d;background:conic-gradient(from 200deg,var(--b1),var(--b2),var(--b3),var(--b1))}",
    "#vrc h2{margin:0;font:650 19px/1.2 Geist,system-ui;letter-spacing:-.02em}#vrc h2 em{font-style:normal;background:linear-gradient(90deg,var(--b1),var(--b2) 60%,var(--b3));-webkit-background-clip:text;background-clip:text;color:transparent}",
    "#vrc .sub{margin:2px 0 0;color:var(--mut);font-size:13px}",
    "#vrc .x{margin-left:auto;width:32px;height:32px;border-radius:50%;border:1px solid var(--st);background:var(--p2);color:var(--mut);cursor:pointer;font-size:14px}#vrc .x:hover{color:var(--ink);border-color:var(--st2)}",
    "#vrc .art{position:relative;border:1px solid var(--st);background:var(--p2);border-radius:16px;padding:16px;display:grid;gap:12px}",
    "#vrc .m{font:500 11px/1.4 'Geist Mono',ui-monospace,Menlo,monospace;color:var(--mut);letter-spacing:.02em}",
    "#vrc .t{font-size:15.5px;font-weight:650;line-height:1.3;letter-spacing:-.015em}",
    "#vrc .k{font:500 10.5px 'Geist Mono',ui-monospace,Menlo,monospace;letter-spacing:.08em;text-transform:uppercase;color:var(--mut)}",
    "#vrc .fl{display:grid;gap:6px}",
    "#vrc .fr{display:grid;grid-template-columns:76px 1fr;gap:8px;align-items:center}#vrc .fr span{font-size:12px;color:var(--mut)}",
    "#vrc select,#vrc input[type=text]{width:100%;height:38px;font:500 13.5px Geist,system-ui;padding:0 12px;border:1px solid var(--st);border-radius:11px;background:var(--p2);color:var(--ink);outline:none;appearance:none;-webkit-appearance:none}",
    "#vrc select{padding-right:30px;background-image:linear-gradient(45deg,transparent 50%,var(--mut) 50%),linear-gradient(135deg,var(--mut) 50%,transparent 50%);background-position:calc(100% - 17px) 16px,calc(100% - 12px) 16px;background-size:5px 5px;background-repeat:no-repeat;cursor:pointer}",
    "#vrc select option{background:#11161c;color:#f2f5f7}@media (prefers-color-scheme: light){#vrc select option{background:#fff;color:#0b1220}}",
    "#vrc select:focus,#vrc input[type=text]:focus{border-color:var(--b2);box-shadow:0 0 0 3px color-mix(in srgb,var(--b2) 25%,transparent)}",
    "#vrc select.empty{color:var(--dim)}",
    "#vrc .nf{display:none;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end;padding:12px;border:1px dashed var(--st2);border-radius:13px}#vrc .nf.on{display:grid}@media(max-width:600px){#vrc .nf{grid-template-columns:1fr}}",
    "#vrc .nf label{display:grid;gap:4px;font-size:11.5px;color:var(--mut)}",
    "#vrc .lk{justify-self:start;border:0;background:none;color:var(--b2);font:550 12.5px Geist,system-ui;cursor:pointer;padding:2px 0}",
    "#vrc .chips{display:flex;flex-wrap:wrap;gap:6px;min-height:0}#vrc .chips span{font:500 12px 'Geist Mono',ui-monospace,Menlo,monospace;padding:3px 9px;border-radius:8px;background:color-mix(in srgb,var(--b3) 16%,transparent);color:var(--b3)}",
    "#vrc .warn{font-size:12.5px;color:var(--wait);padding:8px 11px;border-radius:10px;background:color-mix(in srgb,var(--wait) 10%,transparent);border:1px solid color-mix(in srgb,var(--wait) 28%,transparent)}",
    "#vrc .status:empty{display:none}#vrc .status{font-size:13px;font-weight:550;padding:9px 12px;border-radius:11px}",
    "#vrc .ok{color:var(--ok);background:color-mix(in srgb,var(--ok) 12%,transparent);border:1px solid color-mix(in srgb,var(--ok) 30%,transparent)}",
    "#vrc .ko{color:var(--no);background:color-mix(in srgb,var(--no) 12%,transparent);border:1px solid color-mix(in srgb,var(--no) 30%,transparent)}",
    "#vrc .busy{color:var(--mut)}",
    "#vrc .inc{display:flex;gap:8px;align-items:center;font-size:13px;color:var(--ink)}",
    "#vrc .act{display:flex;gap:8px;justify-content:flex-end;align-items:center;flex-wrap:wrap}",
    "#vrc button.b{height:42px;padding:0 18px;border-radius:13px;border:1px solid var(--st2);background:var(--p2);color:var(--ink);font:550 13.5px Geist,system-ui;cursor:pointer}#vrc button.b:hover{border-color:var(--ink)}",
    "#vrc button.go{border:0;color:#04110b;background:linear-gradient(100deg,var(--b1),var(--b2));box-shadow:0 8px 26px -10px color-mix(in srgb,var(--b2) 80%,transparent);padding:0 22px}#vrc button.go:hover{filter:brightness(1.08)}",
    "#vrc button.sm{height:38px;padding:0 14px;border-radius:11px}",
    "#vrc button:disabled{opacity:.5;cursor:default;filter:none}",
    "#vrc .backp{margin:0;font-size:13px;color:var(--mut)}#vrc .back{color:var(--b2);font-weight:600;text-decoration:none}",
    "#vrc .spin{display:inline-block;width:14px;height:14px;border-radius:50%;border:2px solid var(--st2);border-top-color:var(--b1);animation:vrcSp .8s linear infinite;vertical-align:-2px;margin-right:8px}@keyframes vrcSp{to{transform:rotate(360deg)}}"
  ].join("");

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) { if (k === "text") e.textContent = attrs[k]; else if (k === "html") e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }

  var root;
  function close() { if (root) root.remove(); root = null; document.removeEventListener("keydown", onKey, true); }
  function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } }
  function shell(title, sub) {
    close();
    if (!document.getElementById("vrc-css")) {
      document.head.appendChild(el("link", { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Geist:wght@400;500;550;650;700&family=Geist+Mono:wght@500&display=swap" }));
      document.head.appendChild(el("style", { id: "vrc-css", text: css }));
    }
    var x = el("button", { "class": "x", type: "button", title: "Fermer", text: "✕" }); x.onclick = close;
    var subEl = el("p", { "class": "sub", text: sub || "" });
    var box = el("div", { "class": "box" }, [el("div", { "class": "hd" }, [el("div", { "class": "lg", text: "BB" }), el("div", {}, [el("h2", { html: "Ajouter à <em>ReadCube</em>" }), subEl]), x])]);
    box._sub = subEl;
    root = el("div", { id: "vrc" }, [box]);
    root.addEventListener("click", function (e) { if (e.target === root) close(); });
    document.body.appendChild(root);
    document.addEventListener("keydown", onKey, true);
    return box;
  }

  function open() {
    var payload = readPayload();
    if (!payload || !(payload.items || []).length) {
      var b = shell("", "Aucun article à ajouter. Cliquez sur « ReadCube » dans la fiche d’un article de la page de veille, puis sur ce marque-page.");
      var f = el("button", { "class": "b", type: "button", text: "Fermer" }); f.onclick = close; b.appendChild(el("div", { "class": "act" }, [f])); return;
    }
    var box = shell("", "");
    box._sub.innerHTML = "<span class='spin'></span>Chargement de vos dossiers et tags, vérification des doublons (10 à 20 s)…";
    loadContext().then(function () { return buildDoiIndex().catch(function () { return {}; }); }).then(function () { form(payload.items); })
      .catch(function (e) { box.appendChild(el("p", { "class": "status ko", text: "Erreur : " + e.message })); });
  }

  function fillSel(x, value, emptyLabel) {
    x.innerHTML = ""; x.appendChild(el("option", { value: "", text: emptyLabel }));
    state.lists.forEach(function (l) { x.appendChild(el("option", { value: l.id, text: l.path })); });
    x.value = value || ""; x.classList.toggle("empty", !x.value);
  }

  function form(items) {
    var box = shell("", items.length > 1 ? items.length + " articles à valider." : "Vérifiez les dossiers et les tags, puis envoyez.");
    var dl = el("datalist", { id: "vrc-tags" }); state.tags.forEach(function (t) { dl.appendChild(el("option", { value: t })); }); box.appendChild(dl);
    var allSels = [];
    var rows = items.map(function (it) {
      var wanted = [it.dossier].concat(it.dossiers || []).filter(Boolean).map(function (d) { return d.toLowerCase(); }).filter(function (d, i, a) { return a.indexOf(d) === i; });
      var ids = wanted.map(function (d) { return state.byPath[d]; });
      var missing = wanted.filter(function (d, i) { return !ids[i]; });
      ids = ids.filter(Boolean);
      if (!ids.length && state.byPath["à trier"]) ids = [state.byPath["à trier"]];
      var sels = [el("select"), el("select"), el("select")];
      sels.forEach(function (x, i) { fillSel(x, ids[i], i ? "— Aucun —" : "— Aucun dossier —"); x.onchange = function () { x.classList.toggle("empty", !x.value); }; allSels.push(x); });

      /* Nouveau dossier */
      var nfParent = el("select"), nfName = el("input", { type: "text", placeholder: "Nom du dossier" }), nfGo = el("button", { "class": "b go sm", type: "button", text: "Créer" });
      var nf = el("div", { "class": "nf" }, [el("label", {}, ["Dans le dossier", nfParent]), el("label", {}, ["Nom", nfName]), nfGo]);
      var nfBtn = el("button", { "class": "lk", type: "button", text: "＋ Créer un nouveau dossier" });
      nfBtn.onclick = function () { fillSel(nfParent, sels[0].value && state.byPath["à trier"] !== sels[0].value ? sels[0].value : "", "— Racine de la bibliothèque —"); nf.classList.toggle("on"); if (nf.classList.contains("on")) nfName.focus(); };
      nfName.onkeydown = function (e) { if (e.key === "Enter") nfGo.click(); };
      nfGo.onclick = function () {
        var name = nfName.value.trim(); if (!name) { nfName.focus(); return; }
        nfGo.disabled = true; nfGo.textContent = "Création…";
        createList(name, nfParent.value).then(function (newId) {
          allSels.forEach(function (x) { fillSel(x, x.value, x === x.parentNode.parentNode.querySelector("select") ? "— Aucun dossier —" : "— Aucun —"); });
          var target = sels.filter(function (x) { return !x.value || x.value === state.byPath["à trier"]; })[0] || sels[2];
          target.value = newId; target.classList.remove("empty");
          nf.classList.remove("on"); nfName.value = ""; status.className = "status ok"; status.textContent = "Dossier « " + name + " » créé ✓";
        }, function (e) { status.className = "status ko"; status.textContent = "Création impossible : " + e.message; })
          .then(function () { nfGo.disabled = false; nfGo.textContent = "Créer"; });
      };

      var tags = el("input", { type: "text", list: "vrc-tags", value: (it.tags || []).join(", "), placeholder: "#molécule, #autre (séparés par des virgules)" });
      var chips = el("div", { "class": "chips" });
      function drawChips() { chips.innerHTML = ""; parseTags(tags.value).forEach(function (t) { chips.appendChild(el("span", { text: t })); }); }
      tags.oninput = drawChips; drawChips();
      var inc = el("input", { type: "checkbox" }); inc.checked = true;
      var dup = it.doi && state.doiIndex && state.doiIndex[it.doi.toLowerCase()];
      var status = el("div", { "class": "status" });
      var card = el("div", { "class": "art" }, [
        el("div", {}, [el("div", { "class": "m", text: (it.revue || "") + (it.date ? " · " + it.date : "") }), el("div", { "class": "t", text: it.titre })]),
        dup ? el("div", { "class": "warn", text: "Déjà dans votre bibliothèque : il sera seulement rangé et tagué, pas réimporté." }) : null,
        !it.doi ? el("div", { "class": "warn", text: "Pas de DOI transmis : il sera recherché dans Crossref à partir du titre." }) : null,
        missing.length ? el("div", { "class": "warn", text: "Dossier proposé introuvable (« " + missing.join(" », « ") + " ») : choisissez-en un ou créez-le." }) : null,
        el("div", { "class": "fl" }, [el("div", { "class": "k", text: "Dossiers" }),
          el("div", { "class": "fr" }, [el("span", { text: "Principal" }), sels[0]]),
          el("div", { "class": "fr" }, [el("span", { text: "2e dossier" }), sels[1]]),
          el("div", { "class": "fr" }, [el("span", { text: "3e dossier" }), sels[2]]),
          nfBtn, nf]),
        el("div", { "class": "fl" }, [el("div", { "class": "k", text: "Tags #" }), tags, chips]),
        items.length > 1 ? el("label", { "class": "inc" }, [inc, "Inclure cet article"]) : null,
        status
      ]);
      box.appendChild(card);
      return { it: it, sels: sels, tags: tags, inc: inc, status: status };
    });
    function parseTags(v) { return v.split(/[,;\s]+/).map(function (t) { return t.trim(); }).filter(Boolean).map(function (t) { return t.charAt(0) === "#" ? t : "#" + t; }); }
    var go = el("button", { "class": "b go", type: "button", text: "Envoyer vers ReadCube" });
    var cancel = el("button", { "class": "b", type: "button", text: "Annuler" });
    var act = el("div", { "class": "act" }, [cancel, go]);
    box.appendChild(act);
    cancel.onclick = close;
    go.onclick = function () {
      go.disabled = true; cancel.disabled = true; go.innerHTML = "<span class='spin'></span>Envoi en cours…";
      var todo = rows.filter(function (r) { return r.inc.checked; });
      var chain = Promise.resolve(), okN = 0, okKeys = [];
      todo.forEach(function (r) {
        chain = chain.then(function () {
          r.status.className = "status busy"; r.status.textContent = "Envoi…";
          var tags = parseTags(r.tags.value);
          var ids = [], names = []; r.sels.forEach(function (x) { if (x.value && ids.indexOf(x.value) < 0) { ids.push(x.value); names.push("« " + x.options[x.selectedIndex].text + " »"); } });
          return sendOne(r.it, ids, tags).then(function (res) {
            try { if (window.opener && r.it.key) window.opener.postMessage({ source: "veille-rc", key: r.it.key, ok: !!res.ok }, "https://drbertrand.github.io"); } catch (e) {}
            if (res.ok) { okN++; if (r.it.key) okKeys.push(r.it.key); r.status.className = "status ok"; r.status.textContent = (res.dup ? "Déjà présent : rangé" : "Importé et rangé") + (names.length ? " dans " + names.join(", ") : "") + (tags.length ? " · " + tags.join(" ") : "") + " ✓"; }
            else { r.status.className = "status ko"; r.status.textContent = "Échec : " + res.msg; }
          });
        });
      });
      chain.then(function () {
        go.textContent = okN + "/" + todo.length + " envoyé" + (okN > 1 ? "s" : "") + " ✓";
        cancel.disabled = false; cancel.textContent = "Fermer";
        try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
        if (okKeys.length) {
          var back = el("a", { "class": "back", href: "https://drbertrand.github.io/veille/#rcok=" + btoa(unescape(encodeURIComponent(JSON.stringify(okKeys)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), target: "_blank", text: "↩ Cocher sur la page de veille" });
          box.insertBefore(el("p", { "class": "backp" }, [back, " (si la coche verte n’apparaît pas sur la page)"]), act);
        }
      });
    };
  }

  window.__veilleRC = { open: open };
  open();
})();

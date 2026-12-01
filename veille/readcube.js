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
      var ls = r[0].lists || r[0], by = {};
      ls.forEach(function (l) { by[l.id] = l; });
      function path(id) { var l = by[id], p = []; while (l) { p.unshift(l.name); l = l.parent_id && by[l.parent_id]; } return p.join(" > "); }
      state.lists = ls.map(function (l) { return { id: l.id, path: path(l.id) }; }).sort(function (a, b) { return a.path.localeCompare(b.path, "fr"); });
      state.lists.forEach(function (l) { state.byPath[l.path.toLowerCase()] = l.id; });
      state.tags = ((r[1] && r[1].tags) || []).filter(function (t) { return t.charAt(0) === "#"; });
    });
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

  /* ---------- Interface ---------- */
  var css = "#vrc{position:fixed;inset:0;z-index:2147483646;background:rgba(10,20,16,.45);display:grid;place-items:center;font:14px/1.45 system-ui,-apple-system,Segoe UI,sans-serif;color:#15211d}" +
    "#vrc .box{background:#fff;border-radius:12px;width:min(760px,94vw);max-height:88vh;overflow:auto;box-shadow:0 20px 60px rgba(0,0,0,.3);padding:22px 24px;display:grid;gap:16px}" +
    "#vrc h2{margin:0;font:600 20px Georgia,serif}#vrc .sub{color:#5a6a64;margin:-8px 0 0}" +
    "#vrc .art{border:1px solid #d9e0dc;border-left:3px solid #1d6b4e;border-radius:10px;padding:14px;display:grid;gap:8px}" +
    "#vrc .t{font-weight:600}#vrc .m{color:#5a6a64;font-size:12px;font-family:ui-monospace,Menlo,monospace;text-transform:uppercase;letter-spacing:.04em}" +
    "#vrc label{display:grid;gap:4px;font-size:12px;color:#5a6a64}#vrc select,#vrc input[type=text]{font:14px system-ui;padding:7px 10px;border:1px solid #d9e0dc;border-radius:8px;color:#15211d;background:#fff;width:100%;box-sizing:border-box}" +
    "#vrc .row{display:grid;grid-template-columns:1fr 1fr;gap:10px}@media(max-width:600px){#vrc .row{grid-template-columns:1fr}}" +
    "#vrc .backp{margin:12px 0 0;font:13px system-ui;color:#5a6a64}#vrc .back{color:#1d6b4e;font-weight:600}" +
    "#vrc .act{display:flex;gap:10px;justify-content:flex-end;align-items:center}#vrc button{font:500 14px system-ui;border-radius:99px;padding:8px 16px;cursor:pointer;border:1px solid #d9e0dc;background:#fff;color:#15211d}" +
    "#vrc button.go{background:#1d6b4e;border-color:#1d6b4e;color:#fff}#vrc button:disabled{opacity:.5;cursor:default}" +
    "#vrc .warn{color:#9a5b1e;font-size:13px}#vrc .ok{color:#1d6b4e;font-weight:500}#vrc .ko{color:#b0451f;font-weight:500}#vrc .inc{display:flex;gap:6px;align-items:center;font-size:13px;color:#15211d}";

  function el(tag, attrs, kids) {
    var e = document.createElement(tag);
    for (var k in (attrs || {})) { if (k === "text") e.textContent = attrs[k]; else if (k === "html") e.innerHTML = attrs[k]; else e.setAttribute(k, attrs[k]); }
    (kids || []).forEach(function (c) { if (c) e.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return e;
  }

  var root;
  function close() { if (root) root.remove(); root = null; }
  function shell(title, sub) {
    close();
    if (!document.getElementById("vrc-css")) document.head.appendChild(el("style", { id: "vrc-css", text: css }));
    var box = el("div", { "class": "box" }, [el("h2", { text: title }), sub ? el("p", { "class": "sub", text: sub }) : null]);
    root = el("div", { id: "vrc" }, [box]);
    root.addEventListener("click", function (e) { if (e.target === root) close(); });
    document.body.appendChild(root);
    return box;
  }

  function open() {
    var payload = readPayload();
    if (!payload || !(payload.items || []).length) {
      var b = shell("Ajouter à ReadCube", "Aucun article à ajouter. Cliquez sur « → ReadCube » à côté d'un article de la page de veille, puis sur ce marque-page.");
      b.appendChild(el("div", { "class": "act" }, [el("button", { text: "Fermer" })])); b.querySelector("button").onclick = close; return;
    }
    var box = shell("Ajouter à ReadCube", "Chargement de vos dossiers, de vos tags et vérification des doublons (10 à 20 secondes)…");
    loadContext().then(function () { return buildDoiIndex().catch(function () { return {}; }); }).then(function () { form(payload.items); })
      .catch(function (e) { box.appendChild(el("p", { "class": "ko", text: "Erreur : " + e.message })); });
  }

  function form(items) {
    var box = shell("Ajouter à ReadCube", items.length > 1 ? items.length + " articles à valider." : "Vérifiez le dossier et les tags, puis envoyez.");
    var dl = el("datalist", { id: "vrc-tags" }); state.tags.forEach(function (t) { dl.appendChild(el("option", { value: t })); }); box.appendChild(dl);
    var rows = items.map(function (it) {
      var sel = el("select"), wanted = (it.dossier || "").toLowerCase(), found = false;
      sel.appendChild(el("option", { value: "", text: "— Aucun dossier —" }));
      state.lists.forEach(function (l) { var o = el("option", { value: l.id, text: l.path }); if (l.path.toLowerCase() === wanted) { o.selected = true; found = true; } sel.appendChild(o); });
      if (!found) { var tr = state.byPath["à trier"]; if (tr) sel.value = tr; }
      var extra = (it.dossiers || []).slice(1);
      function mkSel(want) { var x = el("select"); x.appendChild(el("option", { value: "", text: "— Aucun —" })); state.lists.forEach(function (l) { var o = el("option", { value: l.id, text: l.path }); if (want && l.path.toLowerCase() === want.toLowerCase()) o.selected = true; x.appendChild(o); }); return x; }
      var sel2 = mkSel(extra[0]), sel3 = mkSel(extra[1]);
      var tags = el("input", { type: "text", list: "vrc-tags", value: (it.tags || []).join(", "), placeholder: "#molécule, #autre (séparés par des virgules)" });
      var inc = el("input", { type: "checkbox" }); inc.checked = true;
      var dup = it.doi && state.doiIndex && state.doiIndex[it.doi.toLowerCase()];
      var status = el("div");
      var card = el("div", { "class": "art" }, [
        el("div", { "class": "m", text: (it.revue || "") + (it.date ? " · " + it.date : "") }),
        el("div", { "class": "t", text: it.titre }),
        dup ? el("div", { "class": "warn", text: "Déjà dans votre bibliothèque : il sera seulement rangé et tagué, pas réimporté." }) : null,
        !it.doi ? el("div", { "class": "warn", text: "Pas de DOI transmis : il sera recherché dans Crossref à partir du titre." }) : null,
        it.dossier && !found ? el("div", { "class": "warn", text: "Dossier proposé introuvable (« " + it.dossier + " ») : vérifiez le choix." }) : null,
        el("div", { "class": "row" }, [el("label", {}, ["Dossier", sel]), el("label", {}, ["Tags #", tags])]),
        el("div", { "class": "row" }, [el("label", {}, ["2e dossier (facultatif)", sel2]), el("label", {}, ["3e dossier (facultatif)", sel3])]),
        items.length > 1 ? el("label", { "class": "inc" }, [inc, "Inclure cet article"]) : null,
        status
      ]);
      box.appendChild(card);
      return { it: it, sel: sel, sels: [sel, sel2, sel3], tags: tags, inc: inc, status: status };
    });
    var go = el("button", { "class": "go", text: items.length > 1 ? "Envoyer vers ReadCube" : "Envoyer vers ReadCube" });
    var cancel = el("button", { text: "Annuler" });
    box.appendChild(el("div", { "class": "act" }, [cancel, go]));
    cancel.onclick = close;
    go.onclick = function () {
      go.disabled = true; cancel.disabled = true; go.textContent = "Envoi en cours…";
      var todo = rows.filter(function (r) { return r.inc.checked; });
      var chain = Promise.resolve(), okN = 0, okKeys = [];
      todo.forEach(function (r) {
        chain = chain.then(function () {
          r.status.textContent = "Envoi…"; r.status.className = "";
          var tags = r.tags.value.split(/[,;\s]+/).map(function (t) { return t.trim(); }).filter(Boolean).map(function (t) { return t.charAt(0) === "#" ? t : "#" + t; });
          var ids = [], names = []; r.sels.forEach(function (x) { if (x.value && ids.indexOf(x.value) < 0) { ids.push(x.value); names.push("« " + x.options[x.selectedIndex].text + " »"); } });
          return sendOne(r.it, ids, tags).then(function (res) {
            try { if (window.opener && r.it.key) window.opener.postMessage({ source: "veille-rc", key: r.it.key, ok: !!res.ok }, "https://drbertrand.github.io"); } catch (e) {}
            if (res.ok) { okN++; if (r.it.key) okKeys.push(r.it.key); r.status.className = "ok"; r.status.textContent = (res.dup ? "Déjà présent : rangé" : "Importé et rangé") + (names.length ? " dans " + names.join(", ") : "") + (tags.length ? " · " + tags.join(" ") : "") + " ✓"; }
            else { r.status.className = "ko"; r.status.textContent = "Échec : " + res.msg; }
          });
        });
      });
      chain.then(function () {
        go.textContent = okN + "/" + todo.length + " envoyé" + (okN > 1 ? "s" : "");
        cancel.disabled = false; cancel.textContent = "Fermer";
        try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
        if (okKeys.length) {
          var back = el("a", { "class": "back", href: "https://drbertrand.github.io/veille/#rcok=" + btoa(unescape(encodeURIComponent(JSON.stringify(okKeys)))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""), target: "_blank", text: "↩ Cocher sur la page de veille" });
          box.appendChild(el("p", { "class": "backp" }, [back, " (si la coche verte n’apparaît pas sur la page)"]));
        }
      });
    };
  }

  window.__veilleRC = { open: open };
  open();
})();

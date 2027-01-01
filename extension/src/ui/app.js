import { icon } from "./icons.js";
import { profile } from "../research/network.js";
import { verify, authorWorks } from "../research/identity.js";
import { t } from "./i18n.js";
import {
  invalidCitation,
  uid,
  doi,
  selectUnique,
  parseBib,
  bib,
  reference,
  issues,
  rekey,
} from "../literature/core.js";
import { readPDF, current } from "../pdf/services.js";
import { lookup, linked, online, collaborators } from "../research/catalog.js";
const inPanel = location.pathname.endsWith("/panel.html");
const $ = (s) => document.querySelector(s);
const esc = (v) =>
  String(v ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll('"', "&quot;");
const btn = (id, label, cls = "") =>
  '<button data-do="' +
  esc(id) +
  '" class="' +
  cls +
  '">' +
  (["copy", "wide"].includes(id) ? icon(id) : "") +
  esc(label) +
  "</button>";
const link = (url, label) =>
  '<a rel="noreferrer" target="_blank" href="' +
  esc(url) +
  '">' +
  esc(label) +
  " ↗</a>";
const field = (id, val = "", hint = t(id)) =>
  '<input id="' +
  id +
  '" aria-label="' +
  esc(hint) +
  '" placeholder="' +
  esc(hint) +
  '" value="' +
  esc(val) +
  '">';
const tools = (s) => '<div class="tools">' + s + "</div>";
const card = (s) => "<article>" + s + "</article>";
const heading = (s) => "<h2>" + esc(s) + "</h2>";
const note = (s) => "<small>" + esc(s) + "</small>";
const empty = (s) => '<div class="empty">' + esc(s) + "</div>";
const enc = encodeURIComponent;
function stars(count) {
  return Array.from(
    { length: count },
    (_, i) =>
      '<i style="left:' +
      ((i * 37.1 + 6) % 97) +
      "%;top:" +
      ((i * i * 3.3 + i * 7.7 + 6) % 93) +
      "%;animation-delay:-" +
      i * 1.37 +
      "s;animation-duration:" +
      (4 + (i % 5)) +
      's"></i>',
  ).join("");
}
$(".sky").innerHTML = stars(28);
const db = await new Promise((resolve, reject) => {
  const req = indexedDB.open("AstroLitGraph", 1);
  req.onupgradeneeded = () => req.result.createObjectStore("local");
  req.onsuccess = () => resolve(req.result);
  req.onerror = () => reject(req.error);
});
const load = (k) =>
  new Promise((resolve, reject) => {
    const req = db.transaction("local").objectStore("local").get(k);
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
const save = (k, v) =>
  new Promise((resolve, reject) => {
    const tx = db.transaction("local", "readwrite");
    tx.objectStore("local").put(v, k);
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error);
  });
let papers = await load("papers"),
  rows = await load("rows"),
  p = papers[0];
const wideMode = location.hash.startsWith("#graph");
const selectedId = location.hash.split("/")[1];
if (selectedId) p = papers.find((x) => x.id === selectedId) || p;
let home = false;
let citePanel = rows.length && !p ? "library" : "paper",
  reading = false,
  paused = localStorage.pause === "1",
  failed = false;
const scrollByTab = new Map();
let tab = wideMode
    ? 4
    : p
      ? Number(localStorage.lastTab || 0)
      : rows.length
        ? 1
        : 0,
  format = localStorage.citeStyle || "BibTeX",
  filter = "",
  page = 0,
  review = false,
  sort = false;

let person = -1,
  expanded = false,
  match,
  results = [],
  preview = "",
  timer;
let flags = issues(rows);
const fields = [
  "title",
  "author",
  "year",
  "journal",
  "doi",
  "eprint",
  "bibcode",
  "key",
];
const styles = [
  "BibTeX",
  "GB/T 7714-2015",
  "APA",
  "MLA",
  "Chicago",
  "citep",
  "citet",
];
function notify(s) {
  clearTimeout(timer);
  const loading = s === t("busy") || s === t("searching");
  $("#status").hidden = !loading;
  $("#status").textContent = loading ? s : "";
  if (loading) s = "";
  $("#notice").dataset.kind = [t("ready"), t("done")].includes(s)
    ? "ok"
    : "info";
  $("#notice").textContent = s;
  $("#notice").hidden = !s;
  if (s != t("busy") && s != t("searching"))
    timer = setTimeout(() => ($("#notice").hidden = true), 4500);
}
async function run(fn) {
  try {
    await fn();
  } catch (e) {
    if (!navigator.onLine) {
      connected();
      return;
    }
    if (/429|timeout|Failed to fetch/i.test(e.message)) {
      notify(t("down"));
      return;
    }
    notify(t("error") + " · " + e.message);
    console.error(e);
  }
}
function activate(obj) {
  home = false;
  resetView();
  focused = false;
  edge = -1;
  p = obj;
  failed = false;
  citePanel = "paper";
  scrollByTab.clear();
  person = -1;
  expanded = false;
  match = null;
  results = [];
  tab = 0;
  papers = [p, ...papers.filter((x) => x.id !== p.id)];
  return save("papers", papers);
}
async function persist() {
  preview = "";
  flags = issues(rows);
  await save("rows", rows);
}
function connected() {
  if (navigator.onLine) return true;
  notify("");
  const dialog = $("#offline");
  dialog.innerHTML =
    heading(t("offline")) +
    '<form method="dialog"><button class="primary">' +
    t("approve") +
    "</button></form>";
  if (!dialog.open) dialog.showModal();
  return false;
}
window.addEventListener("offline", connected);
window.addEventListener("online", () => {
  $("#offline").close();
  if (p && !p.source && tab === 0) run(() => enrich(p));
});
async function importOnline(obj) {
  await activate(obj);
  render();
  await enrich(obj);
}
let request = 0;
async function enrich(target) {
  const seq = ++request;
  if (!connected()) return;
  if (
    /\.pdf$/i.test(target.title) ||
    (!target.doi && !target.eprint && !target.title)
  ) {
    notify(t("empty"));
    return;
  }
  match = null;
  failed = false;
  notify(t("searching"));
  let answer;
  try {
    answer = await lookup(target);
  } catch (err) {
    if (seq === request && target === p && connected()) {
      failed = t("down");
      notify("");
      render();
    }
    return;
  }
  if (seq !== request || target !== p) return;
  if (!answer) {
    failed = t("none");
    notify("");
    render();
    return;
  }
  if (answer.review) {
    match = answer.result;
    tab = 0;
    notify(t("verify"));
    render();
    return;
  }
  const { result } = answer;
  if (!result.people.length) {
    delete result.people;
    delete result.author;
  }
  const previousTab = tab;
  await activate({
    ...target,
    ...result,
    key: target.raw ? target.key : result.key,
  });
  if (target.filename && !invalidCitation(p)) {
    let repaired = false;
    rows = rows.map((row) => {
      if (
        !invalidCitation(row) ||
        row.title !== target.filename ||
        row.author ||
        row.doi ||
        !/^paper\d+$/.test(row.key)
      )
        return row;
      repaired = true;
      return { ...p, id: row.id, key: row.key, skip: row.skip };
    });
    if (repaired) await persist();
  }
  tab = previousTab === 0 && p.people?.length ? 4 : previousTab;
  notify("");
  render();
}
async function importPDF(file) {
  const progress = $("#progress");
  notify(t("busy"));
  let early, job;
  try {
    const entry = await readPDF(
      file,
      (i, n) => {
        if (!i) notify("");
        progress.hidden = false;
        progress.innerHTML =
          icon("paper") +
          "<span>" +
          t("scanning") +
          "</span><b>" +
          i +
          " / " +
          n +
          "</b><progress max='" +
          n +
          "' value='" +
          i +
          "'></progress>";
      },
      async (cover) => {
        const old = papers.find(
          (x) =>
            invalidCitation(x) && x.title === file.name && !x.author && !x.doi,
        );
        if (old) cover.id = old.id;
        early = cover;
        await activate(cover);
        render();
        job = enrich(cover);
      },
      async (evidence, count) => {
        const current = papers.find((x) => x.id === early.id);
        if (current) {
          Object.assign(current, evidence, { ocrCount: count });
          await save("papers", papers);
          if (current === p && [2, 3].includes(tab)) render();
        }
      },
    );
    if (!early) return await importOnline(entry);
    await job;
    const current = papers.find((x) => x.id === early.id);
    if (current) {
      Object.assign(current, {
        data: entry.data,
        software: entry.software,
        links: entry.links,
        ocrCount: entry.ocrCount,
      });
      await save("papers", papers);
    }
  } finally {
    progress.hidden = true;
  }
}
async function ingest(files) {
  if (!files.length) return;
  if (reading) {
    notify(t("fileBusy"));
    return;
  }
  if (files.some((f) => !/[.](pdf|bib)$/i.test(f.name))) {
    notify(t("invalidFile"));
    return;
  }
  reading = true;
  try {
    await readFiles(files);
  } finally {
    reading = false;
    render();
  }
}
async function readFiles(files) {
  const failures = [];
  notify(t("busy"));
  for (const f of files) {
    if (/\.bib$/i.test(f.name)) {
      rows.push(...parseBib(await f.text()));
      await persist();
      tab = 1;
      citePanel = "library";
      filter = "";
      page = 0;
      review = false;
    } else {
      try {
        await importPDF(f);
      } catch (error) {
        if (!["InvalidPDFException", "PasswordException"].includes(error.name)) throw error;
        const key = error.name === "PasswordException" ? "lockedPDF" : "invalidPDF";
        failures.push(f.name + " · " + t(key));
      }
    }
  }
  if (failures.length) notify(failures.join(" · "));
  else if (tab === 1) notify("");
  render();
}
function paperView() {
  const settings =
    '<div class="privacy">' + icon("lock") + note(t("privacy")) + "</div>";
  const manual =
    '<form id="lookupForm">' +
    heading(t("input")) +
    '<div class="lookup">' +
    field("identifier", "", t("id")) +
    '<button class="primary" type="submit">' +
    icon("search") +
    t("find") +
    "</button></div></form>";
  if (!p || home)
    return (
      '<section class="intro"><h1>' +
      t("welcome") +
      "</h1>" +
      note(t("intro")) +
      '</section><button class="drop" data-do="choose">' +
      icon("upload") +
      "<strong>" +
      t("importHint") +
      "</strong><span>PDF · .bib</span></button>" +
      manual +
      settings +
      (papers.length ? '<section class="history">' + heading(t("resumePaper")) +
        papers.slice(0, 3).map((item, i) =>
          '<button data-do="open:' + i + '"><span>' +
          esc(item.title || item.doi || item.filename || item.key) +
          '</span><small>' + esc(item.year || "") + ' ›</small></button>'
        ).join("") + '</section>' : "")
    );
  const q = enc(p.title || p.doi || p.key);
  const urls =
    link(
      "https://ui.adsabs.harvard.edu/search/q=" +
        enc(p.bibcode || p.doi || p.title),
      "ADS",
    ) +
    link("https://scholar.google.com/scholar?q=" + q, "Scholar") +
    (p.doi
      ? link("https://doi.org/" + enc(p.doi).replace("%2F", "/"), "DOI")
      : "") +
    (p.eprint ? link("https://arxiv.org/abs/" + enc(p.eprint), "arXiv") : "");
  return (
    card(
      (failed ? tools(note(failed) + btn("lookup", t("again"))) : "") +
        (p.empty ? note(t("empty")) : "") +
        "<h1>" +
        esc(p.title || p.doi || p.key) +
        "</h1>" +
        note(
          [p.journal, p.year, p.bibcode, p.doi].filter(Boolean).join(" · "),
        ) +
        "<p>" +
        esc(
          (p.author || "").split(" and ").slice(0, 8).join(", ") +
            (p.people?.length > 8 ? " …" : ""),
        ) +
        "</p>" +
        note(
          [p.source, p.ocrCount ? "OCR · " + p.ocrCount + " " + t("page") : ""]
            .filter(Boolean)
            .join(" · "),
        ) +
        tools(urls) +
        tools(
          btn("lookup", t("metadata")) +
            (invalidCitation(p)
              ? note(t("incomplete"))
              : btn("cite", t("cite"), "primary")),
        ) +
        (p.abstract
          ? "<details><summary>" +
            t("abstract") +
            "</summary>" +
            esc(p.abstract) +
            "</details>"
          : ""),
    ) +
    (match
      ? card(
          note(t("verify")) +
            heading(match.title) +
            note([match.author, match.year, match.doi].join(" · ")) +
            btn("apply", t("apply"), "primary"),
        )
      : "") +
    "<details><summary>" +
    t("edit") +
    "</summary>" +
    fields
      .map((k) => "<label>" + esc(t(k)) + field(k, p[k]) + "</label>")
      .join("") +
    btn("edit", t("save")) +
    "</details>" +
    '<details class="library"><summary>' +
    t("library") +
    " · " +
    papers.length +
    "</summary>" +
    papers
      .map((x, i) =>
        tools(
          btn("open:" + i, x.title || x.doi || x.key) +
            btn("remove:" + i, "× " + t("remove")),
        ),
      )
      .join("") +
    "</details>" +
    manual +
    settings
  );
}
function citationView() {
  const total = rows.filter((x) => !x.extra).length;
  if (!p) citePanel = "library";
  const switcher =
    '<div class="segments">' +
    (p
      ? btn(
          "section:paper",
          t("currentPaper"),
          citePanel === "paper" ? "active" : "",
        )
      : "") +
    btn(
      "section:library",
      t("citations") + " · " + total,
      citePanel === "library" ? "active" : "",
    ) +
    "</div>";
  if (citePanel === "paper")
    return (
      switcher +
      (p && invalidCitation(p)
        ? card(
            note(t("incomplete")) +
              tools(btn("pdf", t("pdf")) + btn("tab:0", t("edit"))),
          )
        : p
          ? card(
              heading(p.title || p.key) +
                tools(
                  '<select aria-label="Style" id="format">' +
                    styles
                      .map(
                        (s) =>
                          "<option " +
                          (s == format ? "selected" : "") +
                          ">" +
                          s +
                          "</option>",
                      )
                      .join("") +
                    "</select>" +
                    btn("copy", t("copy")) +
                    btn("cite", t("cite")),
                ) +
                '<pre id="formatted">' +
                esc(
                  styles.slice(1, 5).includes(format)
                    ? t("busy")
                    : reference(p, format),
                ) +
                "</pre>" +
                note(t("style")) +
                tools(
                  btn("references", t("refs")) +
                    btn(
                      "citations",
                      t("cited") + (p.count != null ? " · " + p.count : ""),
                    ),
                ) +
                note(t("adsnote")) +
                (results.length
                  ? "<details open><summary>OpenAlex · " +
                    results.length +
                    "</summary>" +
                    btn("batch", t("cite")) +
                    results
                      .map((x, i) =>
                        tools(
                          btn("result:" + i, "+") +
                            link(
                              "https://openalex.org/" + enc(x.wid),
                              x.title || x.key,
                            ),
                        ),
                      )
                      .join("") +
                    "</details>"
                  : ""),
            )
          : "")
    );
  return (
    switcher +
    (rows.length
      ? card(
          heading("BibTeX · " + rows.filter((x) => !x.extra).length) +
            note(t("explain")) +
            field("search", filter, t("search")) +
            tools(
              btn("all", t("all")) +
                btn("clear", t("clear")) +
                btn("dedup", t("dedup")) +
                btn("only", (review ? "✓ " : "") + t("only")) +
                btn("sort", t("sort")),
            ) +
            '<div id="summary"></div>' +
            tools(
              btn("preview", t("preview"), "primary") +
                btn("reset", t("reset")),
            ) +
            (preview
              ? "<pre>" +
                esc(preview.slice(0, 3000)) +
                (preview.length > 3000 ? "…" : "") +
                "</pre>" +
                btn("download", t("export"), "primary")
              : ""),
        ) + '<div id="list"></div>'
      : card(
          heading(t("noCites")) +
            btn("bib", t("bib")) +
            (p && !invalidCitation(p) ? btn("cite", t("cite"), "primary") : ""),
        ))
  );
}
function filteredRows() {
  return rows.filter(
    (x) =>
      !x.extra &&
      (!review || flags.has(x.id)) &&
      [x.key, x.title, x.author, x.doi]
        .join(" ")
        .toLowerCase()
        .includes(filter.toLowerCase()),
  );
}
function list() {
  const found = filteredRows();
  if (sort) found.sort((a, b) => Number(b.year || 0) - Number(a.year || 0));
  const last = Math.max(0, Math.ceil(found.length / 20) - 1);
  page = Math.min(page, last);
  $("#summary").textContent =
    t("review") +
    " " +
    flags.size +
    " · " +
    t("selected") +
    " " +
    rows.filter((x) => !x.extra && !x.skip).length;
  if (!found.length) {
    $("#list").innerHTML = empty(t("noMatch"));
    return;
  }
  $("#list").innerHTML =
    found
      .slice(page * 20, page * 20 + 20)
      .map((x) => {
        const reasons = [...(flags.get(x.id) || [])]
          .map((s) => s.replace(/^\w+/, (k) => t(k)))
          .join(" · ");
        return (
          '<article class="' +
          (reasons ? "warn" : "") +
          '"><label><input type="checkbox" data-id="' +
          x.id +
          '" ' +
          (x.skip ? "" : "checked") +
          "> <b>" +
          esc(x.key) +
          "</b></label>" +
          esc(x.title) +
          note([x.author, x.year, x.doi].filter(Boolean).join(" · ")) +
          (reasons ? note(reasons) : "") +
          tools(
            btn("rename:" + x.id, t("rename")) +
              btn("paper:" + x.id, t("select")),
          ) +
          "<details><summary>BibTeX</summary><pre>" +
          esc(invalidCitation(x) ? t("incomplete") : bib(x)) +
          "</pre></details></article>"
        );
      })
      .join("") +
    (last
      ? tools(
          (page ? btn("prev", t("prev")) : "") +
            (page + 1) +
            " / " +
            (last + 1) +
            (page < last ? btn("next", t("next")) : ""),
        )
      : "");
}
function science() {
  if (!p.data)
    return card(note(t("pdfonly")) + btn("pdf", t("pdf"), "primary"));
  if (tab == 2) {
    const counts = new Map([["allEvidence", p.data.length]]);
    for (const d of p.data) counts.set(d.status, (counts.get(d.status) || 0) + 1);
    const filters = [...counts].map(([key, count]) =>
      '<button data-do="evidence:' + key + '" aria-pressed="' + (key === "allEvidence") +
      '">' + t(key) + ' <b>' + count + '</b></button>'
    ).join("");
    return '<section class="evidenceHead">' + heading(t("sources")) +
      note(p.title || p.doi) + note(t("evidence")) +
      (counts.size > 2 ? tools(filters) : "") + '</section>' +
      (p.data.map((d) =>
        '<article class="excerpt" data-status="' + esc(d.status) + '">' +
        tools(heading(d.name === "Data" ? t("statement") : d.name) +
          '<span class="access">' + esc(t(d.status)) + '</span>') +
        '<blockquote>' + esc(d.quote) + '</blockquote><footer>' +
        note(t("excerpt") + " · " + t("page") + " " + d.page) +
        (d.url ? link(d.url, t("portal")) : "") + '</footer></article>'
      ).join("") || empty(t("noClues")));
  }
  return card(
    heading(t("software")) +
      tools(
        [...new Set(p.software.map((v) => v.toLowerCase()))]
          .map(
            (k) =>
              '<span class="chip">' +
              esc(p.software.find((v) => v.toLowerCase() === k)) +
              "</span>",
          )
          .join("") || note(t("unknown")),
      ) +
      heading(t("links")) +
      p.links.map((u) => link(u, u)).join("") +
      note(t(p.links.length ? "check" : "missing")),
  );
}
const checks = new WeakMap();
function verifyGraph(paper) {
  if (
    !paper.people?.length ||
    !doi(paper.doi) ||
    checks.has(paper) ||
    !navigator.onLine
  )
    return;
  checks.set(paper, "checking");
  verify(paper)
    .then((list) => {
      checks.set(paper, list);
    })
    .catch(() => checks.set(paper, "failed"))
    .finally(() => {
      if (p === paper && tab === 4) render();
    });
}
function people() {
  return p.people?.length
    ? p.people.map((a, i) => {
        const proof = checks.get(p);
        return {
          name: a.name,
          unit: a.unit,
          ...(Array.isArray(proof) ? proof[i] : {}),
        };
      })
    : (p.author || "")
        .split(/ and /i)
        .filter(Boolean)
        .map((name) => ({ name }));
}
const view = { scale: 1, x: 0, y: 0 };
function resetView() {
  Object.assign(view, { scale: 1, x: 0, y: 0 });
}
function transformView() {
  const plane = $(".plane");
  if (!plane) return;
  plane.style.transform =
    "translate(" + view.x + "px," + view.y + "px) scale(" + view.scale + ")";
  $("#zoomLevel").textContent = Math.round(view.scale * 100) + "%";
}
function bindMap() {
  const net = $(".net");
  transformView();
  let drag;
  net.onpointerdown = (e) => {
    if (e.button || e.target.closest("button")) return;
    net.setPointerCapture(e.pointerId);
    drag = [e.clientX - view.x, e.clientY - view.y];
  };
  net.onpointermove = (e) => {
    if (!drag) return;
    view.x = e.clientX - drag[0];
    view.y = e.clientY - drag[1];
    transformView();
  };
  net.onlostpointercapture = () => (drag = null);
  const search = $("#authorQuery");
  search.oninput = () => {
    const q = search.value.trim().toLowerCase();
    $("#matches").innerHTML = q
      ? people()
          .map((a, i) => [a.name, i])
          .filter(([name]) => name.toLowerCase().includes(q))
          .slice(0, 15)
          .map(([name, i]) => btn("person:" + i, name))
          .join("") || note(t("noMatch"))
      : "";
  };
  search.onkeydown = (e) => {
    if (e.key === "Enter") $("#matches button")?.click();
    if (e.key === "Escape") {
      search.value = "";
      search.oninput();
    }
  };
}

let focused = false,
  edge = -1;
const pool = new Map();
function publications(works) {
  return works
    .map(
      (w) =>
        '<div class="publication">' +
        note(
          [
            w.year,
            w.current ? t("thisWork") : "",
            w.first ? t("lead") : "",
            w.inferred ? "≈ " + t("inferred") : "",
          ]
            .filter(Boolean)
            .join(" · "),
        ) +
        (doi(w.id) ? link("https://doi.org/" + w.id, w.title) : esc(w.title)) +
        note(w.unit || "") +
        "</div>",
    )
    .join("");
}
function relationship(x, i) {
  const years = x.works.map((w) => w.year).filter(Boolean);
  const period = [...new Set([years.at(-1), years[0]])]
    .filter(Boolean)
    .join("–");
  return (
    '<details class="evidence" id="edge' +
    i +
    '" ' +
    (i === edge ? "open" : "") +
    "><summary><span>" +
    x.works.length +
    " ×</span>" +
    esc(x.name) +
    (period ? " <small> · " + esc(period) + "</small>" : "") +
    "</summary>" +
    note([x.unit].filter(Boolean).join(" · ")) +
    publications(x.works) +
    (x.slot != null ? btn("person:" + x.slot, t("focusProfile")) : "") +
    "</details>"
  );
}
function dossier(a, authors, info) {
  const id = a.orcid;
  const paperChecks = checks.get(p);
  const loading = paperChecks === "checking" || pool.get(id) === "loading";
  const failed =
    paperChecks === "failed" ||
    pool.get(id) === "failed" ||
    paperChecks?.partial;
  const peers = info.peers;
  const affiliation = info.works.find((w) => w.unit);
  const years = info.works.map((w) => w.year).filter(Boolean);
  const span = [...new Set([years.at(-1), years[0]])].filter(Boolean).join("–");
  const groups = [
    ["team", true],
    ["outside", false],
  ]
    .map(([key, team]) => {
      const list = peers
        .map((x, i) => ((x.slot != null) === team ? relationship(x, i) : ""))
        .join("");
      return (
        '<h3 class="groupLabel">' +
        t(key) +
        " · " +
        peers.filter((x) => (x.slot != null) === team).length +
        "</h3>" +
        (list || note(loading ? t("checking") : t("none")))
      );
    })
    .join("");
  return card(
    '<div class="row">' +
      heading(a.name) +
      note(t("position") + " " + (person + 1) + " / " + authors.length) +
      "</div>" +
      note(
        a.unit
          ? t("unit") + " · " + a.unit
          : affiliation
            ? affiliation.year + " · " + affiliation.unit
            : t("unit") + " · " + t("unknown"),
      ) +
      tools(
        (id
          ? link("https://orcid.org/" + id, id) + btn("recent", t("recent"))
          : note("ORCID · " + t(loading ? "checking" : "unverified"))) +
          link(
            "https://ui.adsabs.harvard.edu/search/q=" +
              enc('author:"' + a.name + '"'),
            "ADS",
          ),
      ) +
      (a.recent ? note(t("recent") + " · " + a.recent) : "") +
      (id
        ? '<details class="evidence"><summary>' +
          t(a.basis) +
          "</summary>" +
          a.proof
            .map((code) => link("https://doi.org/" + code, code))
            .join("<br>") +
          "</details>"
        : "") +
      (loading ? note(t("checking")) : "") +
      (failed
        ? tools(note(t("partialNetwork")) + btn("verify", t("retryId")))
        : "") +
      '<div class="profileStats"><span>' +
      esc(span) +
      "</span><span>" +
      t("sample") +
      " <strong>" +
      info.works.length +
      "</strong></span><span>" +
      t("outside") +
      " <strong>" +
      peers.filter((x) => x.slot == null).length +
      "</strong></span></div>" +
      (peers.length
        ? btn("focus", t(focused ? "backGraph" : "focus"), "primary")
        : "") +
      '<details class="evidence"><summary>' +
      t("evidenceWorks") +
      "</summary>" +
      publications(info.works) +
      "</details>" +
      note(t("evidenceHint")) +
      groups,
  );
}
function loadAuthor() {
  const author = people()[person],
    record = checks.get(p),
    target = p;
  const id = author?.orcid;
  if (!id || record?.anchors?.includes(id) || pool.has(id) || !navigator.onLine)
    return;
  pool.set(id, "loading");
  authorWorks(id)
    .then((rows) => pool.set(id, rows))
    .catch(() => pool.set(id, "failed"))
    .finally(() => {
      if (tab === 4 && p === target && people()[person]?.orcid === id) render();
    });
}

function graph() {
  const team = people(),
    a = team[person];
  const extra = pool.get(a?.orcid);
  const info = a
    ? profile(p, team, person, [
        ...(checks.get(p)?.works || []),
        ...(Array.isArray(extra) ? extra : []),
      ])
    : null;
  if (!info?.peers.length) focused = false;
  const authors = focused ? info.peers : team,
    n = Math.min(8, authors.length);
  if (!n) return empty(t("unknown")) + btn("lookup", t("metadata"));
  const size = n >= 7 ? 26 : n === 6 ? 29 : 32;
  const lines = Array.from(
    { length: n },
    (_, i) =>
      '<line stroke-width="' +
      (focused ? Math.min(6, 1 + Math.log2(authors[i].works.length)) : 1.5) +
      '"/>',
  ).join("");
  const indices = Array.from({ length: n }, (_, i) => i);
  if (!focused && person >= n) indices[n - 1] = person;
  const nodes = indices
    .map((i, slot) => {
      const a = authors[i];
      const angle = (Math.PI * 2 * slot) / n;
      const x = 50 + 32 * Math.sin(angle),
        y = 50 - 36 * Math.cos(angle);
      const name = a.name || "?";
      const label = name;
      const hue = [178, 203, 221, 184, 201][slot % 5];
      return (
        '<button class="bubble' +
        (focused && a.slot == null ? " external" : "") +
        '" data-do="' +
        (focused ? "edge:" : "person:") +
        i +
        '" aria-pressed="' +
        (i === (focused ? edge : person)) +
        '" aria-label="' +
        esc(name) +
        '" title="' +
        esc(name) +
        '" style="--h:' +
        hue +
        ";left:" +
        x +
        "%;top:" +
        y +
        "%;--size:" +
        size +
        '%"><span>' +
        esc(label) +
        "</span>" +
        (focused ? "<em>" + a.works.length + "</em>" : "") +
        "</button>"
      );
    })
    .join("");
  return (
    '<section class="graphhead"><div class="row">' +
    heading(
      focused
        ? a.name + " · " + t("together")
        : t("graphTitle") + " · " + authors.length,
    ) +
    (focused ? note("○ " + t("team") + "　◌ " + t("outside")) : "") +
    "</div>" +
    "<p>" +
    esc(focused ? t("expandHint") : p.title) +
    '</p></section><section class="map">' +
    '<div class="controls"><div class="finder">' +
    field("authorQuery", "", t("locate")) +
    '<div id="matches"></div></div><div class="zoom"><button data-do="minus" aria-label="' +
    t("minus") +
    '">−</button><output id="zoomLevel"></output><button data-do="plus" aria-label="' +
    t("plus") +
    '">+</button>' +
    btn("fit", t("fit")) +
    "</div></div>" +
    '<div class="net" data-count="' +
    n +
    '">' +
    '<div class="plane"><svg>' +
    lines +
    '</svg><b style="top:50%;left:50%">' +
    esc(focused ? a.name : t("tabs").split(" ")[0]) +
    "</b>" +
    nodes +
    '</div></div><div class="row credits">' +
    link(
      "https://science.nasa.gov/photojournal/orion-nebula-in-infrared/",
      t("orion") + " · NASA",
    ) +
    (still.matches ? "" : btn("motion", paused ? t("resume") : t("pause"))) +
    '</div></section><section class="people">' +
    (a ? dossier(a, team, info) : "") +
    (!a
      ? card(
          heading(t("authors")) +
            note(t("pick")) +
            authors
              .slice(0, n)
              .map((x, i) => btn("person:" + i, x.name))
              .join(""),
        )
      : "") +
    (team.length > 8
      ? '<details class="peopleList"><summary>' +
        t("authors") +
        " · " +
        team.length +
        "</summary>" +
        tools(team.map((x, i) => btn("person:" + i, x.name)).join("")) +
        "</details>"
      : "") +
    "<details><summary>" +
    t("status") +
    "</summary>" +
    note(
      [p.source, p.ocrCount ? "OCR · " + p.ocrCount + " " + t("page") : ""]
        .filter(Boolean)
        .join(" · "),
    ) +
    tools(
      (p.wid ? link("https://openalex.org/" + enc(p.wid), "OpenAlex") : "") +
        link(
          "https://ui.adsabs.harvard.edu/search/q=" + enc(p.doi || p.title),
          "ADS",
        ),
    ) +
    "</details></section>"
  );
}
const still = matchMedia("(prefers-reduced-motion: reduce)");
let stopGraph;
function floatGraph(net) {
  const nodes = Array.from(net.querySelectorAll("button"));
  const edges = net.querySelectorAll("line");
  const centerNode = net.querySelector("b");
  nodes.forEach((node, i) => {
    if (node.getAttribute("aria-pressed") === "true")
      edges[i].classList.add("selected");
    node.onpointerenter = () => edges[i].classList.add("hover");
    node.onpointerleave = () => edges[i].classList.remove("hover");
  });
  let frame,
    last = 0;
  function tick(time) {
    if (time - last >= 32 || !last) {
      last = time;
      const width = net.clientWidth,
        height = net.clientHeight;
      nodes.forEach((node, i) => {
        const frozen = node.matches(
          ":hover,:focus-visible,[aria-pressed=true]",
        );
        if (!paused && !frozen && !still.matches) {
          const phase = time / 1400 + i * 2.4;
          node.dx = 2.6 * Math.sin(phase);
          node.dy = 3.8 * Math.cos(phase * 1.17);
        }
        const dx = node.dx || 0,
          dy = node.dy || 0;
        node.style.translate = dx + "px " + dy + "px";
        const x = width * (parseFloat(node.style.left) / 100 - 0.5) + dx;
        const y = height * (parseFloat(node.style.top) / 100 - 0.5) + dy;
        const length = Math.hypot(x, y);
        if (!length) return;
        const start = centerNode.offsetWidth / 2 / length;
        const end = 1 - node.offsetWidth / 2 / length;
        for (const [axis, v, center] of [
          ["x", x, width / 2],
          ["y", y, height / 2],
        ]) {
          edges[i].setAttribute(axis + "1", center + v * start);
          edges[i].setAttribute(axis + "2", center + v * end);
        }
      });
    }
    if (!paused && !still.matches) frame = requestAnimationFrame(tick);
  }
  function start() {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    const gap = nodes.length >= 7 ? 0.27 : nodes.length === 6 ? 0.33 : 0.39;
    net.style.setProperty(
      "--limit",
      Math.min(net.clientWidth * gap, net.clientHeight * 0.255) + "px",
    );
    last = 0;
    tick(performance.now());
  }
  const observer = new ResizeObserver(start);
  observer.observe(net);
  document.addEventListener("visibilitychange", start);
  still.addEventListener("change", start);
  start();
  return () => {
    cancelAnimationFrame(frame);
    observer.disconnect();
    document.removeEventListener("visibilitychange", start);
    still.removeEventListener("change", start);
  };
}
function render() {
  const sideScroll = $(".people")?.scrollTop || 0;
  const focus = document.activeElement?.dataset.do;
  const query = $("#authorQuery")?.value;
  const draft = $("#identifier")?.value;
  const openDetails = [...document.querySelectorAll("details[open]")]
    .map((d) => d.className)
    .filter(Boolean);
  stopGraph?.();
  stopGraph = null;
  document.documentElement.lang = ["zh-CN", "en", "es"][
    Number(localStorage.lang || 0)
  ];
  $("#language").value = localStorage.lang || "0";
  if (!wideMode) localStorage.lastTab = String(tab);
  document.body.classList.toggle("paused", paused);
  document.body.dataset.tab = String(tab);
  document.body.classList.toggle("landing", tab === 0 && (!p || home));
  document.body.classList.toggle("wide", wideMode);
  $("#actions").innerHTML = [
    ["pdf", "paper"],
    ["bib", "cite"],
    ...(inPanel
      ? [
          ["web", "web"],
          ["wide", "wide"],
        ]
      : [["panel", "web"]]),
  ]
    .map(
      ([id, g]) =>
        '<button data-do="' +
        id +
        '" class="' +
        (id === "pdf" ? "primary" : "") +
        '">' +
        icon(g) +
        t(id) +
        "</button>",
    )
    .join("");
  $("nav").innerHTML = t("tabs")
    .split(" ")
    .map(
      (label, i) =>
        '<button data-do="tab:' +
        i +
        '" aria-current="' +
        (i == tab) +
        '">' +
        icon(["paper", "cite", "data", "code", "graph"][i]) +
        label +
        "</button>",
    )
    .join("");
  $("main").innerHTML =
    tab == 0
      ? paperView()
      : tab == 1
        ? citationView()
        : !p
          ? card(
              heading(t("need")) +
                btn("pdf", t("pdf"), "primary") +
                btn("tab:0", t("input")),
            )
          : tab == 4
            ? graph()
            : science();
  if ($(".net")) {
    $(".people").scrollTop = sideScroll;
    bindMap();
    if (query) {
      $("#authorQuery").value = query;
      $("#authorQuery").oninput();
      $("#authorQuery").focus({ preventScroll: true });
    }
    stopGraph = floatGraph($(".net"));
    verifyGraph(p);
    loadAuthor();
  }
  if ($("#list")) list();
  if (draft && $("#identifier")) $("#identifier").value = draft;
  for (const cl of openDetails) {
    const d = document.querySelector("details." + cl);
    if (d) d.open = true;
  }
  if (focus)
    document
      .querySelector('[data-do="' + CSS.escape(focus) + '"]')
      ?.focus({ preventScroll: true });
  const pre = $("#formatted");
  if (pre && styles.slice(1, 5).includes(format)) {
    const paper = p,
      style = format;
    run(async () => {
      const { formatEntry } = await import("../literature/styles.js");
      pre.textContent = await formatEntry(paper, style);
    });
  }
}
async function action(id) {
  notify("");
  const [op, arg] = id.split(":"),
    row = rows.find((x) => x.id == arg);
  switch (op) {
    case "evidence":
      for (const button of document.querySelectorAll(".evidenceHead button"))
        button.setAttribute("aria-pressed", String(button.dataset.do === id));
      for (const article of document.querySelectorAll(".excerpt"))
        article.hidden = arg !== "allEvidence" && article.dataset.status !== arg;
      return;
    case "home":
      home = true;
      tab = 0;
      window.scrollTo(0, 0);
      break;
    case "panel":
      if (globalThis.chrome?.sidePanel)
        await chrome.sidePanel.open({
          windowId: (await chrome.windows.getCurrent()).id,
        });
      else notify(t("pageFail"));
      return;
    case "motion":
      paused = !paused;
      localStorage.pause = paused ? "1" : "0";
      break;
    case "section":
      citePanel = arg;
      break;
    case "choose":
      $("#files").accept = ".pdf,.bib";
      $("#files").click();
      return;
    case "pdf":
    case "bib":
      $("#files").accept = "." + op;
      $("#files").click();
      return;
    case "tab":
      home = false;
      scrollByTab.set(tab, scrollY);
      tab = Number(arg);
      render();
      window.scrollTo(0, scrollByTab.get(tab) || 0);
      return;
    case "web":
      try {
        await importOnline(await current());
      } catch {
        notify(t("pageFail"));
      }
      break;
    case "manual": {
      const text = $("#identifier").value.trim();
      if (!text) {
        $("#identifier").focus();
        notify(t("noId"));
        return;
      }
      $("#identifier").value = "";
      const d = doi(text),
        eprint = text.match(
          /^(?:arxiv:\s*|https?:\/\/arxiv.org\/(?:abs|pdf)\/)?(\d{4}\.\d{4,5}(?:v\d+)?|[a-z.-]+\/\d{7})(?:\.pdf)?$/i,
        )?.[1];
      await importOnline({
        doi: d,
        eprint,
        title: d || eprint ? "" : text,
        id: uid(),
        key: "ref" + Date.now(),
      });
      break;
    }
    case "edit": {
      const edit = Object.fromEntries(
        fields.map((k) => [k, $("#" + k).value.trim()]),
      );
      if (!edit.key) throw Error(t("key"));
      await activate({
        ...p,
        ...edit,
        source: undefined,
        wid: undefined,
        refs: undefined,
        count: undefined,
        fromPDF: false,
        raw: undefined,
        people: p.author == edit.author ? p.people : undefined,
      });
      break;
    }
    case "lookup":
      await enrich(p);
      break;
    case "citations":
    case "references": {
      if (!connected()) return;
      const target = p;
      notify(t("busy"));
      const list = await linked(target, op);
      if (target !== p) return;
      results = list;
      notify(list.length ? "" : t("none"));
      break;
    }
    case "apply":
      await activate({
        ...p,
        ...Object.fromEntries(
          Object.entries(match).filter(([, v]) => v != null),
        ),
        id: p.id,
        raw: undefined,
      });
      tab = 4;
      break;
    case "remove":
      if (!confirm(t("remove") + "?")) return;
      papers.splice(+arg, 1);
      p = papers[0];
      match = null;
      results = [];
      person = -1;
      await save("papers", papers);
      break;
    case "open":
      await activate(papers[+arg]);
      if (!p.source) await enrich(p);
      break;
    case "paper":
      await activate({ ...row });
      if (!p.source) await enrich(p);
      break;
    case "cite":
    case "result":
    case "batch":
      if (op === "cite" && invalidCitation(p)) {
        notify(t("incomplete"));
        return;
      }
      if (
        op === "cite" &&
        rows.some((x) => !x.extra && x.key === p.key && bib(x) === bib(p))
      ) {
        tab = 1;
        citePanel = "library";
        filter = "";
        review = false;
        page = 0;
        notify(t("exists"));
        break;
      }
      rows.push(
        ...(op == "batch" ? results : [op == "cite" ? p : results[+arg]]).map(
          (x) => ({ ...x, id: uid(), skip: false }),
        ),
      );
      tab = 1;
      citePanel = "library";
      filter = "";
      review = false;
      page = 0;
      await persist();
      notify(t("ready"));
      break;
    case "copy":
      if ($("#formatted").textContent == t("busy")) return;
      await navigator.clipboard.writeText($("#formatted").textContent);
      notify(t("done"));
      return;
    case "rename": {
      const key = prompt(t("rename"), row.key);
      if (key) {
        Object.assign(row, rekey(row, key));
        await persist();
      }
      break;
    }
    case "reset":
      if (confirm(t("reset") + "?")) {
        rows = [];
        await persist();
      }
      break;
    case "all":
    case "clear":
      filteredRows().forEach((x) => (x.skip = op == "clear"));
      await persist();
      break;
    case "dedup":
      if (confirm(t("dedupHint"))) {
        rows = selectUnique(rows);
        await persist();
        review = true;
        page = 0;
      }
      break;
    case "only":
      review = !review;
      page = 0;
      break;
    case "sort":
      sort = !sort;
      break;
    case "prev":
      page--;
      break;
    case "next":
      page++;
      break;
    case "preview": {
      const chosen = rows.filter((x) => !x.extra && !x.skip),
        keys = new Set(chosen.map((x) => x.key));
      if (chosen.some(invalidCitation)) {
        notify(t("incomplete"));
        return;
      }
      if (
        !chosen.length ||
        keys.size < chosen.length ||
        chosen.some((x) => x.crossref && !keys.has(x.crossref))
      ) {
        notify(t("blocked"));
        return;
      }
      preview = rows
        .filter((x) => x.extra || !x.skip)
        .map(bib)
        .join("\n\n");
      break;
    }
    case "download": {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([preview], { type: "text/plain;charset=utf-8" }),
      );
      a.download = "AstroLitGraph.bib";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      return;
    }
    case "plus":
    case "minus":
    case "fit":
      if (op === "fit") resetView();
      else
        view.scale = Math.max(
          0.6,
          Math.min(2.4, view.scale + (op === "plus" ? 0.2 : -0.2)),
        );
      transformView();
      return;
    case "focus":
      focused = !focused;
      edge = -1;
      resetView();
      break;
    case "edge":
      edge = +arg;
      render();
      $("#edge" + edge)?.scrollIntoView({ block: "nearest" });
      return;
    case "person":
      focused = false;
      edge = -1;
      $("#authorQuery").value = "";
      resetView();
      $(".people").scrollTop = 0;
      person = +arg;
      render();
      if (innerWidth < 760)
        $(".people")?.scrollIntoView({
          block: "nearest",
          behavior: still.matches ? "instant" : "smooth",
        });
      return;
    case "verify":
      pool.delete(people()[person]?.orcid);
      checks.delete(p);
      break;
    case "recent": {
      if (!connected()) return;
      const a = people()[person];
      const proof = checks.get(p)[person];
      proof.recent = (await online(a)) || t("unknown");
      break;
    }
    case "expand":
      expanded = true;
      break;
    case "wide":
      window.open(
        "index.html" + (tab === 4 && p ? "#graph/" + p.id : ""),
        "_blank",
        "noopener",
      );
      return;
  }
  render();
}
document.onclick = (e) => {
  const b = e.target.closest("[data-do]");
  if (b) run(() => action(b.dataset.do));
};
document.oninput = (e) => {
  if (e.target.id == "search") {
    filter = e.target.value;
    page = 0;
    list();
  }
};
document.onchange = (e) =>
  run(async () => {
    const el = e.target;
    notify("");
    if (el.id == "language") localStorage.lang = el.value;
    if (el.id === "format") localStorage.citeStyle = format = el.value;
    if (el.id == "files") {
      const files = [...el.files];
      el.value = "";
      return ingest(files);
    }
    if (el.dataset.id) {
      rows.find((x) => x.id == el.dataset.id).skip = !el.checked;
      await persist();
    } else if (!["language", "format"].includes(el.id)) return;
    render();
  });
document.onsubmit = (e) => {
  e.preventDefault();
  if (e.target.id === "lookupForm") run(() => action("manual"));
};
document.ondragover = (e) => {
  e.preventDefault();
  if (e.dataTransfer.types.includes("Files")) {
    $("#dropOverlay").textContent = t("importHint");
    $("#dropOverlay").hidden = false;
  }
};
document.ondragleave = (e) => {
  if (!e.relatedTarget) $("#dropOverlay").hidden = true;
};

document.ondrop = (e) => {
  $("#dropOverlay").hidden = true;
  e.preventDefault();
  run(() => ingest(e.dataTransfer.files));
};
render();

import { doi, normalize, uid } from "../literature/core.js";
const oa = "https://api.openalex.org",
  cr = "https://api.crossref.org/works";
const enc = encodeURIComponent;
async function get(url) {
  const r = await fetch(url, {
    credentials: "omit",
    signal: AbortSignal.timeout(12000),
  });
  if (r.status === 404) return null;
  if (!r.ok) throw Error(new URL(url).hostname + " " + r.status);
  return r.json();
}
const short = (id) => id?.split("/").pop();
const clean = (s) => s?.replace(/<[^>]+>/g, "").trim();
function work(w) {
  if (!w) return;
  const people =
    w.authorships?.map((a) => ({
      name: a.author.display_name,
      aid: short(a.author.id),

      unit:
        a.institutions?.map((i) => i.display_name).join(", ") ||
        a.raw_affiliation_strings?.join(", "),
    })) || [];
  return {
    source: "OpenAlex",
    wid: short(w.id),
    title: clean(w.title),
    year: w.publication_year,
    doi: doi(w.doi),
    journal: w.primary_location?.source?.display_name,
    volume: w.biblio?.volume,
    number: w.biblio?.issue,
    pages: [...new Set([w.biblio?.first_page, w.biblio?.last_page])]
      .filter(Boolean)
      .join("-"),
    count: w.cited_by_count,
    refs: w.referenced_works?.map(short),
    people,
  };
}
function cross(m) {
  if (!m) return;
  return {
    source: "Crossref",
    title: clean(m.title?.[0]),
    year: m.issued?.["date-parts"]?.[0]?.[0],
    journal: m["container-title"]?.[0],
    volume: m.volume,
    pages: m.page || m["article-number"],
    number: m.issue,
    doi: doi(m.DOI),
    abstract: clean(m.abstract),
    count: m["is-referenced-by-count"],
    people:
      m.author?.map((a) => ({
        name: [a.given, a.family].filter(Boolean).join(" ") || a.name,

        unit: a.affiliation?.map((x) => x.name).join(", "),
      })) || [],
  };
}
async function preprint(id) {
  const d = (
    await get(
      "https://api.datacite.org/dois/10.48550/arxiv." +
        id.split("/").map(enc).join("/"),
    )
  )?.data.attributes;
  if (!d) return;
  const version = d.relatedIdentifiers?.find(
    (r) =>
      r.relatedIdentifierType === "DOI" &&
      ["IsVersionOf", "IsPreprintOf", "IsIdenticalTo"].includes(r.relationType),
  );
  return {
    source: "arXiv / DataCite",
    title: d.titles[0].title,
    year: d.publicationYear,
    doi: doi(version?.relatedIdentifier) || doi(d.doi),
    abstract: d.descriptions?.find((x) => x.descriptionType === "Abstract")
      ?.description,
    people: d.creators.map((a) => ({
      name: [a.givenName, a.familyName].filter(Boolean).join(" ") || a.name,
      unit: a.affiliation?.map((x) => x.name || x).join(", "),
    })),
  };
}
export function similarity(a, b) {
  if (!a || !b) return 0;
  if (normalize(a) === normalize(b)) return 1;
  const tokens = (s) => new Set(s.toLowerCase().match(/[\p{L}\p{N}]+/gu));
  const x = tokens(a),
    y = tokens(b);
  return (2 * [...x].filter((w) => y.has(w)).length) / (x.size + y.size || 1);
}
function combine(records) {
  const info = {};
  for (const x of [...records].reverse())
    for (const [k, v] of Object.entries(x))
      if (v != null && v !== "") info[k] = v;
  const publisher = records.find((r) => r.source === "Crossref");
  if (publisher)
    for (const k of ["title", "year", "journal", "volume", "pages", "number"])
      if (publisher[k]) info[k] = publisher[k];
  const base = records.reduce((a, b) =>
    a.people.length === b.people.length && b.source === "Crossref"
      ? b
      : a.people.length >= b.people.length
        ? a
        : b,
  );
  const units = new Map();
  for (const record of records)
    for (const a of record.people) {
      if (a.unit && a.name && !units.has(normalize(a.name)))
        units.set(normalize(a.name), a.unit);
    }
  info.people = base.people
    .filter((a) => a.name)
    .map((a) => ({ ...a, unit: a.unit || units.get(normalize(a.name)) }));
  info.author = info.people.map((x) => x.name).join(" and ");
  info.source = [...new Set(records.map((r) => r.source))].join(" · ");
  info.key =
    (normalize(info.people[0]?.name.split(" ").pop()) || "ref") +
    (info.year || "") +
    (info.wid || "");
  return info;
}
export async function lookup(p) {
  const errors = [];
  async function attempt(fn) {
    try {
      return await fn();
    } catch (e) {
      errors.push(e);
    }
  }
  const id = p.eprint?.replace(/v\d+$/i, "");
  const pre = id ? await attempt(() => preprint(id)) : null;
  const supplied = doi(p.doi);
  const archive = id ? "10.48550/arxiv." + id.toLowerCase() : "";
  const publication = supplied && !supplied.startsWith("10.48550/") ? supplied : "";
  const conflict = Boolean(publication && pre?.doi && pre.doi !== archive && publication !== pre.doi);
  let code = publication || pre?.doi || supplied || archive;
  let candidates = [];
  if (!code && p.title && !p.empty) {
    const q = enc(p.title.slice(0, 260));
    const [c, o] = await Promise.all([
      attempt(async () =>
        (await get(cr + "?rows=5&query.title=" + q)).message.items.map(cross),
      ),
      attempt(async () =>
        (
          await get(oa + "/works?per_page=5&filter=title.search:" + q)
        ).results.map(work),
      ),
    ]);
    candidates = [...(c || []), ...(o || [])]
      .map((x) => ({ ...x, score: similarity(p.title, x.title) }))
      .filter((x) => x.score >= 0.5)
      .sort((a, b) => b.score - a.score);
    code = candidates[0]?.doi;
  }
  let records = [];
  if (code) {
    records = (
      await Promise.all([
        attempt(async () =>
          work(await get(oa + "/works/https://doi.org/" + code)),
        ),
        !code.startsWith("10.48550/") &&
          attempt(async () => cross((await get(cr + "/" + code))?.message)),
      ])
    ).filter((r) => r?.doi === code && r.title);
  }
  const unrelated = (a, b) => a && b && similarity(a, b) < 0.55;
  const publisher = records.find((r) => r.source === "Crossref") || records[0];
  const disagreement = records.some((r) => unrelated(r.title, publisher.title));
  if (disagreement) records = [publisher];
  const incompatible = unrelated(pre?.title, publisher?.title);
  if (pre && !conflict && !incompatible && (!publication || publisher || pre.doi === publication))
    records.push(pre);
  if (!records.length && p.ocr && p.doi && p.title && !id)
    return lookup({ ...p, doi: "" });
  if (!records.length && candidates.length) records.push(candidates[0]);
  if (!records.length) {
    if (errors.length) throw errors[0];
    return null;
  }
  const result = combine(records);
  const score = similarity(p.title, result.title);
  const review = conflict || disagreement || incompatible || (candidates.length
    ? score < 0.94 ||
      candidates.some((c) => c.doi && c.doi !== code && c.score >= 0.94)
    : Boolean(p.fromPDF && p.title && score < 0.55));
  if (conflict || incompatible) result.eprint = "";
  return { result, review };
}
export async function linked(p, mode) {
  const found = p.wid ? { result: p } : await lookup(p);
  if (found?.review) return [];
  const w = found?.result;
  if (!w?.wid) return [];
  const filter =
    mode === "citations"
      ? "cites:" + w.wid
      : w.refs?.length
        ? "openalex:" + w.refs.slice(0, 50).join("|")
        : null;
  if (!filter) return [];
  const r = await get(oa + "/works?per_page=50&filter=" + enc(filter));
  return r.results.map((w) => ({ id: uid(), ...combine([work(w)]) }));
}
async function coauthorsByOrcid(a) {
  const r = await get(
    cr + "?filter=orcid:" + enc(a.orcid) + "&rows=15&select=author,DOI",
  );
  const counts = new Map();
  for (const w of r.message.items) {
    if (!w.author || w.author.length > 50) continue;
    for (const b of w.author) {
      const name = [b.given, b.family].filter(Boolean).join(" ");
      const orcid = short(b.ORCID);
      if (!name || orcid === a.orcid || normalize(name) === normalize(a.name))
        continue;
      const key = orcid || normalize(name);
      const item = counts.get(key) || {
        name,
        orcid,
        count: 0,
        url: orcid
          ? "https://orcid.org/" + enc(orcid)
          : "https://doi.org/" + w.DOI,
        source: "Crossref",
      };
      item.count++;
      counts.set(key, item);
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 12);
}
export async function collaborators(a) {
  if (a.orcid) {
    try {
      const r = await coauthorsByOrcid(a);
      if (r.length) return r;
    } catch (err) {
      throw err;
    }
  }

  const id =
    (!a.orcid && a.aid) ||
    (a.orcid
      ? short((await get(oa + "/authors/https://orcid.org/" + a.orcid))?.id)
      : null);
  if (!id) return [];
  const r = await get(
    oa + "/works?per_page=25&filter=author.id:" + id + "&select=id,authorships",
  );
  const counts = new Map();
  for (const w of r.results) {
    if (w.authorships.length > 50) continue;
    for (const { author: b } of w.authorships) {
      const key = short(b.id);
      if (!key || key === id) continue;
      const item = counts.get(key) || {
        name: b.display_name,
        aid: key,
        count: 0,
      };
      item.count++;
      counts.set(key, item);
    }
  }
  return [...counts.values()].sort((a, b) => b.count - a.count).slice(0, 12);
}
export async function online(a) {
  const r = await get(oa + "/authors/" + ("https://orcid.org/" + a.orcid));
  return r?.last_known_institutions?.map((x) => x.display_name).join(", ");
}

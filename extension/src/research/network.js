import { doi, normalize } from "../literature/core.js";
import { validId } from "./identity.js";
const full = (x) =>
  [x.given, x.family].filter(Boolean).join(" ") || x.name || "";
const title = (w) => String(w.title?.[0] || w.DOI).replace(/<[^>]+>/g, "");
export function profile(p, authors, index, works) {
  const selected = authors[index];
  const team = new Map();
  authors.forEach((x, i) => {
    const k = normalize(x.name);
    team.set(k, team.has(k) ? null : i);
  });
  const entries = new Map(),
    partners = new Map();
  function add(x, work, slot) {
    if (!x.name || slot === index) return;
    const key = slot != null ? "team" + slot : x.orcid || normalize(x.name);
    if (!partners.has(key)) partners.set(key, { ...x, slot, works: [] });
    const partner = partners.get(key);
    if (!partner.works.some((w) => w.id === work.id)) partner.works.push(work);
    if (!partner.unit && x.unit) partner.unit = x.unit;
  }
  const current = {
    id: doi(p.doi) || p.id,
    title: p.title,
    year: p.year,
    current: true,
  };
  entries.set(current.id, current);
  authors.forEach((a, i) => add(a, current, i));
  for (const w of works) {
    const id = doi(w.DOI);
    if (!id || entries.has(id) || !w.author?.length || w.author.length > 50)
      continue;
    const hits = w.author.filter(
      (x) => normalize(full(x)) === normalize(selected.name),
    );
    if (hits.length !== 1 || team.get(normalize(selected.name)) !== index)
      continue;
    const self = hits[0],
      oid = validId(self.ORCID);
    if (oid && selected.orcid && oid !== selected.orcid) continue;
    const exact = !!oid && oid === selected.orcid;
    const other = w.author.filter((x) => x !== self);
    const anchor = other.some((x) => {
      const colleague = authors[team.get(normalize(full(x)))];
      return colleague?.orcid && colleague.orcid === validId(x.ORCID);
    });
    if (!exact && !anchor) continue;
    const item = {
      id,
      title: title(w),
      year: w.published?.["date-parts"]?.[0]?.[0],
      inferred: !exact,
      first: w.author[0] === self,
      unit: self.affiliation?.[0]?.name,
    };
    entries.set(id, item);
    for (const x of other) {
      const name = full(x),
        orcid = validId(x.ORCID);
      let slot = team.get(normalize(name));
      if (orcid && authors[slot]?.orcid && orcid !== authors[slot].orcid)
        slot = null;
      add({ name, orcid, unit: x.affiliation?.[0]?.name }, item, slot);
    }
  }
  const sorted = (list) => list.sort((a, b) => (b.year || 0) - (a.year || 0));
  const peers = [...partners.values()].sort(
    (a, b) => b.works.length - a.works.length,
  );
  peers.forEach((x) => sorted(x.works));
  return { peers, works: sorted([...entries.values()]) };
}

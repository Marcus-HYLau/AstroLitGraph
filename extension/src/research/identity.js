import { normalize, doi } from "../literature/core.js";
const name = (a) =>
  normalize([a.given, a.family].filter(Boolean).join(" ") || a.name);
function unique(people, k, key) {
  const matches = people.filter((a) => key(a) === k);
  return matches.length === 1 ? matches[0] : null;
}
export function validId(value) {
  const id = value?.split("/").pop();
  if (!/^\d{4}-\d{4}-\d{4}-\d{3}[\dX]$/.test(id)) return;
  const digits = id.replaceAll("-", "");
  let sum = 0;
  for (const n of digits.slice(0, 15)) sum = (sum + Number(n)) * 2;
  const check = (12 - (sum % 11)) % 11;
  if ((check === 10 ? "X" : String(check)) === digits[15]) return id;
}
export function direct(people, article) {
  const authors = article.author || [];
  return people.map((a) => {
    const k = normalize(a.name);
    const match = unique(authors, k, name);
    if (!match || !unique(people, k, (x) => normalize(x.name))) return {};
    const id = validId(match.ORCID);
    return id && match["authenticated-orcid"] === true
      ? { orcid: id, basis: "direct", proof: [doi(article.DOI)] }
      : {};
  });
}
// Require a shared identified coauthor and either a second coauthor or a matching institution.
export function infer(people, article, works) {
  const original = direct(people, article);
  const team = new Set(people.map((a) => normalize(a.name)));
  return original.map((d, i) => {
    if (d.orcid) return d;
    const k = normalize(people[i].name);
    const own = unique(article.author || [], k, name);
    if (!own || !unique(people, k, (x) => normalize(x.name))) return {};
    const ids = new Set([validId(own.ORCID)].filter(Boolean));
    const proof = new Set(),
      units = new Map();
    for (const w of works) {
      const code = doi(w.DOI);
      if (
        !code ||
        code === doi(article.DOI) ||
        !w.author ||
        w.author.length > 50
      )
        continue;
      const b = unique(w.author, k, name);
      const id = validId(b?.ORCID);
      if (!id) continue;
      const shared = w.author.filter((x) => name(x) !== k && team.has(name(x)));
      if (
        !shared.some((x) =>
          original.some(
            (v, j) =>
              v.orcid &&
              v.orcid === validId(x.ORCID) &&
              normalize(people[j].name) === name(x),
          ),
        )
      )
        continue;
      const unit = b.affiliation?.[0]?.name;
      const sameUnit = unit && normalize(unit) === normalize(people[i].unit);
      if (new Set(shared.map(name)).size < 2 && !sameUnit) continue;
      ids.add(id);
      if (proof.has(code)) continue;
      proof.add(code);
      if (unit)
        units.set(normalize(unit), (units.get(normalize(unit)) || 0) + 1);
    }
    if (
      ids.size !== 1 ||
      proof.size < 2 ||
      ![...units.values()].some((n) => n >= 2)
    )
      return {};
    return {
      orcid: [...ids][0],
      basis: "matched",
      proof: [...proof].slice(0, 4),
    };
  });
}
async function json(url) {
  const response = await fetch(url, {
    headers: { Accept: "application/json" },
    credentials: "omit",
    signal: AbortSignal.timeout(14000),
  });
  if (!response.ok) throw Error("HTTP " + response.status);
  return response.json();
}
export async function verify(p) {
  const root = "https://api.crossref.org/works";
  const article = (await json(root + "/" + doi(p.doi))).message;
  if (doi(article.DOI) !== doi(p.doi)) throw Error("DOI");
  const known = direct(p.people, article);
  const anchors = [...new Set(known.map((a) => a.orcid).filter(Boolean))].slice(
    0,
    2,
  );
  if (!anchors.length) return known;
  const works = [];
  let partial = false;
  for (const id of anchors) {
    try {
      const res = await json(
        root +
          "?filter=orcid:" +
          id +
          "&rows=100&sort=published&order=desc&select=author,DOI,title,published",
      );
      works.push(...res.message.items);
    } catch {
      partial = true;
    }
  }
  const candidates = infer(p.people, article, works);
  for (const [i, c] of candidates.entries()) {
    if (c.basis !== "matched") continue;
    try {
      const rec = await json(
        "https://pub.orcid.org/v3.0/" + c.orcid + "/record",
      );
      const n = rec.person?.name;
      if (!n) continue;
      if (
        normalize(n["given-names"]?.value + " " + n["family-name"]?.value) !==
        normalize(p.people[i].name)
      ) {
        candidates[i] = {};
        continue;
      }
      const ids = rec["activities-summary"].works.group
        .flatMap((g) => g["external-ids"]?.["external-id"] || [])
        .map((x) => doi(x["external-id-value"]));
      if (ids.includes(doi(p.doi))) c.basis = "profile";
    } catch {}
  }
  candidates.partial = partial;
  candidates.works = works;
  candidates.anchors = anchors;
  return candidates;
}

export async function authorWorks(id) {
  if (!validId(id)) return [];
  return (
    await json(
      "https://api.crossref.org/works?filter=orcid:" +
        id +
        "&rows=100&sort=published&order=desc&select=author,DOI,title,published",
    )
  ).message.items;
}

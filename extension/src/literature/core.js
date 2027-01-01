export const doi = (s) =>
  s
    ?.match(/10\.\d{4,9}\/[-._;()/:a-z0-9]+/i)?.[0]
    .replace(/[.;,:]+$/, "")
    .toLowerCase() || "";
export const arxiv = (s) =>
  s?.match(
    /(?:arxiv[:\s]+|arxiv.org\/(?:abs|pdf)\/)?(\d{4}\.\d{4,5}(?:v\d+)?)/i,
  )?.[1] || "";
export const normalize = (s) =>
  (s || "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
export const uid = () => crypto.randomUUID();
export function invalidCitation(p) {
  if (!p || p.extra || p.raw) return false;
  return (
    !p.title?.trim() ||
    /\.pdf\s*$/i.test(p.title) ||
    (!p.author && (!p.year || !p.doi)) ||
    !!(p.fromPDF && !p.year && !p.doi && !p.eprint)
  );
}
export function bib(p) {
  if (p.raw) return p.raw;
  const fields = [
    "title",
    "author",
    "year",
    "journal",
    "number",
    "volume",
    "pages",
    "doi",
    "eprint",
    "bibcode",
  ];
  return (
    "@article{" +
    p.key +
    ",\n" +
    fields
      .filter((k) => p[k])
      .map((k) => "  " + k + " = {" + String(p[k]).replace(/[{}]/g, "") + "}")
      .join(",\n") +
    "\n}"
  );
}
// Keep original chunks, including macros and comments, outside the field comparison.
export function parseBib(text) {
  const result = [];
  const start = /^[ \t]*@([a-z]+)\s*([{(])/gim;
  let m,
    offset = 0;
  function extra(raw) {
    if (raw.trim()) result.push({ id: uid(), extra: true, raw });
  }
  while ((m = start.exec(text))) {
    extra(text.slice(offset, m.index));
    let pos = start.lastIndex,
      depth = 0,
      quoted = false;
    const close = m[2] == "(" ? ")" : "}";
    for (; pos < text.length; pos++) {
      const c = text[pos];
      if (c == "\\") {
        pos++;
        continue;
      }
      if (!depth && c == '"') quoted = !quoted;
      if (!depth && !quoted && c == close) break;
      if (c == "{") depth++;
      if (c == "}") depth--;
    }
    if (pos >= text.length)
      throw Error("BibTeX: " + text.slice(m.index, m.index + 45));
    const body = text.slice(start.lastIndex, pos),
      raw = text.slice(m.index, pos + 1);
    offset = start.lastIndex = pos + 1;
    if (/^(comment|preamble|string)$/i.test(m[1])) {
      extra(raw);
      continue;
    }
    const key = body.split(",")[0].trim();
    if (!key || !body.includes(",")) throw Error("BibTeX: " + key);
    const p = { id: uid(), key, raw };
    const fields = /,\s*([\w-]+)\s*=\s*/g;
    let f;
    while ((f = fields.exec(body))) {
      let i = fields.lastIndex,
        d = 0,
        q = false;
      for (; i < body.length; i++) {
        const c = body[i];
        if (c == "\\") {
          i++;
          continue;
        }
        if (!d && c == '"') q = !q;
        if (!q && !d && c == ",") break;
        if (c == "{") d++;
        if (c == "}") d--;
      }
      const k = f[1].toLowerCase();
      if (
        [
          "author",
          "title",
          "year",
          "volume",
          "pages",
          "journal",
          "doi",
          "bibcode",
          "eprint",
          "crossref",
        ].includes(k)
      )
        p[k] = body
          .slice(fields.lastIndex, i)
          .trim()
          .replace(/^"(.*)"$/s, "$1")
          .replace(/[{}]/g, "")
          .replace(/\s+/g, " ");
      fields.lastIndex = i;
    }
    result.push(p);
  }
  extra(text.slice(offset));
  if (!result.some((p) => p.key)) throw Error("BibTeX?");
  return result;
}
export function issues(rows) {
  const seen = new Map(),
    flags = new Map();
  for (const p of rows) {
    if (p.extra) continue;
    const values = {
      key: p.key,
      doi: doi(p.doi),
      bibcode: p.bibcode,
      version: p.eprint?.replace(/v\d+$/i, ""),
      title: normalize(p.title),
    };
    for (const [type, value] of Object.entries(values)) {
      if (!value) continue;
      const index = type + ":" + value,
        other = seen.get(index);
      if (!other) {
        seen.set(index, p);
        continue;
      }
      const conflict = ["doi", "bibcode"].some(
        (k) =>
          p[k] &&
          other[k] &&
          (k == "doi" ? doi(p[k]) != doi(other[k]) : p[k] != other[k]),
      );
      for (const [a, b] of [
        [p, other],
        [other, p],
      ]) {
        if (!flags.has(a.id)) flags.set(a.id, new Set());
        flags
          .get(a.id)
          .add(
            (type == "key" ? "key" : conflict ? "conflict" : type) +
              " → " +
              b.key,
          );
      }
    }
  }
  return flags;
}
export function rekey(p, key) {
  if (!/^[^\s,{}()"\\]+$/.test(key)) throw Error("BibTeX key?");
  return {
    ...p,
    key,
    raw: bib(p).replace(/^(\s*@\w+\s*[{(]\s*)[^,]+/, (_, first) => first + key),
  };
}
export function reference(p, style) {
  switch (style) {
    case "citep":
    case "citet":
      return "\\" + style + "{" + p.key + "}";
    default:
      return bib(p);
  }
}
const sources = [
  [
    /\b(?:use[ds]?|employ(?:ed)?|adopt(?:ed)?)\s+(?:the\s+)?GIZMO\b/i,
    "GIZMO · Simulation",
    "",
  ],
  [
    /\b(?:IllustrisTNG|TNG(?:50|100|300)(?:-\d)?)\b/i,
    "IllustrisTNG",
    "https://www.tng-project.org/data/",
  ],
  [/\bEAGLE\b/i, "EAGLE", "https://icc.dur.ac.uk/Eagle/"],
  [/\bSIMBA\b/i, "SIMBA", "https://simba.roe.ac.uk/"],
  [
    /\b(JWST|HST|MAST|TESS|Kepler)\b/i,
    "MAST",
    "https://mast.stsci.edu/portal/Mashup/Clients/Mast/Portal.html",
  ],
  [/\bALMA\b/, "ALMA", "https://almascience.nrao.edu/aq/"],
  [/\bSDSS\b/, "SDSS", "https://www.sdss.org/"],
  [
    /\bGaia\b(?!\s*[-–—\s]+\s*Sausage)/i,
    "Gaia",
    "https://gea.esac.esa.int/archive/",
  ],
  [/\bVizieR\b/i, "VizieR", "https://vizier.cds.unistra.fr/"],
  [/Zenodo/i, "Zenodo", "https://zenodo.org/"],
  [
    /magnetohydrodynamic|MHD simulation|hydrodynamical simulation/i,
    "MHD / HD",
    "",
  ],
];
function availability(text) {
  if (/\b(?:not (?:yet |currently )?(?:(?:publicly|freely|openly) )?(?:available|accessible|released|public)|unavailable|cannot be shared|will not be released)\b/i.test(text))
    return "private";
  if (/\b(?:(?:upon|on) (?:reasonable )?request|proprietary|restricted access|under embargo)\b/i.test(text))
    return "restricted";
  if (/\b(?:partially available|partly public|subset .*available)\b/i.test(text))
    return "partial";
  if (/\b(?:will be|plan to|expected to|soon|after publication|may be|could be)\b/i.test(text))
    return "unknown";
  return /\b(?:publicly (?:available|accessible|released)|freely available|openly available)\b/i.test(text)
    ? "public" : "unknown";
}
export function analyze(pages) {
  const data = [],
    software = new Set(),
    links = new Set();
  pages.some((page, i) => {
    const content = page.split(/^\s*(?:References|Bibliography)\s*$/im)[0];
    for (const word of content.match(
      /\b(?:Athena\+\+|GIZMO|GADGET[- ]?\d?|AREPO|RAMSES|FLASH|Enzo|yt\b|Astropy|Python|CASA|NumPy|SciPy|GALFIT|emcee|matplotlib|Cloudy)(?!\w)(?:\s+v?\d+(?:\.\d+)+)?/gi,
    ) || [])
      software.add(word);
    for (const url of content.match(
      /https?:\/\/(?:github\.com|gitlab\.com|zenodo\.org)\/[\w./-]+/gi,
    ) || [])
      links.add(url.replace(/\.$/, ""));
    for (const line of content.replace(/\s+/g, " ").split(/(?<=[.!?;])\s+|\s+(?:whereas|but|while|and)\s+(?=(?:the )?(?:Gaia|SDSS|TNG|Illustris|EAGLE|ALMA|JWST|our data|the data))/i)) {
      const hit = sources.filter(([re]) => re.test(line));
      if (
        !hit.length &&
        /data availability|data (?:are|is|will)|available (?:upon|on) (?:reasonable )?request/i.test(
          line,
        )
      )
        hit.push([/data|available/i, "Data", ""]);
      for (const [re, name, url] of hit) {
        const idx = line.search(re),
          quote = line.slice(Math.max(0, idx - 125), idx + 230);
        const status = hit.length > 1 || idx > 125 ? "unknown" : availability(quote);
        const previous = data.filter((d) => d.name === name && d.status === status);
        if (previous.length < 2 && !previous.some((d) => d.quote === quote))
          data.push({ name, url, status, quote, page: i + 1 });
      }
    }
    return content.length < page.length;
  });
  return { data, software: [...software], links: [...links] };
}

// Compare against retained records only. Never use title equality for automatic exclusion.
export function selectUnique(rows) {
  const ids = new Map();
  return rows.map((p) => {
    if (p.extra) return p;
    const keys = [doi(p.doi) && "doi:" + doi(p.doi), p.bibcode && "ads:" + p.bibcode].filter(Boolean);
    const matches = keys.map((k) => ids.get(k)).filter(Boolean);
    const first = matches[0];
    const same = first && matches.every((x) => x === first);
    const clashes =
      same &&
      ["doi", "bibcode", "eprint", "year"].some(
        (k) =>
          p[k] &&
          first[k] &&
          (k === "doi" ? doi(p[k]) !== doi(first[k]) : String(p[k]) !== String(first[k])),
      );
    const skip = Boolean(
      same &&
      !clashes &&
      (!first.title ||
        !p.title ||
        normalize(first.title) === normalize(p.title)),
    );
    if (!skip) for (const k of keys) if (!ids.has(k)) ids.set(k, p);
    return { ...p, skip };
  });
}

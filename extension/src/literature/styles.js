import CSL from "../../vendor/citations/citeproc.js";
const files = {
  "GB/T 7714-2015": "china-national-standard-gb-t-7714-2015-numeric",
  APA: "apa",
  MLA: "modern-language-association",
  Chicago: "chicago-author-date",
};
const read = async (name) =>
  (await fetch(new URL("../../vendor/citations/" + name, import.meta.url))).text();
const locales = Promise.all([read("zh-CN.xml"), read("en-US.xml")]);
function author(name) {
  const [family, given] = name.split(/,\s*/);
  if (given) return { family, given };
  const parts = name.trim().split(/\s+/);
  return parts.length > 1
    ? { family: parts.pop(), given: parts.join(" ") }
    : { literal: name };
}
export async function formatEntry(p, style) {
  const [zh, en] = await locales;
  const item = {
    id: p.id,
    type: p.journal ? "article-journal" : "article",
    title: p.title,
    author: p.author?.split(/ and /i).map(author),
    issued: p.year ? { "date-parts": [[Number(p.year)]] } : undefined,
    "container-title": p.journal,
    page: p.pages,
    volume: p.volume,
    DOI: p.doi,
  };
  const engine = new CSL.Engine(
    {
      retrieveLocale: (lang) => (lang.startsWith("zh") ? zh : en),
      retrieveItem: () => item,
    },
    await read(files[style] + ".csl"),
  );
  engine.setOutputFormat("text");
  engine.updateItems([item.id]);
  return engine.makeBibliography()[1].join("").trim();
}

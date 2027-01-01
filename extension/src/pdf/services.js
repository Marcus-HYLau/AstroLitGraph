import { doi, arxiv, analyze, uid } from "../literature/core.js";
export async function readPDF(
  file,
  onProgress = () => {},
  onCover = () => {},
  onEvidence = () => {},
) {
  const pdf = await import("../../vendor/pdf/pdf.min.mjs");
  pdf.GlobalWorkerOptions.workerSrc = new URL(
    "../../vendor/pdf/pdf.worker.min.mjs",
    import.meta.url,
  ).href;
  const doc = await pdf.getDocument({
    data: await file.arrayBuffer(),
    isEvalSupported: false,
  }).promise;
  let reader;
  try {
    const { info } = await doc.getMetadata();
    const pages = [];
    let firstItems;
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const text = await page.getTextContent();
      if (i === 1) firstItems = text.items;
      pages.push(
        text.items.map((x) => x.str + (x.hasEOL ? "\n" : "")).join(""),
      );
      page.cleanup();
    }
    const scanned = pages.flatMap((s, i) => (s.trim().length < 24 ? [i] : []));
    const id = uid();
    function metadata() {
      const first = pages[0];
      const cover = first
        .split(/\babstract\b|\bintroduction\b/i)[0]
        .slice(0, 2400);
      const visible = firstItems.filter(
        (x) => x.str?.trim() && x.transform[0] > 0,
      );
      const size = Math.max(
        ...visible.filter((x) => x.str.length > 4).map((x) => x.height),
      );
      const head = visible
        .filter((x) => x.height >= size * 0.96)
        .map((x) => x.str)
        .join(" ")
        .trim();
      const lines = cover
        .split("\n")
        .map((s) => s.trim())
        .filter(
          (s) =>
            s.length > 15 &&
            !/doi\.org|https?:|published|copyright|journal|open access|received|university|institute|@/i.test(
              s,
            ),
        );
      const title =
        info.Title &&
        !/^(untitled|arxiv|microsoft)|\.(pdf|dvi)$/i.test(info.Title)
          ? info.Title
          : head.length > 12
            ? head
            : lines[0] || "";
      return {
        id,
        fromPDF: true,
        filename: file.name,
        title,
        author: info.Author || "",
        doi: doi(cover.replace(/\s*\/\s*/g, "/")),
        eprint:
          first.match(
            /arxiv\s*:\s*((?:\d{4}\.\d{4,5}|[a-z.-]+\/\d{7})(?:v\d+)?)/i,
          )?.[1] || "",
        key: "paper" + Date.now(),
        empty: !first.trim(),
        ...analyze(pages),
      };
    }
    if (!scanned.length) return metadata();
    const { createReader, scanPage } = await import("./ocr.js");
    onProgress(0, scanned.length);
    reader = await createReader();
    let entry;
    for (const [idx, i] of scanned.entries()) {
      onProgress(idx + 1, scanned.length);
      const page = await doc.getPage(i + 1);
      const text = await scanPage(reader, page);
      page.cleanup();
      if (text.trim().length > pages[i].trim().length) pages[i] = text;
      if (idx === 0) {
        entry = { ...metadata(), ocr: true };
        await onCover(entry);
      } else if (idx % 2 === 1) {
        await onEvidence(analyze(pages), idx + 1);
      }
    }
    return { ...entry, ...analyze(pages), ocrCount: scanned.length };
  } finally {
    if (reader) await reader.terminate();
    await doc.destroy();
  }
}
export async function current() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const [{ result }] = await chrome.scripting.executeScript({
    target: { tabId: tab.id },
    func: () => {
      const meta = (k) =>
        Array.from(
          document.getElementsByName("citation_" + k),
          (n) => n.content,
        ).join(" and ");
      return {
        title: meta("title") || document.title,
        author: meta("author"),
        year: meta("date").slice(0, 4),
        journal: meta("journal_title"),
        doi: meta("doi") || location.href,
        url: location.href,
        abstract: document.querySelector('meta[name="description"]')?.content,
      };
    },
  });
  return {
    ...result,
    id: uid(),
    key: "web" + Date.now(),
    doi: doi(result.doi),
    eprint: /arxiv.org/.test(result.url) ? arxiv(result.url) : "",
  };
}

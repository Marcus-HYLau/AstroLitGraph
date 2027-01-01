import { test } from "node:test";
import assert from "node:assert/strict";
import {
  invalidCitation,selectUnique,
  parseBib,
  bib,
  issues,
  analyze,
  rekey,
  reference,
} from "../extension/src/literature/core.js";
test("BibTeX preservation and conflicts", () => {
  const items = parseBib(
    '% test\n@string{ApJ="Journal"}\n@article{A,title={{Dust} 1},doi={10.1234/abc},journal=ApJ,x={misc}}\n@article{B,title="Dust 1",doi="https://doi.org/10.1234/ABC"}\n@book{A,title={Other}}',
  );
  assert.equal(items.length, 5);
  assert.equal(issues(items).size, 3);
  assert.match(
    bib(rekey(items[2], "new")),
    /@article\{new,title=\{\{Dust\} 1\}.*x=\{misc\}/,
  );
  assert.equal(reference(items[2], "citep"), "\\citep{A}");
  assert.throws(() => parseBib("@book{bad,title={x}"));
});
test("versions and evidence", () => {
  assert.equal(
    issues(
      parseBib(
        "@article{pre,eprint={2401.01234v1}}\n@article{post,eprint={2401.01234v2}}",
      ),
    ).size,
    2,
  );
  const r = analyze([
    "Title",
    "We used TNG100-1. Our MHD simulation data are available upon request. Python 3.10",
  ]);
  assert.equal(r.data[0].page, 2);
  assert.equal(r.data[0].status, "unknown");
  assert.equal(r.data[1].status, "restricted");
  assert.equal(r.software[0], "Python 3.10");
});

test("automatic selection preserves ambiguous entries and original rows", () => {
  const r = [
    { key: "a", doi: "10.1234/x", title: "A" },
    { key: "b", doi: "10.1234/X", title: "A" },
    { key: "c", doi: "10.1234/x", title: "B" },
    { key: "d", title: "A" },
  ];
  assert.deepEqual(
    selectUnique(r).map((x) => x.skip),
    [false, true, false, false],
  );
  assert.equal(r[1].skip, undefined);
});

test("reject failed PDF placeholders, preserve source BibTeX",()=>{
 assert(invalidCitation({title:"Example_123.pdf",key:"paper123"}))
 assert(invalidCitation({fromPDF:true,title:"Paper title"}))
 assert(!invalidCitation({fromPDF:true,title:"Paper title",year:2026,author:"A Name"}))
 assert(!invalidCitation({raw:"@misc{data}",key:"data"}))
})
test("distinguish the GSE name from Gaia archive and detect simulation software",()=>{
 const a=analyze(["We use the GIZMO code. Gaia—Sausage—Enceladus merger."])
 assert(a.software.includes("GIZMO"))
 assert(a.data.some(x=>x.name.startsWith("GIZMO")))
 assert(!a.data.some(x=>x.name==="Gaia"))
})

test("separate availability clauses and avoid asserting future releases", () => {
  const result = analyze([
    "Gaia data are publicly available whereas SDSS data are available upon reasonable request.",
    "ALMA data are not publicly accessible. TNG100 will be publicly available after publication.",
    "References\nEAGLE and FLASH",
  ]);
  assert.deepEqual(result.data.map(d => [d.name, d.status]), [
    ["Gaia", "public"], ["SDSS", "restricted"], ["ALMA", "private"], ["IllustrisTNG", "unknown"],
  ]);
  assert.deepEqual(result.software, []);
});
test("avoid shared status across sources and repeated evidence", () => {
  const result = analyze(["SDSS, Gaia data are publicly available. SDSS, Gaia data are publicly available."]);
  assert.deepEqual(result.data.map(d => d.status), ["unknown", "unknown"]);
});
test("duplicate comparison accepts numeric year and keeps conflicting records", () => {
  const a = {title:"Dust", doi:"10.1234/a", year:2026};
  const result = selectUnique([a, {...a,year:"2026"}, {...a,year:"2025"}]);
  assert.deepEqual(result.map(x=>x.skip), [false,true,false]);
});

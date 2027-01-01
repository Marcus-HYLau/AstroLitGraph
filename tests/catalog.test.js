import { test } from "node:test";
import assert from "node:assert/strict";
import {
  lookup,
  similarity,
  linked,
  collaborators,
} from "../extension/src/research/catalog.js";
const title = "Magnetic field evolution in clusters";
function mock(t, fn) {
  t.mock.method(globalThis, "fetch", async (url) => {
    assert(!url.includes("api_key"));
    const r = fn(url);
    return new Response(JSON.stringify(r), { status: r ? 200 : 404 });
  });
}
const work = {
  id: "https://openalex.org/W44",
  title,
  doi: "https://doi.org/10.1234/t",
  authorships: [
    {
      author: { id: "https://openalex.org/A55", display_name: "J Doe" },
      institutions: [{ display_name: "Institute" }],
    },
  ],
  referenced_works: ["https://openalex.org/W11"],
};
test("resolve arXiv version to publication, graph, references and collaborators", async (t) => {
  mock(t, (u) =>
    u.includes("datacite")
      ? {
          data: {
            attributes: {
              titles: [{ title }],
              creators: [],
              relatedIdentifiers: [
                {
                  relationType: "IsVersionOf",
                  relatedIdentifierType: "DOI",
                  relatedIdentifier: "10.1234/t",
                },
              ],
            },
          },
        }
      : u.includes("crossref")
        ? null
        : u.includes("author.id")
          ? {
              results: [
                {
                  authorships: [
                    ...work.authorships,
                    {
                      author: {
                        id: "https://openalex.org/A6",
                        display_name: "Eve",
                      },
                    },
                  ],
                },
              ],
            }
          : u.includes("filter=")
            ? { results: [work] }
            : work,
  );
  const { result } = await lookup({ eprint: "1906.11240v1" });
  assert.equal(result.people[0].unit, "Institute");
  assert.equal(result.wid, "W44");
  assert.equal((await linked(result, "references")).length, 1);
  assert.equal((await collaborators(result.people[0]))[0].name, "Eve");
});
test("uncertain title requires approval", async (t) => {
  mock(t, (u) =>
    u.includes("crossref")
      ? null
      : u.includes("filter=")
        ? { results: [work] }
        : work,
  );
  assert.equal((await lookup({ title: title + " II" })).review, true);
  assert.equal(similarity(title, title), 1);
});
test("avoid guessing an author for an unindexed document", async (t) => {
  mock(t, () => null);
  assert.equal(await lookup({ doi: "10.1234/test" }), null);
});

test("conflicting preprint must not replace the DOI or supply authors", async t => {
  mock(t, url => url.includes("datacite") ? { data: { attributes: {
    titles: [{title:"Different work"}], creators:[{name:"Unrelated Author"}],
    relatedIdentifiers:[{relatedIdentifierType:"DOI", relationType:"IsPreprintOf", relatedIdentifier:"10.1234/other"}]
  }}} : url.includes("crossref") ? null : work);
  const {review, result} = await lookup({doi:"10.1234/t", eprint:"1906.11240"});
  assert.equal(review,true);
  assert.equal(result.doi,"10.1234/t");
  assert.equal(result.author,"J Doe");
  assert.equal(result.eprint,"");
});
test("discard a provider response for a different DOI", async t => {
  mock(t, url => url.includes("crossref") ? null : work);
  assert.equal(await lookup({doi:"10.1234/wrong"}),null);
});
test("incompatible titles do not contribute affiliations", async t => {
  mock(t, url => url.includes("crossref") ? {message:{
    DOI:"10.1234/t",title:["Dust at high redshift"],author:[{given:"J",family:"Doe"}]
  }} : work);
  const {review,result}=await lookup({doi:"10.1234/t"});
  assert.equal(review,true);
  assert.equal(result.people[0].unit,undefined);
  assert.equal(result.wid,undefined);
});

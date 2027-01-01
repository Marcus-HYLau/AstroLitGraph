import { test } from "node:test";
import assert from "node:assert/strict";
import { validId, direct, infer } from "../extension/src/research/identity.js";
const du = "0000-0002-3954-617X",
  liu = "0009-0004-1140-6951";
const people = [
  { name: "Cuihua Du" },
  { name: "Mingji Deng" },
  { name: "HaoYang Liu", orcid: du },
];
const article = {
  DOI: "10.3847/1538-4357/ae3bd3",
  author: [
    { given: "Cuihua", family: "Du", ORCID: du, "authenticated-orcid": true },
    { given: "Mingji", family: "Deng" },
    { given: "HaoYang", family: "Liu" },
  ],
};
const examples = ["202555965", "202557476"].map((id) => ({
  DOI: "10.1051/0004-6361/" + id,
  author: [
    ...article.author.slice(0, 2),
    {
      given: "Haoyang",
      family: "Liu",
      ORCID: liu,
      affiliation: [{ name: "University of Chinese Academy of Sciences" }],
    },
  ],
}));
test("ignore stale profile ID and verify author-specific slot", () => {
  assert.equal(validId("0009-0004-1140-6952"), undefined);
  const matched = direct(people, article);
  assert.equal(matched[0].orcid, du);
  assert(!matched[2].orcid);
  assert(!direct([...people, people[0]], article)[0].orcid);
});
test("independent works, shared authors and affiliation required", () => {
  const get = (works) => infer(people, article, works)[2].orcid;
  assert.equal(get(examples), liu);
  assert(!get([examples[0], examples[0]]));
  const other = structuredClone(examples);
  other[0].author[2].affiliation[0].name = "Other";
  assert(!get(other));
  const wrong = structuredClone(examples);
  wrong[0].author[2].ORCID = du;
  assert(!get(wrong));
});

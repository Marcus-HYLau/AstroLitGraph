import { test } from "node:test";
import assert from "node:assert/strict";
import { profile } from "../extension/src/research/network.js";
test("DOI counts, external coauthors, ambiguous and inconsistent author records", () => {
  const paper = { doi: "10.1000/home", title: "Home", year: 2026 };
  const team = [
    { name: "A One", orcid: "0000-0002-3954-617X" },
    { name: "B Two" },
  ];
  const work = {
    DOI: "10.1000/other",
    author: [
      { name: "A One", ORCID: team[0].orcid },
      { name: "B Two" },
      { name: "C Three" },
    ],
    published: { "date-parts": [[2024]] },
  };
  const list = profile(paper, team, 1, [
    work,
    work,
    { ...work, DOI: paper.doi },
    { ...work, DOI: "10.1000/x", author: [...work.author, { name: "B Two" }] },
  ]);
  assert.equal(list.works.length, 2);
  assert.equal(list.peers[0].works.length, 2);
  assert.equal(list.peers[1].slot, undefined);
  assert.equal(list.works[1].inferred, true);
  assert.equal(
    profile(paper, team, 0, [
      {
        ...work,
        author: [
          { name: "A One", ORCID: "0009-0004-1140-6951" },
          ...work.author.slice(1),
        ],
      },
    ]).works.length,
    1,
  );
});

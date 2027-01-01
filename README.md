# AstroLitGraph

[![License: MIT](https://img.shields.io/badge/License-MIT-2ea44f.svg)](LICENSE)
[![JavaScript](https://img.shields.io/badge/JavaScript-323330?logo=javascript&logoColor=F7DF1E)](extension/src/ui/app.js)
[![HTML5](https://img.shields.io/badge/HTML5-E34F26?logo=html5&logoColor=white)](extension/index.html)
[![CSS](https://img.shields.io/badge/CSS-663399?logo=css&logoColor=white)](extension/src/ui/style.css)
[![Citation: CFF 1.2.0](https://img.shields.io/badge/Citation-CFF%201.2.0-007ACC)](CITATION.cff)
[![AI-assisted: OpenAI](https://img.shields.io/badge/AI--assisted-OpenAI-10A37F)](#contributors)

**Trace an astronomy paper from its bibliography to the data, software, and people behind it.**

[Quick start](#quick-start) · [Worked example](#worked-example) · [Methods](#methods-and-interpretation) · [中文使用指南](docs/guide-zh.md) · [Validation](#validation)

AstroLitGraph is a Chrome extension for reading astronomical literature. It extracts evidence from a local PDF, resolves the paper against public bibliographic services, and builds a coauthorship graph around that paper. Every data clue carries a page number and a text excerpt so that readers can check the interpretation against the paper.

Version **0.6.2** · Chrome 116+ · Manifest V3 · English, 简体中文, Español

![Four example evidence cards with availability filters, page numbers and links to archive portals](docs/images/evidence-en.jpg)

*Figure 1. A synthetic example in the English interface. The cards distinguish a public data release, access on request, a future release, and a statement of non-availability. The statements illustrate the classifier and make no claims about the archives themselves.*

## Quick start

Download the source archive from **Code → Download ZIP** and extract it, or clone the repository.

~~~bash
git clone https://github.com/Marcus-HYLau/AstroLitGraph.git
cd AstroLitGraph
~~~

1. Open **chrome://extensions** in Chrome and enable **Developer mode**.
2. Choose **Load unpacked** and select the `extension/` directory containing `manifest.json`. Keep that directory in place.
3. Open AstroLitGraph from the extensions menu. Choose a language in the header.
4. Drop a PDF on the home page, or search by DOI, arXiv identifier, or title.

The extension bundles its runtime dependencies. Installation needs no build step or user-supplied API key. Network access is required for metadata and author lookups. Public endpoints may throttle or deny anonymous requests.

## Worked example

Consider [*A Low-mass Model of the Milky Way: The Disk Warp Resulting from a Galaxy Merger*](https://doi.org/10.3847/1538-4357/ae3bd3).

1. Enter `10.3847/1538-4357/ae3bd3` in the search field. Under **Paper**, check the title and author order against the publisher record. If a candidate needs review, choose **Use this match** only after checking the identifiers.
2. Under **Graph**, select an author and choose **Explore coauthors** when available. Select a collaborator to inspect the shared papers. Follow a DOI to verify an edge.
3. Open a local copy of the paper with **Open PDF**. Under **Data**, select a status and compare each excerpt with the corresponding PDF page. Under **Code**, inspect software names and repository links. A DOI lookup alone supplies no full-text evidence.
4. Under **Cite**, choose BibTeX or a formatted style. Use **Add to citations** to include the paper in an export.

Records returned by public services change over time. The paper title is a useful check on this example. The number of collaborators is sample-dependent.

### A reproducible BibTeX check

Save the following two entries as `example.bib` and import the file.

~~~bibtex
@article{Deng2026,
  title = {A Low-mass Model of the Milky Way: The Disk Warp Resulting from a Galaxy Merger},
  doi   = {10.3847/1538-4357/ae3bd3}
}
@article{DengWarp,
  title = {A Low-mass Model of the Milky Way: The Disk Warp Resulting from a Galaxy Merger},
  doi   = {10.3847/1538-4357/AE3BD3}
}
~~~

In a fresh library, **Select unique** keeps the first entry selected and unchecks the second. Both records remain available. Use **Preview** to inspect the export. Before dropping a key, check whether your manuscript cites it. The example deliberately omits publication fields to isolate DOI normalization.

## Methods and interpretation

| View | Input and method | Interpretation |
| --- | --- | --- |
| Paper | PDF.js extracts text and layout. English OCR runs on pages with little text. DataCite, Crossref and OpenAlex provide metadata. | Check ambiguous matches against the title page. Publisher and preprint records can differ. |
| Cite | Normalized DOI and ADS bibcode support duplicate selection. CSL styles include GB/T 7714-2015, APA, MLA and Chicago author-date. | A shared title alone cannot exclude an entry. Check citation keys, arXiv versions, macros and custom fields before exporting. |
| Data | English rules match survey, archive and simulation names and classify nearby availability language. | Each count represents displayed excerpts. At most two distinct excerpts are kept per source and status. Page numbers follow PDF order. |
| Code | Text patterns identify software names, some version strings and repository URLs. | A mention does not establish which version ran or whether an analysis is reproducible. |
| Graph | Author identities are checked against publication metadata, public ORCID records and evidence from other works. | An edge represents coauthorship in the retrieved sample. It cannot establish supervision or lab membership. |

### How to read the graph

The focal paper contributes its byline. For an identified author, the profile can retrieve up to 100 recent Crossref records. External works without a DOI or with more than 50 authors are excluded. This can substantially underrepresent large survey collaborations.

For authors *i* and *j*, the edge weight is the number of distinct retained works on which both appear. A thicker edge indicates more shared works in this sample. Solid circles identify authors of the focal paper. Dashed circles identify other collaborators. The focused view displays up to eight neighbors. Inspect the side list for additional entries.

A work marked **≈** is a candidate inferred from a name and a known coauthor. Check the underlying paper before attributing it to a researcher. Missing ORCID evidence leaves identity unresolved. Node position and animation have no statistical meaning.

### How to interpret access claims

A project portal identifies where to investigate a dataset. Confirm the release, simulation run, snapshot and access conditions at the archive. A planned release remains unconfirmed. Sentences spanning columns or pages, complex negation, and mixed statements about several products can defeat the rules.

## Storage and network access

PDF parsing and OCR run locally. IndexedDB stores paper records, abstracts, citation entries and evidence excerpts. The extension does not retain the complete PDF. Reopen the original file to repeat extraction. Export important bibliographies before removing the extension.

Queries may send titles, names or identifiers to [Crossref](https://www.crossref.org/), [DataCite](https://datacite.org/), [OpenAlex](https://openalex.org/) and [ORCID](https://orcid.org/). Consider this before processing unpublished work. ADS and Google Scholar links open external searches. Reference and citing-paper lists use OpenAlex and are limited to 50 entries per request.

## Validation

With Node.js 22 or newer, run the test suite from the repository root.

~~~bash
npm test
~~~

The tests cover bibliographic conflicts, duplicate selection, text evidence, author identification and collaboration counts. Mocked responses isolate matching rules from changes in public catalogs. Passing tests do not measure identity precision, OCR accuracy or live service availability.

## Repository layout

The Chrome entry points stay in [extension/](extension/). Load this directory directly in Chrome.

| Directory | Contents |
| --- | --- |
| [extension/src/ui](extension/src/ui/) | Page rendering, translations, icons and styles |
| [extension/src/platform](extension/src/platform/) | Chrome service worker and tab management |
| [extension/src/pdf](extension/src/pdf/) | PDF ingestion, page extraction and OCR |
| [extension/src/literature](extension/src/literature/) | BibTeX, evidence extraction and citation formatting |
| [extension/src/research](extension/src/research/) | Catalog queries, author identification and collaboration graphs |
| [extension/assets/images](extension/assets/images/) | Astronomical imagery |
| [extension/vendor](extension/vendor/) | Bundled PDF, OCR and citation libraries with their notices |
| [tests](tests/) | Node.js regression tests |
| [docs](docs/) | User guide, design notes, comparison, third-party notices and screenshots |


When reporting a mismatch, include a public DOI, the affected view, the expected result and the extension version. Remove private text and personal records from screenshots.

## Contributors

- **[Marcus Haoyang Lau](https://github.com/Marcus-HYLau)** — Project lead and maintainer. Defined the scientific scope, research workflows, and interface requirements.
- **GPT (OpenAI)** — AI assistant for implementation, interface design, testing, and documentation.

## Citation

If you use AstroLitGraph in a publication, please cite the version you used.
The [citation metadata](CITATION.cff) describe the following release.

> Lau, M. H. (2027). *AstroLitGraph* (Version 0.6.2) [Computer software]. GitHub. https://github.com/Marcus-HYLau/AstroLitGraph/tree/v0.6.2

## License and attribution

Original AstroLitGraph code and documentation are distributed under the [MIT License](LICENSE).
Bundled third-party software, citation styles, locale files and images retain their respective terms.

See [third-party notices](docs/NOTICE.md) for bundled software, styles and astronomical images. The design notes in [PROJECT.md](docs/PROJECT.md) describe the original scope. This README describes version 0.6.2.

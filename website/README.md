# Applied AI companion website

A static, accessible catalog of the engineering resources in the repository's root README, built with Astro, TypeScript and Tailwind CSS. The site is designed for GitHub Pages at `https://upgundecha.github.io/applied-ai/`; no backend, paid API, external runtime service or database is required.

## Run locally

Use Node.js 24 and npm. From a full checkout of the repository:

```sh
cd website
npm ci
npm run dev
```

Open the local URL printed by Astro, including the `/applied-ai/` base path.

```sh
npm run generate     # regenerate catalog from the root README
npm run check        # type-check (generate first)
npm test             # catalog and filtering unit tests
npm run build        # generate, compile and produce sitemap in dist/
npx playwright install --with-deps chromium
npm run test:e2e     # test compiled site on desktop and mobile
npm run preview      # preview the compiled website
```

Generated catalog, build output, browser artifacts and dependencies are ignored. The lockfile pins dependencies for repeatable CI builds.

## Catalog and editorial workflow

The root README remains the canonical source of resource titles, URLs, organizations and publication years. The build recognizes the Organizations section, organization details/summary blocks, resource headings and optional year headings. It supports articles, videos, research papers and other resources, including linked indexes. A malformed resource line fails validation rather than disappearing silently. URL normalization removes known tracking parameters and deduplicates shared links while retaining meaningful query parameters and fragments for comparison. Outbound links retain the original source URL. Site-wide counts count a shared resource once; company and industry totals count it where it is associated. Industry totals may overlap.

- `config/industries.json`: controlled industry taxonomy, including Frontier Labs and Unclassified.
- `config/companies.json`: company-to-industry mapping; optional description, logo and official engineering blog URL. Companies without a mapping remain visible as Unclassified; absent logos use monograms.
- `config/topics.json`: controlled topic taxonomy and deterministic case-insensitive title matching rules. Topics may be incomplete, especially for generic titles; no LLM is called during builds.
- `config/overrides.json`: editorial overrides keyed by source URL; titles, topics, resource type and exact publication date can be corrected. For example:

```json
{
  "https://example.com/engineering/agent-platform": {
    "topics": ["ai-agents", "agent-platforms"],
    "type": "blog",
    "date": "2026-01-15"
  }
}
```

Contributor workflow stays the same: add resources to the root README. The website CI workflow generates and validates the catalog, type-checks, runs tests and builds the site whenever a relevant PR is opened or updated. Contributors can optionally update metadata. When a change merges to main, the deployment workflow rebuilds and publishes the site after validation. No generated catalog data needs to be edited or committed.

Publication years come from README headings; missing years are shown as Undated. Exact dates are shown only when curated. Git history supplies catalog and per-company update dates (not publication dates); use a full checkout for these dates. A shallow checkout or archive without Git history omits unavailable dates.

## UX and interaction

- Landing page: repo description, company/resource/topic/industry counts, resource type breakdown, industry navigation and company explorer.
- Company explorer: search titles, company names, industry names and topic labels; multi-select industries, companies, topics and resource types. Values within one facet are ORed; facets are combined with AND on the same resource. Results show matching counts; total site stats remain global.
- Card and sortable list views with local preference persistence, five ranked topic tags and a keyboard/touch/mouse accessible +N disclosure. Cards and rows link to company pages.
- Company pages: counts, industries, all assigned topics, source links, resource types (multi-select), optional date, year groups and filters. Drilling down from either directory layout carries the current search, topics and resource types. The Back to results breadcrumb restores the original directory, filters and sorting; clearing or changing filters inside a company does not change the original directory state.
- Industry index and industry detail pages; shareable filter/sort URLs; responsive layout, Signal graphite/orange palette with persistent light/dark theme; no remote asset dependencies by default.
- Alphabetical pagination via Load more; all resources remain available in the static HTML when JavaScript is unavailable. Filtering and saved preferences require JavaScript.

## Enable GitHub Pages

After review and approval, the repository owner needs to choose **Settings → Pages → Build and deployment → Source → GitHub Actions** (if not already configured). Then merge the PR or run **Deploy Applied AI to GitHub Pages** on the main branch. The deployed URL becomes active after the workflow completes. No Pages settings are changed by this change. The current README is kept intact; a companion website link can be added once deployment is verified.

The CI workflow has read-only repository permissions and does not publish on PRs. Only the main-branch deployment job has the Pages and OIDC permissions. For deployment failures, inspect the Actions run and Pages configuration; previously published static artifacts remain in place until another deployment succeeds.

## Current classification limitations

Industries are editorial classifications of organizations and may span multiple sectors. Topic assignment is inferred from titles rather than the full article content. Untagged resources remain visible. Review industry mappings and topic overrides alongside new contributions.

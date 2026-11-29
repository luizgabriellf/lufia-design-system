# AI layer

Files that let coding agents use and change this repository without guessing. Everything here is product-agnostic.

| File                           | Audience                   | Origin                                                                                                         |
| ------------------------------ | -------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `AGENTS.md` (repository root)  | Agents changing the repo   | Hand-written; `CLAUDE.md`, `.github/copilot-instructions.md` and `.cursor/rules/design-system.mdc` point to it |
| `docs/ai/CONSUMING.md`         | Agents using the package   | Hand-written                                                                                                   |
| `docs/ai/components.json`      | Both                       | Generated from the TypeScript types, MDX and stories                                                           |
| `docs/ai/components/<Name>.md` | Both                       | Generated, one spec per exported component                                                                     |
| `docs/ai/llms.txt`             | Agents browsing the site   | Generated index, format from llmstxt.org                                                                       |
| `docs/ai/llms-full.txt`        | Agents that want one file  | Generated: consuming guide, motion rules, the Foundations pages and every spec                                 |
| `docs/ai/llms-<category>.txt`  | Agents with a small budget | Generated: the same specs, one file per category (`llms-forms.txt`...) plus `llms-foundations.txt`             |
| `docs/ai/agent-index.md`       | Agents using the package   | Generated: every component, its import path, status and key props, in at most 8 KB                             |
| `src/cli/lufia-ai/`            | Agents using the package   | Hand-written plain ESM: lookup core, MCP server; `src/cli/lufia-ai.js` is the `lufia-ai` bin                   |

## How the manifest is generated

`scripts/ai/build-manifest.mjs` uses the TypeScript compiler API. For each component directory re-exported from
`src/index.ts` it reads the exports of the directory's index barrel and, per export:

- a component: the props of its first parameter (JSDoc as description, `@default` or the destructuring default as default,
  union members merged, native element attributes counted but not listed);
- a hook or function: its signature and parameters; for a hook that returns an object type (`T` or `T | null`), also the
  members of that type (`returnMembers`: name, type, required, JSDoc), so `useToast()` lists `show`, `dismiss` and the rest;
- props typed as a union of forms (for example a button that is a `<button>` or, with `href`, a link): the flat `props`
  list stays, and `variants` adds the discriminant prop and, per form, the props that set it apart (type, required,
  JSDoc). The spec renders it as a "Variants" section.

It adds the category, summary and WAI-ARIA pattern from `src/docs/taxonomy.ts`, the status, usage example, when-to-use
lists, keyboard table and accessibility notes from the component's `.mdx` (the keyboard table is the "Keyboard" section, or
else a table whose first column is "Key" inside "Accessibility"), the story ids from its `.stories.tsx`, and the
`--lufia-*` tokens read by its CSS Module. The output has no timestamp and no package version, so it only changes when a
component changes. `scripts/ai/render.mjs` turns the manifest into the specs and llms files.

`a11y.keyboard` is the table (a list of key and action), or the string `"none"`: the component has no keyboard interaction
of its own, and its spec says so ("No keyboard interaction of its own."). It is `"none"` only for a component listed in
`KEYBOARD_EXEMPT` in `scripts/ai/build-manifest.mjs`, with a reason (a static display, a motion wrapper, a hook that
returns state); a missing table is never read as "none". The generator also looks at the component's source
(`rendersFocusable`: a native button, link, input, select or textarea, `href=`, `tabIndex`, `onKeyDown`, or the package's
`Button`, `IconButton`, `Link` or `MoreActions`, comments ignored). A component with `"use client"` or focusable output
and no table fails `npm run verify:ai-docs`, so an interactive component cannot ship without its keys documented.

The Foundations pages (`src/docs/Foundations/*.mdx`) are read by `scripts/ai/foundations.mjs`: the JSX is dropped, a
`DocTable` becomes a Markdown table and a `TokenTable` becomes a pointer to `lufia-ai tokens --category <name>`. They are
linked from `llms.txt` (section Docs), their text is in `llms-full.txt` and in `llms-foundations.txt`. A new page is picked
up on the next `npm run build:ai-docs`; the reading order is `ORDER` in that file.

To improve a spec, improve its source: JSDoc on the props, or a section in the MDX. Never edit the generated files.

## Query CLI

`scripts/ai/query.mjs` is a read-only lookup over `docs/ai/components.json`, so an agent does not have to load the whole
manifest:

```bash
npm run ai:list                          # every component, one line each (--json for structured output)
npm run ai:search -- "confirm deleting"  # ranked matches (--limit 1..20, --json)
npm run ai:show -- Button                # imports, props, example, accessibility, Storybook link
```

Search terms are OR-ed and weighted by where they match (name, summary, guidance, category, prop names); the start of a
word ("drop" in "dropdown", "dialog" in `ConfirmDialog`) counts for more than a match inside a word. Search does no
synonyms, so a summary should use the plain word people search for. Stopwords and
terms under two characters are dropped, a component matching more terms ranks higher, and an exact component name always
comes first. It never infers anything: every prop, type and import comes from the manifest.

Tokens and release notes have the same two entry points (`npm run tokens` builds the token data first):

```bash
npm run ai:tokens -- "focus ring"        # tokens by name, category or description (--category color, --limit 1..200, --json)
npm run ai:changes -- 0.80.0             # release notes newer than a version (--json)
```

A token result gives the `--lufia-*` name, its layer and category, the light and dark value (default theme) and its
description. A primitive (`core.*`, the raw palette and scales) is marked `usable: false` and "do not use directly": read
the semantic token that aliases it. Brand themes live in the consuming apps, so only the default theme is described.

## The agent index

`docs/ai/agent-index.md` is a block for a consuming app to paste into its own `AGENTS.md`, where it is always in the
agent's context (the lookup CLI and the MCP server only help when the agent decides to call them). `scripts/ai/agent-index.mjs`
renders it from the manifest: a short legend and the rules, then one line per component, grouped by category
(`scripts/ai/categories.mjs`, the order `llms.txt` uses):

- the import path is `@lufia/design-system/components/<Name>` unless the line carries another subpath in brackets
  (`[motion]`);
- the status is written only when it is not `beta`;
- the key props are the component's own props, required ones first and marked `*`, then in declaration order, with
  `+N` for the ones left out; `className`, `ref`, `style`, `children` and native attributes are never listed. A hook
  lists its arguments; other components and hooks exported from the same path follow `also`.

The block is capped at 8 KB (`AGENT_INDEX_MAX_BYTES`). The renderer lists up to 12 props per component and lowers that
number until the block fits, so the file keeps fitting as components are added; it throws when even the bare list does
not fit. The output depends only on the manifest (no date, no version), and sits between two marker comments so an app
can replace the whole block on upgrade. `scripts/ai/agent-index.test.mjs` covers the cap, the determinism and that every
component is listed.

## Regenerate

```bash
npm run build:ai-docs     # writes docs/ai/components/, components.json, llms.txt, llms-full.txt, llms-<category>.txt, agent-index.md
npm run build:agent-index # rewrites only agent-index.md, from the committed components.json (no TypeScript pass)
npm run verify:ai-docs    # the drift gate
```

## The drift gate

`npm run verify:ai-docs` (part of `npm run check` and so of CI) fails when:

- a generated file (the agent index included) differs from a fresh regeneration, is missing, or is stale (a spec for a
  removed component), or the agent index cannot be rendered within its 8 KB cap;
- a component exported from `src/index.ts` is missing from `components.json` or has no spec;
- the export names of `src/index.ts` (read with the TypeScript checker) and the names `components.json` documents differ,
  either way (an export that is not documented, or a documented name that is no longer exported);
- a component with `"use client"` or focusable output has no keyboard table and no `KEYBOARD_EXEMPT` entry; a static
  component has neither a table, prose notes nor an entry; `"none"` has no entry; or an entry is stale (the component
  has a table, or is gone);
- the `usage` snippet of a component does not type-check against `src/` (`scripts/ai/usage-check.mjs`: one TypeScript
  program, virtual `.tsx` files, nothing written to disk; a snippet is a fragment, so a name it leaves to the app is
  declared as `any`, but a name the package exports (`Button`, `PlusIcon`) never is: it must be imported in the snippet,
  or the gate fails; a module outside the package is ignored; a component without a snippet, `ChartKit` today, is
  skipped and the gate names it);
- a prop of an exported component has no JSDoc description in `components.json` (the failure lists each `Export.prop`);
- `AGENTS.md`, this file, `CONSUMING.md` or the Copilot file reference a path or an `npm run` script that does not exist;
- `CLAUDE.md` is not exactly `@AGENTS.md`, or the Cursor rule or Copilot file does not point to `AGENTS.md`;
- the leak gate (`scripts/ai/verify-leaks.mjs`) finds a denylisted identifier in a tracked file or in `dist/`. The denylist
  is not in the repository: it comes from `LUFIA_LEAK_TOKENS` or a local config file, and the gate skips with a notice when
  neither exists (see "Leak gate" in `AGENTS.md`). Output gives the file, the line and the token's index, never the word.

## Publishing

`npm run build-storybook` ends with `scripts/ai/publish.mjs`, which copies the files into `storybook-static`, so the GitHub
Pages deploy serves them at the site root: `llms.txt`, `llms-full.txt`, one `llms-<category>.txt` per category (and `llms-foundations.txt`), `agent-index.md`, `components.json`, plus `/ai/CONSUMING.md` and
`/ai/components/<Name>.md` (the targets of the links in `llms.txt`). The generated `docs/ai` files are not published in the npm package; they live in the repo and on Pages.

Storybook's own native components manifest (`features.componentsManifest` in `.storybook/main.ts`) is also built into
`storybook-static/manifests/components.json`, so Pages serves it at `/manifests/components.json`. It is independent of
`docs/ai/components.json`; CI asserts that it contains a known component.

## Shipped with the package: `lufia-ai`

`scripts/postbuild.mjs` copies `components.json`, `llms.txt`, `llms-full.txt`, `agent-index.md`, `CONSUMING.md`, `CHANGELOG.md`
and the per-component specs into `dist/ai/` (exported as `@lufia/design-system/ai/*`), writes `dist/ai/tokens.json` (the compact
token data, compacted from the token build's `dist/tokens.json` by `scripts/ai/tokens.mjs`), and copies the plain-ESM CLI into
`dist/cli/`. The `lufia-ai` bin (`search`, `list`, `show`, `tokens`, `changes`, `version`, `mcp`) reads those files relative
to its own file, so it always answers for the installed version, offline. An unknown component name is answered with
the three closest matches ("Did you mean ..."). `lufia-ai mcp` is a hand-written stdio MCP server (no runtime dependency; newline-delimited
JSON-RPC; the legacy `initialize` handshake for revisions up to 2025-11-25, and the stateless 2026-07-28 mode (per-request version `_meta`, `resultType`, `ttlMs`/`cacheScope`, server identity in `_meta`, error -32022 on an unsupported version)).
Tools, all read-only (`readOnlyHint`): `search_components`, `get_component`, `list_components`, `list_tokens` (`query`,
`category`, `limit`) and `changes_since` (`version`). Every result carries `structuredContent` next to the text content
(arrays are wrapped as `{ "results": [...] }`), and every tool declares an `outputSchema`: the tool's own shape, or
`{ error, suggestions? }` for an `isError` result (an unknown component lists the top three matches). Resources
(the methods resources/list, resources/read and resources/templates/list): `lufia://llms.txt`, `lufia://agent-index.md`,
`lufia://tokens` (JSON) and `lufia://component/<Name>` (the Markdown spec); an unknown URI answers -32002. The lookup logic lives only in
`src/cli/lufia-ai/core.js`; `scripts/ai/query.mjs` (the `ai:*` scripts) is a thin wrapper pointing it at `docs/ai/`, so the
repository script and the shipped CLI cannot drift. Tests: `scripts/ai/lufia-ai.test.mjs` (CLI and stdio MCP), `scripts/ai/tokens.test.mjs`, `scripts/ai/foundations.test.mjs`,
`scripts/ai/usage-check.test.mjs`, and the Next.js consumer smoke runs
`npx --no-install lufia-ai` from the packed install. User setup and MCP client configs: `CONSUMING.md`.

## Storybook MCP (local only)

`.storybook/main.ts` registers `@storybook/addon-mcp` (docs and dev toolsets). While `npm run storybook` runs, coding agents
can reach `http://127.0.0.1:6006/mcp` (`docs-list`, `docs-show`). The script passes `--host 127.0.0.1`, so the dev server and
its MCP endpoint are not exposed on the network. The published Pages site is static and has no MCP endpoint.

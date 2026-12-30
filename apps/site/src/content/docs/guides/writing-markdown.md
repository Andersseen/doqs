---
title: Writing Markdown
description: Frontmatter, groups, ordering, nested folders and slugs.
group: Guides
order: 12
---

Documents are ordinary Markdown files below `src/content/<contentDirectory>`, rendered by Analog's content pipeline. Doqs reads their frontmatter to build routes and navigation.

## Frontmatter

```markdown
---
title: Button
description: Optional. Used for the page and the meta description.
group: Components
order: 2
slug: ui/button
demo: product-button
---
```

| Key | Default | Purpose |
| --- | --- | --- |
| `title` | the file name | Page heading, navigation label and document title |
| `description` | none | Introduction text and meta description |
| `group` | the folder, or `Guide` | Sidebar and index section |
| `order` | `100` | Sort position; ties sort by URL |
| `slug` | the file path | Replaces the whole path below the mount path |
| `demo` | none | A registered component appended to this document |

YAML reads `title: 2026` as a number and `title: 2026-03-01` as a date; Doqs shows both as you wrote them. A list or an object in `title`, `description` or `group` stops the build with an error that names the file.

## Routes

Without a `slug`, `src/content/docs/guides/setup.md` is served at `/docs/guides/setup`, and `index.md` represents its folder. Slug segments may contain letters, numbers, `_`, `-` and `~`. Letters include accents and other alphabets: `instalación.md` is served at `/docs/instalación`.

Invalid slugs and two documents on one URL fail with a diagnostic naming the files. `pnpm exec doq doctor` finds them before a build does.

## Headings and the table of contents

Use one `##` per section; the page's `<h1>` comes from `title`. The table of contents lists the headings, and a link such as `/docs/installation#packages` scrolls to its heading once the page has rendered. Repeated heading text gets numeric suffixes (`usage`, `usage-1`); the [deterministic plugin](/docs/operations/deterministic-vite-plugin) keeps those suffixes stable between builds.

## Links

Link to another document with its public URL, `[Installation](/docs/installation)`, or with the relative path of its Markdown file, `[Installation](../installation.md#packages)`. The second form also works on GitHub and in editors: Doqs replaces it with the public URL, including a custom `slug` and `index.md` folders.

A relative link stays in the version and language of its page. When the target is not translated, it opens the default language if `fallback` is `'default-locale'`. If the file does not exist, the build log says `Doq: broken link to …` with the file that contains it, and `pnpm exec doq doctor` lists it; the build does not stop.

Absolute paths and URLs are left as written.

## Code

Fenced blocks are highlighted by Analog and get a language label and a copy button. For a caption or tabbed variants, see [Rich Markdown](/docs/guides/rich-markdown).

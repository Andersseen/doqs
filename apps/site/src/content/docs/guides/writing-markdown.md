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

YAML gives a meaning to some characters, so put a value in quotes when it contains `: ` or starts with `@`, `[`, `{`, `*`, `&` or `#`:

```yaml
title: "Guide: first steps"
description: "@doqs/analog in five minutes"
```

Without them the build stops, names the file and the line, and shows the line as it should be.

YAML reads `title: 2026` as a number and `title: 2026-03-01` as a date; Doqs shows both as you wrote them. A number that YAML changes cannot be recovered: `title: 1.10` becomes `1.1`. The build log and `pnpm exec doq doctor` warn about it; write `title: "1.10"`. A list or an object in `title`, `description` or `group` stops the build with an error that names the file.

## Routes

Without a `slug`, `src/content/docs/guides/setup.md` is served at `/docs/guides/setup`, and `index.md` represents its folder. Slug segments may contain letters, numbers, `_`, `-` and `~`. Letters include accents and other alphabets: `instalación.md` is served at `/docs/instalación`.

Invalid slugs and two documents on one URL fail with a diagnostic naming the files. `pnpm exec doq doctor` finds them before a build does.

## Headings and the table of contents

Use one `##` per section; the page's `<h1>` comes from `title`. The table of contents lists the headings, and a link such as `/docs/installation#packages` scrolls to its heading once the page has rendered. Repeated heading text gets numeric suffixes (`usage`, `usage-1`); the [deterministic plugin](/docs/operations/deterministic-vite-plugin) keeps those suffixes stable between builds.

## Links

Link to another document with its public URL, `[Installation](/docs/installation)`, or with the relative path of its Markdown file, `[Installation](../installation.md#packages)`. The second form also works on GitHub and in editors: Doqs replaces it with the public URL, including a custom `slug` and `index.md` folders. From Doqs 0.18, the extension is optional: `[Installation](../installation)` opens the same page.

A relative link stays in the version and language of its page. When the target is not translated, it opens the default language if `fallback` is `'default-locale'`. If the page does not exist, the build log says `Doq: broken link to …` with the file that contains the link, and `pnpm exec doq doctor` lists it; the build does not stop.

Absolute paths, URLs and links to other kinds of file, such as a PDF, are left as written.

## Images

Keep an image next to its page and link it with a relative path:

```md
![How a request travels](./request.png)
```

This needs Doqs 0.18 or later and one line in `vite.config.ts`, which `doq init` prints: `doqContentImages()` from `@doqs/analog/vite`. The build copies the image to its assets with a hash in the name, so it can be cached for good. If the image does not exist, the build log and `pnpm exec doq doctor` say so and the build does not stop.

An image in `public/` works too, without the plugin: link it from the root, `![Logo](/logo.png)`. Only Markdown files create pages; anything else in the content folder has no URL of its own.

## Code

Fenced blocks are highlighted by Analog and get a language label and a copy button. For a caption or tabbed variants, see [Rich Markdown](/docs/guides/rich-markdown).

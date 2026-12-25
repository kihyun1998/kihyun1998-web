# kihyun1998.com

A personal site for Ki Hyun Park. Acts as a public index pointing to his blog (hosted elsewhere) and his open-source work.

## Language

**Blog**:
A personal writing destination hosted *outside* this site. kihyun1998.com references it by outbound links only; it does not host or render blog posts.
_Avoid_: writing, posts, journal (all imply content lives here)

**Package**:
A reusable open-source library, plugin, or crate authored by Kihyun — something another developer *installs and builds on top of* (via pub.dev, crates.io, npm, etc.). Its value is in being a building block. Shown in the "Open Source" section. Hand-curated, not auto-pulled from GitHub. A Package belongs to at most one **Family**, and is declared exactly once regardless. See [[adr-0004-open-source-vs-projects]].
_Avoid_: repo (a Package may span multiple repos), library (too narrow — some are plugins or codecs), project (a Package is NOT a Project — see below)

**Family**:
A named group of **Package**s that were built to be used together — one body of work split across registries, such as `justerm` (a Rust core plus its npm consumers). A Family is a layer *above* Package and *below* the Open Source list; it is not a third category alongside Package and Project. Membership is declared by hand, never inferred from a shared name prefix. Its canonical destination is a page on this site (`/open-source/<slug>`), because a Family has no registry page. See [[adr-0007-package-families]].
_Avoid_: suite/collection/group (all fine English, but pick one word and this is it), product (collides with **Project**), monorepo (a Family is a curation fact, not a repository layout)

**Dependency**:
A **Package** that another of Kihyun's Packages uses, declared by hand on the Package that uses it. Installing the using Package pulls it in. Only relations between Kihyun's own Packages count; third-party packages (`flutter`, `meta`, …) are never recorded. Both ends share an **Ecosystem**. See [[adr-0010-dependency-map]].
_Avoid_: requirement, import, parent/child (both imply a hierarchy the relation doesn't have)

**Example Dependency**:
A **Package** used only by another Package's example app — the demo in its repository, not the Package itself — so installing the Package never pulls it in. Recorded alongside **Dependency** but always kept distinct from it.
_Avoid_: dev dependency (a different section of a manifest), demo dependency

**Dependency Map**:
The page drawing every **Package** that has, or is, a **Dependency** or **Example Dependency** as a free-form graph — no layers, no tiers — one per **Ecosystem**, each on its own tab. A Package with neither in either direction sits apart, on a ring around the graph. See [[adr-0010-dependency-map]].
_Avoid_: dependency tree, stack, hierarchy (each implies a shape the map deliberately doesn't have)

**Project**:
A standalone service or application authored by Kihyun that a person *uses directly* — not a building block, but a finished thing you run (a web service, a browser extension, a tool). Conceptually a "service"; displayed under the label "Projects". Hand-curated. May carry an optional one-line description, which a **Package** may not — a Project's name is a product name and carries no context of its own. See [[adr-0004-open-source-vs-projects]] and [[adr-0008-home-introduces-the-person]].
_Avoid_: package/library (those are the building-block category, i.e. **Package**), app (too narrow — some are services, not apps)

**Section Lede**:
The single English line under a section heading saying what that section lists ("Libraries, plugins, and crates other developers install and build on"). Its wording is lifted from this glossary's definition of the thing it describes, so the site and the domain model stay in the same words — if a lede reads badly to a visitor, the definition is what to fix. One per section, never more. Explicitly *not* **Translatable Content**. See [[adr-0008-home-introduces-the-person]].
_Avoid_: subtitle, blurb, tagline, description (the last one is a **Project**'s field, a different thing)

**Ecosystem**:
A short tag (`Flutter`, `Rust`, `npm`) that signals the runtime/registry context of a **Package** to a browsing developer. Chosen for *informativeness* over consistency — pick the tag that most quickly tells a passing developer "this is relevant to me" (it doubles as a hint of which registry the card links to). It is metadata on a Package. (Projects do not currently carry an Ecosystem tag — their metadata is deferred.)
_Avoid_: language (overlaps but isn't the same — "Flutter" is more useful than "Dart"), stack, tech

**Identity Statement**:
A one-to-three-sentence prose introduction at the top of the home page describing who Kihyun is. It is currently the only member of **Translatable Content** — the only surface that flips when the **Language Toggle** is changed.

**Constraints:**
- The Identity Statement does *not* name specific **Ecosystem**s (Flutter, TypeScript, Rust). Those facts live in the Open Source list, where each **Package** carries its Ecosystem tag. The Identity Statement is about *who* Kihyun is, not *what tools* he uses. Future edits that try to inline ecosystem names should be reverted; if you want to surface the cross-ecosystem fact more loudly, change the Open Source list, not the Identity Statement.
- The Identity Statement is short by design — currently a single sentence, with a soft ceiling of three. Length growth should be challenged: if a new fact wants to be added, prefer adding it to a Project card or removing an existing fact to keep the total compact.
- The literal text lives in `src/lib/i18n.ts`, not in this glossary. This file describes the *role* and *constraints* of the Identity Statement, not its current wording.
_Avoid_: bio, headline, tagline (these imply other forms; this one has a specific structural role)

**Translatable Content**:
The closed set of prose surfaces that have a Korean translation alongside their English source. Currently contains only the **Identity Statement**. Adding a new member requires explicit decision (the default for any new text is English-only). The **Language Toggle** affects exactly these surfaces and nothing else.
_Avoid_: localized content (too broad), translations (a property, not a category)

**Language Toggle**:
A UI control that switches **Translatable Content** between English and Korean. Persisted in `localStorage`; no URL routing, no server-side locale negotiation, no `Accept-Language` detection. On first visit, defaults to English. See [[adr-0001-language-strategy]].
_Avoid_: locale switcher, language picker, i18n (all imply heavier infrastructure than exists)

**English-base bilingual**:
This site's localization model: English is the canonical source-of-truth; a narrow **Translatable Content** set has Korean translations swappable via the **Language Toggle**; everything outside that set is English-only and unaffected by the toggle. Korean translations may lag English without consequence — English is always the fallback.
_Avoid_: i18n (too generic), multilingual (implies parity that does not exist)

**Cabin**:
The home page's 3D scene: the inside of a two-seat, driverless car, seen from a passenger seat while it drives. The visitor looks around it and reaches the site through its **Cabin Screen**. Modelled after a real robotaxi interior but carries no maker's name or mark.
_Avoid_: room, car, vehicle (the first is the dropped concept; the others name the outside, not the scene)

**Cabin Screen**:
The single screen hung in front of the **Cabin**'s dashboard, through which the site is navigated. Its tabs are the home page's sections and its content shows the same rows as the lists. At night it also holds a settings page, opened from an icon on its status row, where the ambient light colour is picked; the tabs stay the five sections. It stays at the real screen's size; pressing it brings the view close.
_Avoid_: display, monitor, dashboard (the dashboard is what it stands on)

**Reading Home**:
The home page as a plain document: the **Identity Statement**, then the Open Source, Projects, Blog and **Online** sections. It is what the server sends, what crawlers read, what a visitor gets when the **Cabin** cannot run, and what a visitor can switch to from the **Cabin**. Screen readers read it wherever it is shown; while the Cabin covers it, it takes no focus and is left out of the page, except under the loading cover before the page's script runs.
_Avoid_: lite, lo-fi, fallback page (each describes only one of its roles)

**Online**:
The home page section, and **Cabin Screen** tab, listing where Kihyun is found outside this site: his GitHub profile and the **Blog**.
_Avoid_: contact, social, links

## Relationships

- This site points to **Blog** by outbound links only: one in the nav area, one in the home page's Blog section and one in its **Online** section. There is no content sync, no RSS aggregation, no post preview, no MDX.
- A **Package** and a **Project** are different things (building block vs. finished service). They are shown in two separate page sections: "Open Source" (Packages) and "Projects". See [[adr-0004-open-source-vs-projects]].
- Each **Package** row links to two external destinations, as two icon links: its registry page (pub.dev for Flutter, crates.io for Rust, npm for npm), which carries install info, rendered docs, and version; and its GitHub repository. The name itself is not a link. The repo URL is declared per Package, never derived from the name — monorepo members share one repository. See [[adr-0006-link-packages-to-registry]] and [[adr-0009-package-rows-link-registry-and-repo]].
- Each **Package** card displays exactly two pieces of data: its name and its **Ecosystem** tag. No description, no year, no star count, no status indicator. See [[adr-0003-minimal-project-card]].
- A **Family** appears in the "Open Source" list as a *single collapsed row* — its name plus a member count, in the slot a Package uses for its Ecosystem tag. Its members do not also appear as standalone rows. This holds on the home page and on `/open-source` alike; the Family's own page is the only place members are enumerated, and it shows nothing beyond that list. See [[adr-0007-package-families]].
- The "Open Source" list orders its rows by curation (most-promoted first) within natural **Ecosystem** clusters — no explicit per-Ecosystem headers; the clustering emerges from sort order. A **Family** outranks that clustering: it forms its own cluster, rendered at the position its *earliest member* holds in the curated Package order. So that one array remains the only ordering mechanism — there is no sort by name, count, or Ecosystem anywhere, and promoting a Family means moving its members. On `/open-source`, an Ecosystem filter narrows the list without reordering it, and a Family appears under every Ecosystem its members span. See [[adr-0007-package-families]].
- A **Dependency** is not a **Family**. A Family is a group built to be used together, and a Package joins at most one; Dependencies are pairwise, and a Package may use, and be used by, any number of others. The two are declared independently and neither is inferred from the other. See [[adr-0010-dependency-map]].
- The **Dependency Map** lives at `/open-source/dependencies` and is reached from the heading of the full Open Source list. Package rows never show their Dependencies — a row still carries only its name and **Ecosystem** tag. See [[adr-0003-minimal-project-card]].
- Each **Project** card displays its name, linking to its **canonical destination** — the live service URL (e.g. Just MLB → `https://mlb.kihyun1998.com/`) — plus an optional one-line description beneath it. The description is a clause, not a sentence, is length-capped and validated at build time, and is omitted rather than invented when the name says enough. A "kind" label (e.g. "Web App") remains deferred; not shown for now. See [[adr-0008-home-introduces-the-person]].
- Every section carries a heading set *stronger* than its rows, a **Section Lede** beneath it (the home page's Blog and **Online** sections have none), and — for every section after the first on a page — a rule above it. The site's Package/Project distinction is its organising idea and has to be visible; it used to be rendered quieter than its own content. The break is drawn with spacing and the existing border token only: no card, no new colour, no motion, no third font.
- A **Package**'s destinations are external (its registry and its repo); a **Family** has exactly one and it is internal (its own page). A Family row is the only row in the "Open Source" list that keeps you on this site. Member rows on a Family page are ordinary Package rows and link out the same way. See [[adr-0009-package-rows-link-registry-and-repo]] and [[adr-0007-package-families]].
- The home page shows a *curated, capped* subset of each section (currently up to 6). The cap counts *rows*, so a **Family** costs one slot no matter how many **Package**s it holds. Each section always carries a "See all" link to its full-list page (`/open-source`, `/projects`), which renders the entire curated array — not the raw GitHub account. The link shows even when nothing is truncated, so neither full-list page is ever orphaned from the internal link graph. See [[adr-0005-curated-home-full-pages]].
- The home page is a **Cabin** laid over a **Reading Home**. The Reading Home is: the **Identity Statement** at the top, then the "Open Source" section, the "Projects" section, a "Blog" section holding the one link to the **Blog**, and an "Online" section. The **Cabin Screen**'s tabs are the same five, About being the Identity Statement, and show the same rows; a **Package** row there opens its registry page only. See [[adr-0011-home-is-a-cabin-over-a-reading-home]].
- The home page's first job is to introduce *the person*; the two lists are evidence for a claim the page makes first, not the point of the page. This is why the **Identity Statement** is expected to use its three-sentence headroom rather than sit at one. If it ever wants a fourth sentence, that is the signal to build an `/about` page — not to raise the ceiling. See [[adr-0008-home-introduces-the-person]].
- The wordmark in the nav area is each page's `h1`; section headings are `h2` beneath it, so the document outline matches the visible hierarchy on every route. This holds on the home page in the **Cabin** too, where the site header lies over the scene.
- The nav area holds five internal entries, one per section of the home page (About, Open Source, Projects, Blog, Online), exactly two outbound links — **Blog** (`https://blog.kihyun1998.com`) and GitHub profile (`https://github.com/kihyun1998`) — and the **Language Toggle** and a theme toggle, and, while the **Cabin** is shown, a dome lights toggle, at night an ambient light colour button, and a button that opens the switches of the side windows and the sun visors. An entry zooms the **Cabin** to the **Cabin Screen** on that tab; in the **Reading Home**, and from any other page, it reaches that section. No Twitter, LinkedIn, or email link; anyone needing contact finds it on the GitHub profile. See [[adr-0011-home-is-a-cabin-over-a-reading-home]].
- The theme toggle sets the **Cabin**'s lighting: light is day, dark is night, with the night's ambient light (the dash strip, the door bars and the footwell light, in one colour the visitor picks) and the **Cabin Screen** in its dark style. With no choice made it follows the OS setting, as the theme does everywhere.
- The **Cabin**'s dome lights are off when it starts, by day and by night. A tap on a dome lens switches that light on or off, in either lighting. The dome lights toggle in the nav area is one button for both: with both off or only one on it turns both on, and with both on it turns both off.
- The **Cabin**'s two side windows are up when it starts, by day and by night, and what the visitor did with them is not remembered. A tap on a window's opening, or on its button under the **Cabin Screen**, lowers the glass part of the way or raises it again, and so does its switch in the nav area.
- The **Cabin**'s two sun visors are stowed in the ceiling when it starts, by day and by night, and what the visitor did with them is not remembered. A tap on a visor flips it down or back up, and so does its switch in the nav area.

## Flagged ambiguities

(none yet)

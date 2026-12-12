# Contributing

Corrections, clearer wording and better practical advice are all welcome. Content matters more than styling here.

## Process

1. Branch from `main`.
2. Edit `deck.md` (and `diagrams/architecture.svg` if the architecture changes).
3. Run `npm run build`. It must pass.
4. Open a pull request. CI builds the PDF and attaches it to the run, so reviewers can look at the actual slides.
5. One change per pull request where possible. Say what changed and why.

## Content rules

- **Source or label.** Anything stated as an ASD requirement must trace to the sources and carry the action ID or page (`PRO-13`, `CIF p.5`). Anything else goes in a "How best" column or the architecture, and is suggested good practice.
- **Paraphrase.** Do not paste text from the ASD documents. Short phrases only.
- **No claims of compliance.** The deck describes a design that addresses the actions. It does not say anyone "meets" ASD Essentials. The sources give no rating scheme.
- **Keep IT and OT visible.** Each requirement row says who acts: `OT` or `IT + OT`.
- **Plain language.** British spelling. No em dashes. Short sentences. Explain acronyms the first time.
- **Say what is not covered** rather than guessing.

## Keeping the deck consistent

- Requirement slides use the three columns **Requirement | What is asked | How best to achieve it (suggested)**, with the action IDs under the name:
  `**Remote access**<br><small>PRO-20 · OT</small>`
- Four rows per slide is about the limit at the current font size. Split a slide rather than shrinking text.
- If you add an action to a coverage table, it must map to a numbered component on the diagram, and the diagram text must match.
- If you change the diagram, edit `diagrams/architecture.svg`. Each element has a comment or an id, and the numbers in the boxes match the coverage tables.

## What the checks do

`npm run check` fails when:

- the deck contains an em or en dash;
- an image link is broken;
- an Essentials for OT action is missing from the coverage tables, or an unknown ID appears there;
- any slide's content runs into the footer or off the page.

## Presenter notes

Marp treats an HTML comment that is not a directive as presenter notes, for example `<!-- Say this out loud. -->`. Notes show in the preview and in HTML export, and do not appear in the PDF slides.

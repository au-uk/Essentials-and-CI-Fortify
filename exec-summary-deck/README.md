# ASD Essentials for OT and CI Fortify: slide deck

A 13-slide deck that explains ASD's *Essentials for OT* and *CI Fortify*, what each asks for, how best to meet it, and a reference IT and OT architecture. It is written in Markdown ([Marp](https://marp.app/)) so that:

- anyone can improve it with a normal pull request, and the diff is readable text;
- anyone can export it to PDF to share with executive management.

> **Status.** Unofficial summary, paraphrased from three ASD publications: *Essentials for OT* (2026), the *Essentials series reading guide* (2026) and *CI Fortify* (2025). Not endorsed by ASD. Not an assessment. The "How best" columns, the reference architecture and the tests are suggested good practice, not ASD requirements.

## Get the PDF

- **Without installing anything:** open the latest workflow run (Actions tab, "Build deck PDF") and download the `deck-pdf` artifact. Every pull request gets one, so reviewers can see the real slides.
- **Tagged releases:** pushing a tag such as `v1.0` attaches `deck.pdf` to a GitHub release.
- **Locally:** see below.

## Build locally

You need Node 20 or later and Chrome, Chromium or Edge.

```bash
npm ci
npm run preview   # live preview in a browser window while you edit
npm run build     # checks, then writes dist/deck.pdf
npm run check     # checks only
```

If Chrome is not found, set `CHROME_PATH` to its location. In VS Code, the Marp extension previews and exports the deck using the settings in `.vscode/settings.json`.

## What is in the repo

| Path | Purpose |
|---|---|
| `deck.md` | The slides. `---` separates slides. Edit this. |
| `theme.css` | Fonts and table layout. Deliberately plain. |
| `diagrams/architecture.svg` | The reference architecture. Plain SVG, edit as text or in Inkscape. |
| `scripts/check.mjs` | Content and layout checks, run locally and in CI. |
| `.github/workflows/build-pdf.yml` | Builds the PDF on every pull request and push. |
| `.marprc.yml` | Marp settings. |
| `CONTRIBUTING.md` | How to propose changes. |

## How the deck is organised

1. **Part 1, ASD Essentials for OT:** how it is organised, then five requirement tables: governance, visibility and response, identity and access (including MFA and SSO), connectivity, hardening.
2. **Part 2, CI Fortify:** the three asks, then isolation and rebuild.
3. **Part 3, reference architecture:** the diagram, a coverage check that maps every Essentials for OT action to a component, and a table showing how to prove each CI Fortify ask.

Each requirement row shows the ASD action ID (for example `PRO-13`), who acts (`OT` or `IT + OT`), what is asked, and a suggested way to do it.

## Limits

- Built only from the three ASD documents above. It does not cover the Essential Eight, the enterprise IT or cloud chapters, the assessment method, or ASD's separate *CI Fortify: Advice for isolating vital systems*.
- The IT side covers only what vital OT depends on: identity, the boundary and supporting systems.
- Which action applies to which technical domain is shown by tick marks in the OT matrix (OT pp.12-20) and is not reproduced here.
- Marp does not shrink content to fit a slide. `npm run check` fails if anything overflows.

## Sources

- ASD, *Essentials for OT*, 2026.
- ASD, *Essentials series: Reading guide*, 2026.
- ASD, *CI Fortify: Guidance for Australian critical infrastructure service continuity and resilience*, 2025. See also <https://www.cyber.gov.au/business-government/secure-design/operational-technology-environments/ci-fortify>.
- ASD contact: 1300 CYBER1 (1300 292 371).

ASD publications are © Commonwealth of Australia. This repository paraphrases them and does not replace the originals.

## Licence

No licence has been chosen yet. Add one before making the repository public.

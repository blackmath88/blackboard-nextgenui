# Desktop Design Studio 01 — concept prototype brief

Three static, self-contained HTML prototypes of the Blackboard desktop experience. They exist to compare
*structurally different* directions on the same scenario before the real Foldkit application is changed.

## Rules for every prototype

- One file: `docs/design/concepts/<letter>-<name>.html`. Inline CSS, inline SVG. No external assets, fonts,
  scripts or network requests. No JavaScript unless a state cannot be shown without it (it can).
- Designed for a 1440 × 900 viewport, no page scroll (regions scroll internally). Must also hold at
  1280 × 800 and 1920 × 1080 using fluid layout — at 1920 the extra room goes to the workspace, never to
  empty margins.
- Light theme as default tokens on `:root`, dark theme under `@media (prefers-color-scheme: dark)`.
  Both must be designed, not inverted. Neutral greys; no navy; exactly one accent hue.
- Font stack: `"SF Pro Text", -apple-system, BlinkMacSystemFont, "Inter", "Adwaita Sans", system-ui, sans-serif`;
  mono: `"SF Mono", ui-monospace, "JetBrains Mono", "JetBrainsMono Nerd Font", monospace`.
  Use `font-variant-numeric: tabular-nums` wherever numbers align.
- UI copy is German (Swiss spelling: "ss", no "ß"; thousands separator ’). Use the exact scenario content
  below — no lorem ipsum, no invented metrics.
- Do not run a browser, a dev server or any network command. Write the file and stop. Screenshots are
  taken later by the coordinator in an isolated sandbox.

## What to avoid (these are the reasons the current build reads as "generic AI dashboard")

Stacks of rounded cards · decorative gradients, glows, glass · badges/pills as decoration · big empty
margins · giant headings · every group enclosed in a box · labels that restate the obvious ("Workspace",
"AI Assistant") · icons that carry no function · more than one accent colour · emoji.

Prefer: hairlines over boxes, alignment over containers, type weight/size/colour for hierarchy, a 4 px
spacing grid, 6 px maximum radius on controls (0–4 px on structural surfaces), visible keyboard
affordances, states (hover/selected/focus) that are designed rather than default.

## The product (what must be visible)

Blackboard = a persistent conversation **and** an evolving, interactive workspace that is the visual
counterpart of the conversation — not an artifact viewer. The prototype must show:

1. Navigation between conversations and pinned workspaces.
2. The conversation: readable for hours; user turns, an assistant answer with **inline object references**
   (text that points at workspace objects), and the answer's link to the representations it produced.
3. The workspace with several representations ("Darstellungen") of the same conversation; one focused.
4. A **selected object** in the workspace and the **contextual actions** it offers, plus how that selection
   is visible on the conversation side (it becomes context for the next question).
5. Provenance/continuity cues: revision ("Fassung 2"), "enthält Ihre Änderungen", pinned state.
6. Honest system status: answers are synthetic fixtures ("Synthetisch · Fixtures, kein Modell").

## Scenario (identical in all three)

Conversation title: **Synchronisation Chat ↔ Arbeitsfläche**. Project: **Blackboard Labor**.

Other conversations in navigation: *Budget Produktteam 2027*, *Ablauf eines Turns*, *Remote-Onboarding:
Forschung*, *Lernplan Effect & Foldkit*. Pinned workspace: *Systemlandkarte*.

### Conversation

**User:** Wie sollten wir die Synchronisation zwischen Chat und Arbeitsfläche architektonisch aufbauen?

**Assistant:** Der Kern ist eine Frage der **Autorität**: Wer darf den gemeinsamen Zustand verändern, und
wie bleibt nachvollziehbar, was Mensch und Modell beigetragen haben?

Ich sehe drei tragfähige Wege. Auf der Arbeitsfläche liegen jetzt eine [Systemlandkarte] und die
Alternativen mit gewichteter Bewertung:

1. [Ereignisprotokoll] — jede Interaktion wird ein typisiertes Ereignis; Ansichten und Modellkontext
   werden daraus abgeleitet.
2. [CRDT-Dokument] — ein zusammenführbares Dokument, stark bei mehreren Personen.
3. [Direkte Aufrufe] — einfach, aber jeder Klick kostet einen Modellaufruf und überschreibt leicht
   menschliche Änderungen.

Meine Empfehlung ist das Ereignisprotokoll.

(produced: Systemlandkarte, Alternativen)

**User** (with context: Ereignisprotokoll, CRDT-Dokument): Vergleiche «Ereignisprotokoll» und «CRDT-Dokument».

**Assistant:** [Ereignisprotokoll] liegt mit 47 von 55 Punkten vor [CRDT-Dokument] (38). Den grössten
Unterschied machen:

- **Nachvollziehbarkeit** (Gewicht 3): +2 für Ereignisprotokoll
- **Mehrbenutzer** (Gewicht 1): +2 für CRDT-Dokument
- **Schutz menschlicher Änderungen** (Gewicht 3): +1 für Ereignisprotokoll

Wenn Mehrbenutzerfähigkeit später wichtiger wird, lohnt es sich, das Gewicht dieses Kriteriums zu erhöhen.

(produced: Gegenüberstellung)

Composer: currently holds the selection **CRDT-Dokument** as context, with the contextual action
**Warum?**; placeholder "Frage zur Auswahl …".

### Representations (workspace tabs, in order)

Überblick · Systemlandkarte (pinned) · **Alternativen** (focused, Fassung 2, enthält Ihre Änderungen) ·
Gegenüberstellung · Umsetzungsplan

**Alternativen** — "Drei Wege, Chat und Arbeitsfläche zu synchronisieren"

| | Option | Detail | Note |
|---|---|---|---|
| A | Ereignisprotokoll mit abgeleitetem Zustand | Jede Interaktion wird als typisiertes Ereignis angehängt; Ansichten und Modellkontext werden daraus abgeleitet. | Empfohlen |
| B | Gemeinsames Dokument (CRDT) — **selected** | Chat und Arbeitsfläche schreiben in ein gemeinsames, zusammenführbares Dokument. | Stark für Mehrbenutzer |
| C | Direkte Modellaufrufe pro Klick | Jede Interaktion ruft das Modell auf, das die Ansicht neu erzeugt. | Einfach, aber teuer |

Weighted matrix (score 0–5; weight in brackets):

| Kriterium | Ereignisprotokoll | CRDT-Dokument | Direkte Aufrufe |
|---|---|---|---|
| Nachvollziehbarkeit (×3) | 5 | 3 | 2 |
| Schutz menschlicher Änderungen (×3) | 5 | 4 | 1 |
| Modellkosten (×2) | 4 | 4 | 1 |
| Mehrbenutzer (×1) | 3 | 5 | 2 |
| Umsetzungsaufwand (×2) | 3 | 2 | 5 |
| **Gewichtet (max. 55)** | **47** (vorn) | **38** | **23** |

Weights are human-editable ("Gewichtung — verschieben Sie, was Ihnen wichtig ist"): five sliders 0–5 with
the values above. *Mehrbenutzer* was edited by the human (proposed 1 → shown as "Ihr Wert" if you depict an
edit; keep the totals above regardless).

**Systemlandkarte** — "Wie Chat, Arbeitsfläche und Modell über einen gemeinsamen Zustand verbunden sind".
Layered diagram, four layers:

- Oberfläche: Chat (Gespräch, Composer, Verweise) · Arbeitsfläche (Native Komponenten) · HTML-Artefakt
  (Isolierte Sandbox) [trust boundary]
- Protokoll: Interaktionen (Typisierte Ereignisse) · Artefakt-Brücke (Absender + Schema geprüft) [trust boundary]
- Zustand: Ereignisprotokoll (Unveränderlich, geordnet) [emphasised] · Sitzungszustand (Abgeleitet aus dem Protokoll)
- Intelligenz: Kontextaufbau (Begrenztes Paket je Turn) · Sprachmodell (Schlägt Darstellungen vor)

Edges: Chat→Interaktionen, Arbeitsfläche→Interaktionen, HTML-Artefakt→Artefakt-Brücke,
Artefakt-Brücke→Interaktionen, Interaktionen→Ereignisprotokoll, Ereignisprotokoll→Sitzungszustand,
Sitzungszustand→Kontextaufbau, Kontextaufbau→Sprachmodell, Sprachmodell⇢Sitzungszustand (dashed, "Vorschlag").

Metrics under the diagram: Schreibende Pfade **1** (nur über das Protokoll) · Vertrauensgrenzen **2**
(Modell, Artefakt) · Darstellungspfade **2** (nativ und HTML).

**Umsetzungsplan** — "Acht Wochen bis zum belastbaren Interaktionsprotokoll"

Board: Offen (3): Kontextpaket begrenzen · Mira; Artefakt-Brücke härten · Lea; Wiederherstellung testen ·
Jonas. In Arbeit (1): Protokoll persistieren · Jonas. Erledigt (1): Ereignisschema festlegen · Mira.

Timeline W1–W8: Grundlage — Ereignisschema W1 (erledigt), Protokoll W2–W3 (in Arbeit). Modell —
Kontextpaket W3–W4. Sicherheit — Artefakt-Brücke W4–W6 (Risiko). Qualität — Wiederherstellung W6–W7,
Review W8 (Meilenstein).

### Required visible state in the screenshot

*Alternativen* focused with option **B (CRDT)** selected and its contextual actions visible. Where the
concept's layout shows more than one representation at once, the second one is *Systemlandkarte*; if a third
fits, *Umsetzungsplan*. Every representation shown must be drawn completely and carefully (a real SVG
diagram with routed edges and arrowheads, a real matrix, a real timeline) — the quality of these generated
visuals is half of what is being judged.

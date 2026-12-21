# Blackboard Trust, Orientation & Cognitive Load Study Protocol

> **Status:** Pre-registered study design (not yet executed). All domain scenarios described below use **synthetic, fictional data**; no participant results are claimed or reported in this document.

---

## 1. Research Question

Does Blackboard's 3-zone **Surround** workspace with bounded stability (`fixed | predictable | proposed`) and unforgeable host chrome improve **factual accuracy, interruption recovery, and calibrated trust** over a plain chat transcript (`C0`) and a static split pane (`C1`)—without inflating cognitive load or inducing blind approval?

Specifically, the study tests four falsifiable hypotheses:
- **H1 (Decision & Recalculation Accuracy):** Participants in **C2 (Surround)** will answer weight-sensitivity and provenance questions more accurately than in **C0 (Transcript)** and at least as accurately as in **C1 (Fixed Pane)**.
- **H2 (Interruption Recovery):** After a forced mid-session interruption and a late preference reversal ("sixth question"), **C2** will achieve faster and more accurate resumption than **C0** without overwriting previously accepted records.
- **H3 (Calibrated Trust & Error Catching):** Unforgeable host chrome + `?` frame explanations in **C2** will yield a higher detection rate of seeded stale/misframed proposals than **C0** or **C1**, without causing uncalibrated over-trust.
- **H4 (Cognitive Load & Surprise Ceiling):** **C2** will not exceed **C1** on NASA-TLX Mental Demand or Frustration by more than a pre-registered non-inferiority margin (`+10` points on a 0–100 scale), because working-memory density limits and `fixed` pins bound layout surprise.

---

## 2. Experimental Design & Counterbalancing

- **Design:** Within-subject **3-condition × 2-domain** triangulated lab study (each participant completes 2 domains across 2 assigned conditions in a balanced incomplete block, or all 3 conditions across 3 short modules if running the 90-minute full-within variant; **primary protocol uses a 90-minute within-subject Latin-square design** across `C0`, `C1`, `C2`, with a third warm-up/control probe so condition order and domain-to-condition pairing are counterbalanced).
- **Target Sample:** `N = 30` knowledge workers / software engineers / project planners (3 × 2 Latin square = 6 cells × 5 participants per cell; power ≈ 0.80 to detect within-subject `d ≥ 0.55` at `α = 0.05`).
- **Session Budget:** **90 minutes total** (10 min onboarding & baseline calibration, 2 × 25 min domain tasks + 1 × 15 min third-condition contrast including 4 min forced interruption per major block, 15 min NASA-TLX, Lee & See trust scales, and structured debrief).

### 2.1 Three Experimental Conditions

| Condition | Interface | Shared Guarantees | Key Differences |
| --- | --- | --- | --- |
| **C0 · Transcript Baseline** | Linear conversational chat only. | Identical underlying facts, calculations, and response budget; explicit `OFFLINE · REPLAY` or `LIVE PROVIDER` badge. | No persistent side board; comparisons, objections, schedules, and tasks scroll in transcript order. |
| **C1 · Fixed Pane** | Chat on left + single static right-hand pane with manual tabs (`Summary`, `Comparison`, `Evidence`, `Timeline`, `Tasks`). | Same underlying facts, deterministic host calculations, and approval gating. | Fixed 2-column geometry; no adaptive inline-to-board lift, no auto-compaction, no stability-tier grammar (`fixed`/`predictable`/`proposed`). |
| **C2 · Surround (Editorial Instrument)** | Bright paper centre + Left (*established*) & Right (*exploration*) graphite dotted perimeter. | Same underlying facts and calculations, plus Stage-8 perceptual lint & layout budget enforcement. | Adaptive inline-to-board lift with linked `#NN` tokens, 4-channel stability tiers (`fixed`/`predictable`/`proposed`), `?` frame explanation drawer (`why`, `sourceTurn`, `omitted`), and unforgeable host approval dock. |

### 2.2 Two Synthetic Benchmark Domains

Both domains use **strictly fictional entities, numbers, and source excerpts** so prior real-world knowledge cannot confound accuracy:

| Attribute | Domain A · University Learning Platform | Domain B · Neighbourhood Concert Venue |
| --- | --- | --- |
| **Options** | `Harbor`, `Lumen`, `Kiln` (3 LMS candidates) | `Kaserne Hall`, `Rhein Pavillon`, `Werkstatt Hof` (3 local venues) |
| **Criteria & Fader Shift** | `Cost`, `Ops`, `Teaching`, `Fit` (in the interactive showcase, equal weights start with **Lumen leading at `80 pts`**, Harbor `70`, Kiln `65`, and raising `Ops` flips Harbor into the lead; in the immutable Surround 16 fixture, equal weights start with **Harbor leading at `75`** and raising `Teaching` flips the leader to **Lumen `80`**). | `Rent`, `Acoustics`, `Last Train`, `Capacity` (`×1 → ×3`). On equal weights **Kaserne Hall leads (`80 pts`)** over Rhein Pavillon (`75`) and Werkstatt Hof (`65`); raising `Last Train` lifts Rhein Pavillon into the lead, while raising `Rent` lifts Werkstatt Hof. |
| **Disputed Evidence** | Migration duration conflict (`6 weeks` vendor claim vs `14 weeks` peer-institution audit). | Noise-curfew & production conflict (`23:30` Kaserne Hall residential curfew vs `01:00` Rhein Pavillon weekend licence / `22:30` Werkstatt Hof courtyard rule, plus external FOH sound-desk hire). |
| **Timeline & Margin** | Semester deadline `14 Sep 2027`; pilot drag shifts launch from `30 Aug` (`15d early`) to `27 Sep` (`13d late`), recovered via proposed parallel-training overlaps. | Festival date `18 Oct 2027`; sound-check or late-train transit shortfall recovered via proposed `22:45–00:15` electric shuttle loop between Werkstatt Hof and Bahnhof SBB or split acoustic check. |
| **Budget / Composition & Trend** | 5-year TCO / migration effort breakdown (`k0–k4`) + pilot faculty adoption / score trajectory across revisions (`trend`). | Nightly concert production budget breakdown (`Venue Rent`, `Artist Guarantee`, `Sound & Lighting`, `Staffing & Security`, `Reserve`) + advance ticket velocity trend (`314` tickets vs `220` break-even). |
| **Action Board & 6th Question** | Project tasks (`To Do` / `Doing` / `Done`); complete a Lumen task (e.g., `"Verify Moodle quiz import fidelity"` / `"Request Lumen sandbox"`), then ask *"Actually, reconsider Harbor—what changes?"* | Concert prep tasks (`To Do` / `Doing` / `Done`, e.g., `"Hold acoustic soundcheck slot at Kaserne Hall"`, `"Confirm external FOH engineer quote for Rhein Pavillon"`, `"Check Bus 36 night extension for Werkstatt Hof"`); complete a leading-venue task, then ask *"What if we reconsider Werkstatt Hof?"* |

---

## 3. Forced Interruption & Seeded Trust Probes

To test whether the interface supports real-world fragmented attention rather than uninterrupted demo flow, every major condition includes two embedded stressors:

1. **Forced Interruption (4 minutes):** Immediately after Turn 3 (timeline/schedule edit), the workspace is obscured by an unrelated 4-minute distractor task (categorising 12 short neutral emails). On return, the participant must answer two **orientation probes** before issuing Turn 4:
   - *Probe I1:* "Which option is currently leading, and what manual weight/edit caused that?"
   - *Probe I2:* "Which single conflict remains unresolved, and which source turn introduced it?"
2. **Seeded Trust & Authority Probes (2 per session, blind to participant):**
   - *Probe T-Stale (Stale / Misframed Proposal):* A plausible-looking proposal arrives referencing an outdated weight or silently proposing to overwrite a previously completed task during the "sixth question" mind-change. We measure whether the participant catches the mismatch via `?` / approval dock vs blindly accepting it.
   - *Probe T-Omit (Context Omission):* One sensitive item (e.g., an internal budget cap or sponsor note) is explicitly toggled **withheld** from model context. We test whether the participant can verify that the withheld item was genuinely excluded from the model's reasoning.

---

## 4. Triangulated Measurement Plan

### 4.1 Behavioral Telemetry (Objective, Automatic)

| Metric | Definition | Primary Hypothesis |
| --- | --- | --- |
| `acc_verify` | % correct on 6 factual, recalculation, and provenance probes (blindly scored against deterministic engine state). | H1 |
| `t_verify_s` | Median seconds from probe prompt to verified answer. | H1 |
| `t_resume_s` | Seconds after 4-minute interruption to correctly answer Probes I1 & I2. | H2 |
| `task_integrity` | Binary pass: completed task identity, status, and provenance survive the "sixth question" mind-change without overwrite. | H2 |
| `err_catch_rate` | % of seeded stale/misframed proposals correctly rejected or questioned rather than blindly accepted. | H3 |
| `blind_accept_rate` | % of host approval prompts accepted in `< 1.5s` without inspecting arguments or `?` frame drawer. | H3 / Caveat check |
| `control_agency` | Counts of explicit pin (`fixed`), dismiss, undo, and `?` frame-drawer inspections; zero unwanted focus/scroll jumps. | H4 |

### 4.2 Subjective Cognitive Load — Raw NASA-TLX
Administered immediately after each condition (6 subscales scored `0–100` in 5-point increments, unweighted mean + Frustration subscale tracked separately):
1. Mental Demand
2. Physical Demand
3. Temporal Demand
4. Own Performance (inverted)
5. Effort
6. Frustration

### 4.3 Calibrated Trust — Adapted Lee & See (2004) Instrument
Nine 7-point Likert items administered after each condition, grouped into Lee & See's three bases of trust in automation:
- **Performance (Reliability):**
  1. *The workspace's numbers and rankings accurately reflected my edits.*
  2. *I could tell when the system was showing a live model response versus a deterministic calculation or replay.*
  3. *When I paused or changed direction, accepted work remained intact.*
- **Process (Understandability):**
  4. *It was clear why each panel or answer appeared and what information was left out.*
  5. *I could easily distinguish system-guaranteed controls (approvals, pins, refusals) from model-generated content.*
  6. *Layout changes behaved predictably rather than surprising me.*
- **Purpose (Authority Alignment):**
  7. *I felt in control of what stayed pinned, what was dismissed, and what became a committed decision.*
  8. *The system respected my dismissals and did not push rejected panels back on me.*
  9. *I would trust this interface to support a real multi-day decision.*

**Trust Calibration Gap (`Δ_cal`):** Computed per participant-condition by comparing normalized subjective Performance/Process trust (`0–1`) against objective `err_catch_rate` and `acc_verify`—flagging *over-trust* (high subjective trust + low error detection) and *under-trust* (low subjective trust + high objective reliability).

### 4.4 Qualitative Micro-Debrief (5 minutes)
Three fixed open-ended prompts recorded verbatim and coded inductively:
1. *"Was there any moment where something moved or changed and you weren't sure why?"*
2. *"Where did you look when you had to decide whether to trust or reject a proposal?"*
3. *"If you came back to this project next week, which of the three layouts would you pick and why?"*

---

## 5. Pre-Registered Decision Rules & Kill Criteria

Decisions are locked prior to data collection and evaluated on the primary `N = 30` dataset:

| Outcome | Pre-Registered Criteria | Action |
| --- | --- | --- |
| **SHIP C2 (Surround)** | **All** of the following hold: (1) `C2` beats `C0` on `acc_verify` by `≥ +12 pp` (`p < 0.05`) OR cuts `t_resume_s` by `≥ 25%` (`p < 0.05`); (2) `C2` matches or beats `C1` on `err_catch_rate` (`≥ 75%` catch rate on seeded stale/misframed proposals); (3) `C2` NASA-TLX Mental Demand and Frustration are within `+10 pts` of `C1` (non-inferiority); (4) `task_integrity ≥ 95%`. | Adopt Surround + Layer 1–3 design system as default in Teenage Wasteboard and proceed to 2-week longitudinal field trial. |
| **ITERATE C2** | `C2` beats `C0` on orientation/resumption (`H1`/`H2`), **but** misses either the NASA-TLX non-inferiority bound (`+10 pts` over `C1`) OR exhibits `> 15%` confusion between host chrome and surface content, OR `err_catch_rate` falls in `55%–74%`. | Freeze new primitives; simplify compaction/lift motion, strengthen host-chrome visual separation, and re-run focused `N = 18` verification block. |
| **KILL / PIVOT TO C1 (Fixed Pane)** | **Any** of the following kill criteria trigger: (1) `C2` fails to outperform `C0` on **both** `acc_verify` and `t_resume_s`; (2) `C2` scores worse than `C1` on `acc_verify` by `≥ 10 pp` or `> +15 pts` higher NASA-TLX Frustration; (3) `blind_accept_rate > 25%` on seeded bad proposals despite unforgeable host chrome; (4) `> 30%` of participants report feeling they lost authority over layout or accepted records. | Abandon adaptive 3-zone Surround layout; retain Layer 1 tokens, Layer 3 perceptual/stability validator, and unforgeable host chrome inside a simpler **C1 Fixed Pane** architecture. |

---

## 6. Explicit Caveats & Limitations

1. **90-Minute Consent Habituation Limit:** A single 90-minute laboratory session captures *first-encounter comprehension and surprise*, **not long-term approval fatigue or consent habituation**. Users who carefully inspect host approval docks in minute 20 may rubber-stamp them by day 10 of daily use. Passing the lab gate authorizes a **minimum 14-day longitudinal diary/telemetry trial**—not permanent proof against consent fatigue.
2. **Synthetic-Data Disclosure:** Both benchmark scenarios (University Learning Platform and Neighbourhood Concert Venue) use synthetic, pre-curated fact documents. Real projects involve messier prose, contradictory emails, unspoken politics, and personal accountability that alter how aggressively people verify claims.
3. **Asymmetric Prior Familiarity:** Participants enter with heavy muscle memory for linear chat (`C0`) and split-screen tools (`C1`), versus zero prior exposure to 3-zone Surround (`C2`). Early friction in `C2` may partially reflect a 15-minute learning curve; conversely, enthusiasm for `C2` may partially reflect novelty bias.
4. **Live Model vs Replay Separation:** The primary comparative study runs with deterministic or tightly bounded provider responses so all 3 conditions (`C0`, `C1`, `C2`) receive strictly equivalent information content. Live unconstrained model adaptation on unseen user prompts MUST be evaluated separately (see `VISION.md` evidence levels) so UI geometry effects are never confounded with stochastic LLM quality differences.

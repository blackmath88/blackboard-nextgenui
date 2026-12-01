# Recommendations for the parallel Desktop Design Studio

These come from building 17 compositions inside one surface frame. They are offered, not requested; the studio branch is untouched.

1. **Design primitives, not views.** The studio's design effort went into whole views: matrix, plan board, timeline. A composition catalogue needs design at a smaller grain:
   - type scale for `heading`, `prose(lead)` and `metric(large)`;
   - rules for `region` and `callout`;
   - the meter, dot and bar marks;
   - the `gap` steps.

   If these are right, every composition inherits them. Concretely, a "primitive sheet" page in the design studio, showing every primitive in every tone and density, would do more for generative quality than another view.

2. **Gap and rhythm are the layout language.** The lab exposes only `none | tight | normal | loose` (0 / 4 / 12 / 24 px) and split ratios. The design studio's 4 px grid (4·8·12·16·24·32) maps onto this. Please decide which four steps a *model* gets: fewer choices give more consistent results.

3. **Host chrome must be visually unforgeable.** Approvals, provenance ("Fassung n · facts digest"), refusals and the "fragt im Gespräch" / "mit Bestätigung" control kinds are host-only. The design language should give host chrome one treatment that **no primitive can produce**. In the lab that is a left rule in `--fg` plus a raised surface outside the pane. Avoid "precision canvas" styles that a composition can imitate with a `callout`.

4. **Inline and pane are one object.** The repo decision stands. For compositions, the inline presentation should be a *summary rendering* of the same surface (lead + first metric row), not a second layout to design per view.

5. **The streaming state needs design.** An inert preview with placeholders appears node by node. Please design:
   - the placeholder;
   - the transition when the draft is accepted (or refused, when it disappears and the old revision stays);
   - how "entsteht …" reads.

   The studio backlog item B1 ("objects fade in as one composition") becomes relevant once a real stream exists.

6. **Same facts, several architectures.** Consider a pane-level affordance to switch between alternative compositions of one object (the lab's "Dieselben Fakten, andere Form"). It makes the generative nature visible and is cheap when the host keeps alternatives as revisions.

7. **Data marks.** The lab's marks are deliberately plain: 10 px bars, 7 px dots, a 4 px meter, 2 px rules, the field as small squares. They follow the studio rule "tones only as dot, rule or text colour". The tipping field needs four categorical colours (`--k0..k3`), which goes beyond that rule. Please decide whether categorical encodings are allowed, and with which palette; the dataviz validator in the design tooling could set it.

8. **Density.** ChatGPT's documented guidance pushes towards few font sizes and body / body-small (Appendix A). The lab uses 12.5 / 13.5 / 14 / 17 / 20 / 30. The two largest sizes (lead 17, metric 30) carry most of the hierarchy. Please test whether a 30 px figure belongs in a side pane at 1024 px width.

9. **Unanswered layout question.** How does a composition designed for the right pane behave at the companion width (420–500 px)? `split` and `grid` collapse below 1100 px in the lab; the design studio should own those breakpoints, not the model.

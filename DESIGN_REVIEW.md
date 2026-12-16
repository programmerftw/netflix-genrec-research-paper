# Design review — third iteration

The previous version had useful, working experiments. I liked the direct relationship between a changed input and a visible result in the MRR and context labs. I did not think the overall experience was polished enough: the opening had too many competing actions, its animation ran independently from its results, and several diagrams relied on tiny labels.

This review used the actual markup, styles, interaction code, source paper, and deterministic DOM/animation checks. A browser cannot start inside this managed sandbox, so these findings distinguish verified behavior from inferred layout risks. No rendered screenshot assessment is claimed.

| Finding | Change made |
| --- | --- |
| The primary action skipped the opening experiment. | “Try a comfort watcher” now changes the visible example. Playback controls appear above the diagram. |
| Moving particles and score updates told different stories. | New inputs keep the previous ranking visible until the scoring stage. The prompt, representation, and scores update at their respective stages. |
| The glowing model hid the defining architecture. | The LLM backbone and catalog-aware scoring head are now distinct, named nodes. |
| A reader could see a change without understanding it. | Stage inspection exposes the selected events, exact toy prompt, and numerical representation. Ranking arrows and a plain-language outcome compare against the previous completed request. |
| The scoring bench used a separate example. | “Inspect these scores” transfers the same completed representation into the bench. Its raw scores reproduce the hero’s normalized ordering. |
| Math arrived before readers understood the idea. | Scoring vectors/products and reward equations/gradients are behind optional inspection panels. The technical-notes preference still opens them. |
| “Run a forward pass” replayed bars after calculation. | “Trace the selected score” now adds the three actual dot-product contributions in sequence. Input changes cancel an obsolete trace. |
| Prefill-only inference was mostly prose. | A comparison now shows shared prefill, subsequent text decoding, and all catalog scores becoming available together. It makes no latency claims. |
| Small type and fixed coordinates created fragile diagrams. | Key controls, labels, and values are larger; more explanatory text respects reading size. Connectors follow measured card positions. The phone output block is anchored above the scene’s bottom edge. |

The dusk palette, local-only operation, paper citations, keyboard controls, and reduced-motion support remain. The synthetic examples remain clearly distinguished from Netflix’s measured findings.

My judgment after the changes: the interactions now form a coherent explanation rather than requiring readers to infer how separate demonstrations connect. Final judgment of spacing, clipping, and visual finish still needs a rendered desktop and phone review; successful interaction checks cannot establish those qualities.

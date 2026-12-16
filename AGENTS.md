# Home Twin — canonical data and geometry rules

## Source of truth
- One canonical apartment database. Plans, elevations, 3D and schedules are derived views, never independently edited sources.
- `apartment-db.json` in this repository is the ONLY editable apartment database and live geometric source, as explicitly requested by the owner. Never restore or edit `apartment-db-v1.enc.json` or a private-repository snapshot as a second live database. Photographs and original mesh assets retain their existing protection; never publish credentials.
- Changes must retain history and backups. Never silently replace an owner measurement with an estimate.
- Every physical element must have a stable ID, name, purpose, room associations, dimensions and coordinate reference, material/layers, source references (survey/photo/SKP/derived), and explicit verification status. Unknown values are null, not invented. Geometry estimates are separately marked.
- Each physical plan outline and 3D surface must resolve to its canonical element. Dimensions and annotation lines are separate nonphysical records.
- Before accepting changes compare canonical records, plan, elevations, 3D and all available source photographs. Document discrepancies by element ID and source. If photographs or measurement records are unavailable, mark the corresponding verification incomplete rather than claiming success.
- Check coordinate orientation and dimension endpoints explicitly. Verify dimensions against owner observations, ensure no unintended intersections/duplicate walls, check closure at actual junctions, and verify openings are clear in every view.
- Do not use a generated wall, lining, filler or material solely to conceal a geometric gap without evidence that it is physically present.
- Test geometry changes on synthetic fixtures and the actual unlocked database; test published views before declaring completion. Synthetic tests alone do not certify actual apartment geometry.
- Runtime derivations must be deterministic and idempotent. Persist accepted changes to `apartment-db.json`, not to an alternate model, HTML template, or encrypted legacy snapshot. If plan or 3D editing is added, it must update the same records rather than an independent geometry store. Private recovery copies and Git history are archives only.

## Missing-data and completion protocol
- Never stop after reporting that a room is not fully accurate. Continue implementing and validating all changes supported by the current evidence in the same work session.
- When a measurement, image, model feature or source is missing, first check the canonical apartment database, owner-provided surveys, all available original photographs, archived SketchUp geometry and cross-room dimension chains. Calculate only values mathematically constrained by those sources, validate independent geometric constraints and mark photo-based visual estimates separately.
- If a specific missing fact still cannot be determined, ask the owner for that exact dimension or view while continuing independent fixes. Never use an invented size, fake wall, unrelated product model or fabricated photo match to claim completeness.
- **Mandatory owner-facing question:** once a necessary unknown is established after source review, ask the owner directly in the same response, not merely in a plan or blocker report. Identify the object, two physical endpoints A/B, measurement direction and units, and show an annotated crop of the actual photo/current model or a clearly labelled schematic. For several necessary facts within the active zone, use a compact interactive questionnaire when available, with blank mm fields, partial submission and unable-to-measure/unclear-endpoints alternatives; for one fact, a direct question with a visual is sufficient. Never prefill estimates as measurements. Track a stable request ID and awaiting_owner status in the relevant plan, and update the canonical source only from the actual answer. If all zones are blocked, surface the first actionable owner question from the queue before ending the response. No repeated analysis or generic reports instead of a question. Continue only independent supported work.
- Completion claims require dimensional, topological, photographic and live-browser checks. Distinguish proven structural correctness from unverified appearance. Do not equate passing CI with a physically identical room.
- The apartment always has one canonical database, one shared interactive drawing and one shared 3D view. No independent room-specific drawing buttons, duplicate data stores or new working models.

## Apartment-wide consistency gate
- Owner measurements override archives and estimates. The canonical database is the only source of truth; never change measured values merely to make tests pass.
- Run `node tests/database-consistency.mjs` for every change. It is STRICT BY DEFAULT and checks every room, floor, canonical measured dimension and the measured entrance width against the actual polygon, not copied audit metadata. Any contradiction fails the canonical CI check, including previously known contradictions. `--allow-known-conflicts` is only for local diagnostics and is forbidden as a release or CI acceptance criterion. Known conflicts must retain a stable ID and explicit numerical baseline; do not add exceptions just to pass tests.
- A successful regression check is not release acceptance. Resolved exceptions must be removed, not silently retained. Unknown measurements are not proof of consistency. Never claim that a revision is fully reconciled or release-ready unless strict CI passes on that exact commit. Do not rely on GitHub Pages publishing alone as evidence of consistency.
- Check the current main SHA before every write; commit database and dependent code/tests together, use compare-and-swap updates and reconcile concurrent changes instead of overwriting them.

- Entrance plan segment lengths and wall elevations must be derived from canonical world-coordinate architectural faces, not the archived SketchUp outline. The threshold is calculated from the owner-observed corner distance and clear span by `entryConstraints`; its measured target and actual wall intersections must remain distinguishable until placement is resolved.

- For the entrance zone, edit the owner survey measurements and tile module only. `syncEntryMeasurements` regenerates the room metadata, finish geometry, threshold and baseboards on every load. Never edit derived copies to make a test pass. The mutation test must prove that revised measurements change the actual rendered geometry while keeping unresolved structural placement visible.

## Continuous publication (owner instruction, 2026-12-15)
- Publish every usable working revision independently of inspection outcomes; never hold GitHub Pages deployment until geometry, photo matching or visual quality is approved. Diagnostic failures remain visible and actionable and must be fixed in subsequent revisions; do not mark a failing revision verified.
- A deliberately requested design variation (including a different tile color) is not a reconstruction discrepancy. Compare the active design to its requested specifications; distinguish it from the photographed existing condition. Do not equate exact RGB with material identity under different lighting.
- Inspect actual WebGL output and object shapes, not just database dimensions or bounding boxes. Continue object-by-object bathroom reconstruction using the existing archived photo references; preserve confirmed owner measurements.

## Owner-directed office removals (2026-12-15)
- Do not restore the office (room 4) wooden wall panels (1013), entrance audio speakers/subwoofer (1011), or floor plant beside the audio equipment (survey 1022 / canonical 14022). They are intentionally absent, even if visible in archived photographs or SketchUp assets. Preserve the electronic piano/synthesizer (1010), its stand, radiators, and unrelated items. No substitute objects or archival reactivation without a new explicit owner instruction.

- Permanently remove all five office windowsill topiary balls and pots (office survey 1021 / canonical 14021). Do not reconstruct from archived photographs, cached objects, or substitute decorations without explicit owner instruction. Preserve unrelated white spherical light fixtures. PVC sill visible boundary must exclude coincident wall/reveal caps by actual polygon subtraction; never use depth bias to hide duplicate surfaces or alter owner dimensions.

## Owner-directed living room sofa visibility (2026-12-15)
- Always display the ordered Casa Divana Bali sofa (room 5, canonical ID 15006) in the shared drawing and both 3D views, even while its physical status is `planned_not_delivered`. Retain the delivery status, canonical dimensions, placement and material. Do not restore other living room furniture or hide this sofa merely because delivery is pending. The user's ordinary furniture visibility control remains available.

## Owner-directed large corridor cupboard louvers (2026-12-15)
- The six white louvered doors of the large built-in corridor cupboard (canonical facade 13101) must slope down towards the corridor: lower edge outward, upper edge inward. The cupboard interior is +Y, so the existing louver renderer requires a negative angle. Preserve all frames, slat spacing, dimensions and the estimated angle magnitude until measured. Do not reverse this orientation on reload or change unrelated cabinets.

## Owner-directed bathroom sill continuity (2026-12-15)
- Bathroom wooden windowsill (room 2, object 1022) must be a single uninterrupted wooden surface from frame to front edge, with the same material across the full stepped footprint. Derive the whole shape from the shared window geometry and existing provisional projection; do not generate a second architectural sill or internal contact faces. Actual sill dimensions remain unmeasured.

- Owner correction 2026-12-16: preserve desk-side open wooden shelf (1014), measured width 720, depth 293, height 1730 mm, with original survey parts and placement. Do not remove any existing furniture without explicit object-specific owner approval. Do not reactivate unrelated legacy archive groups to restore a canonical object.

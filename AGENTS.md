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

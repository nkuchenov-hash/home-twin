# Home Twin — canonical data and geometry rules

## Source of truth
- One canonical apartment database. Plans, elevations, 3D and schedules are derived views, never independently edited sources.
- The editable database must be private and accessible to authorized editors as ordinary JSON or SQLite. Do not publish unencrypted apartment data, coordinates, photographs, or access credentials in this public repository.
- Changes must retain history and backups. Never silently replace an owner measurement with an estimate.
- Every physical element must have a stable ID, name, purpose, room associations, dimensions and coordinate reference, material/layers, source references (survey/photo/SKP/derived), and explicit verification status. Unknown values are null, not invented. Geometry estimates are separately marked.
- Each physical plan outline and 3D surface must resolve to its canonical element. Dimensions and annotation lines are separate nonphysical records.
- Before accepting changes compare canonical records, plan, elevations, 3D and all available source photographs. Document discrepancies by element ID and source. If photographs or measurement records are unavailable, mark the corresponding verification incomplete rather than claiming success.
- Check coordinate orientation and dimension endpoints explicitly. Verify dimensions against owner observations, ensure no unintended intersections/duplicate walls, check closure at actual junctions, and verify openings are clear in every view.
- Do not use a generated wall, lining, filler or material solely to conceal a geometric gap without evidence that it is physically present.
- Test geometry changes on synthetic fixtures and the actual unlocked database; test published views before declaring completion. Synthetic tests alone do not certify actual apartment geometry.
- Runtime migrations are temporary compatibility measures; the canonical data and source provenance must ultimately be persisted in the private editable database.

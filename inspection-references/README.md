# Home Twin inspection references

The release job opens the actual encrypted production UI from the checked-out commit. It never substitutes the canonical diagnostic canvas. Set repository secret HOME_TWIN_PASSWORD to the existing site password. For a manually invoked local run set HOME_TWIN_INSPECTION_URL to the deployed URL to test that deployment (same revision required).

The reference directory is intentionally empty of photographs: no synthetic image or unverified render is accepted as an original. Register approved, calibrated PNGs and a manifest.json only when the room, source, pose, crop, and tolerances are established. Each room must have a passing photo comparison and passing prior-approved-render baseline. Example manifest shape (illustrative only, NOT an approved reference):

    {"views":[{"id":"bath-wall-photo","kind":"photo","roomId":2,"approved":true,"source":"original photograph ID + calibration record","file":"bath-wall-rectified.png","pose":{"pos":[0,0,0],"yaw":0,"pitch":0,"fov":57,"orthoHeight":1500},"roi":[0,0,100,100],"maxRgbMAE":0.1,"maxEdgeMAE":0.1}]}

PNG dimensions must match the captured viewport. Photographs need registration to the same camera/crop; RGB and edge MAE are numerical comparisons, not proof of semantic/physical identity. Calibrate tolerances from accepted pairs, never raise them to hide discrepancies. No original photo or credential should be published without permission; this repository is public.

The report records actual mesh bounds/vertex colors from the GPU. The walk shader is vertex-colored, not textured; texture fidelity in the overview renderer requires separate tests and cannot be inferred from its output.

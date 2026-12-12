"""Headless Cycles preview of the canonical Home Twin living room.
Run: blender -b -t 4 --python-exit-code 1 --python scripts/render_living_cycles.py -- --db apartment-db.json --out renders
Photometry is explicitly provisional; output is not a calibrated lux simulation.
"""
import argparse
import json
import math
import sys
from pathlib import Path
import bpy
from mathutils import Vector

def args():
    p = argparse.ArgumentParser()
    p.add_argument("--db", default="apartment-db.json")
    p.add_argument("--out", default="renders")
    p.add_argument("--scheme", default=None)
    p.add_argument("--samples", type=int, default=32)
    p.add_argument("--width", type=int, default=960)
    return p.parse_args(sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else [])

def linear(x):
    return x/12.92 if x <= .04045 else ((x+.055)/1.055)**2.4

def rgb(c):
    if isinstance(c, str):
        c = [int(c[i:i+2],16) for i in (1,3,5)]
    return tuple(linear(float(v)/255) for v in c[:3])

MATS = {}
def mat(color, kind="matte"):
    c = rgb(color)
    key = (c,kind)
    if key in MATS:
        return MATS[key]
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    b = m.node_tree.nodes.get("Principled BSDF")
    b.inputs["Base Color"].default_value = (*c,1)
    b.inputs["Roughness"].default_value = .85 if kind=="fabric" else .62
    if kind=="fabric":
        if "Sheen Weight" in b.inputs:
            b.inputs["Sheen Weight"].default_value=.22
    if kind=="glass":
        b.inputs["Transmission Weight"].default_value=.95
        b.inputs["Roughness"].default_value=.025
        b.inputs["IOR"].default_value=1.45
    if kind=="emitter":
        b.inputs["Emission Color"].default_value=(1,.72,.44,1)
        b.inputs["Emission Strength"].default_value=0
    MATS[key]=m
    return m

def main():
    a=args()
    data=json.loads(Path(a.db).read_text(encoding="utf-8"))
    rec=data["records"]
    room=next(r for r in rec["rooms"] if r["id"]==5)
    geo=room["geometry"]
    lighting=rec["lighting"]
    assert lighting["room_id"]==5
    a.scheme=a.scheme or lighting["photometry"]["recommended_scheme"]
    design=lighting["designs"][a.scheme]
    region=lighting["region"]
    xmin=min(p[0] for p in region); xmax=max(p[0] for p in region)
    ymin=min(p[1] for p in region); ymax=max(p[1] for p in region)
    assert xmin>=geo["bounds"][0]-.1 and xmax<=geo["bounds"][2]+.1
    assert ymin>=geo["bounds"][1]-.1 and ymax<=geo["bounds"][3]+.1
    floor_z=geo["ceiling_plane_z_mm"]-geo["archive_ceiling_height_mm"]
    origin=Vector((xmin,ymin,floor_z))
    def pos(p):
        return (Vector(p)-origin)/1000
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    def mesh(name, polygons, material):
        verts=[]; faces=[]; seen={}
        for poly in polygons:
            inds=[]
            for pt in poly:
                v=tuple(round(x,7) for x in pos(pt))
                if v not in seen:
                    seen[v]=len(verts); verts.append(v)
                inds.append(seen[v])
            if len(set(inds))>=3:
                faces.append(inds)
        if not faces:
            return
        me=bpy.data.meshes.new(name)
        me.from_pydata(verts,[],faces); me.update()
        ob=bpy.data.objects.new(name,me)
        bpy.context.collection.objects.link(ob)
        ob.data.materials.append(material)
        return ob
    # Read the canonical mesh, including window and entrance openings.
    # Do not reconstruct a rectangular substitute for the actual room.
    for obj in rec["architecture"]:
        tris=obj.get("triangles",[])
        if not tris: continue
        if not any(xmin-1400<=p[0]<=xmax+1400 and geo["bounds"][1]-1400<=p[1]<=ymax+1400 for t in tris for p in t):
            continue
        mesh(obj["id"],tris,mat(obj.get("color",[210,210,210]),"glass" if obj.get("kind")=="glass" else "matte"))
    for s in lighting["ceiling"]:
        # Existing architectural ceiling supplies white plane; add only decorative border.
        if max(s["color"][:3])<100:
            mesh("ceiling border",[s["pts"]],mat(s["color"]))
    def box(name,part,kind,role):
        x,y,z,dx,dy,dz,color=part[:7]
        if min(dx,dy,dz)<=0: return
        bpy.ops.mesh.primitive_cube_add(size=1,location=pos((x+dx/2,y+dy/2,z+dz/2)))
        ob=bpy.context.object; ob.name=name
        ob.dimensions=(dx/1000,dy/1000,dz/1000)
        bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
        ob.data.materials.append(mat(color,kind))
        if kind=="fabric" and role not in ("center_seat_seam","back_cushion_seam","front_seam","left_side_seam","right_side_seam"):
            bevel=ob.modifiers.new("Rounded upholstery preview","BEVEL")
            bevel.width=min(.055,min(dx,dy,dz)/1000*.26)
            bevel.segments=4
            ob.modifiers.new("Weighted normals","WEIGHTED_NORMAL")
    for obj in rec["photo_objects"]:
        if obj.get("room")!=5 or obj.get("id") not in (15001,15005,15006): continue
        roles=obj.get("part_roles",[])
        for i,part in enumerate(obj.get("parts",[])):
            role=roles[i] if i<len(roles) else ""
            box(obj["name"]+" "+str(i),part,"fabric" if obj["id"] in (15001,15006) and "foot" not in role else "matte",role)
    for s in design["surfaces"]+lighting.get("supplementary_surfaces",[]):
        mesh("luminaire surface",[s["pts"]],mat(s["color"]))
    def temperature(k):
        # Approximate visible chromaticity; not a measured spectral distribution.
        t=k/100
        r=255 if t<=66 else 329.698727446*(t-60)**(-.1332047592)
        g=99.4708025861*math.log(t)-161.1195681661 if t<=66 else 288.1221695283*(t-60)**(-.0755148492)
        b=255 if t>=66 else 0 if t<=19 else 138.5177312231*math.log(t-10)-305.0447927307
        return tuple(linear(max(0,min(255,c))/255) for c in (r,g,b))
    lights=[]
    fixtures=design["fixtures"]+lighting.get("supplementary_fixtures",[])
    assert len(fixtures)>0
    for f in fixtures:
        p=(f["x"],f["y"],f["z"])
        beam=f["beam_angle_deg"]
        # A soft spot approximates the published comparison beam; IES is not available.
        l=bpy.data.lights.new(f["id"],"SPOT")
        l.color=temperature(f["cct_k"])
        l.spot_size=math.radians(min(170,beam*1.35))
        l.spot_blend=.52
        l.shadow_soft_size=.055 if f["type"]=="diffuse" else .025
        ob=bpy.data.objects.new(f["id"],l); bpy.context.collection.objects.link(ob)
        # Shift below fixture housing to prevent self-blocking by the modeled diffuser.
        ob.location=pos((p[0],p[1],p[2]-12))
        ob.rotation_euler=(pos(f["target_mm"])-ob.location).to_track_quat("-Z","Y").to_euler()
        lights.append((l,f))
    scene=bpy.context.scene
    scene.render.engine="CYCLES"
    scene.cycles.device="CPU"
    scene.cycles.samples=a.samples
    scene.cycles.use_denoising=True
    scene.cycles.max_bounces=8
    scene.cycles.diffuse_bounces=6
    scene.cycles.transmission_bounces=8
    scene.world=bpy.data.worlds.new("Night")
    scene.world.use_nodes=True
    bg=scene.world.node_tree.nodes.get("Background")
    bg.inputs["Strength"].default_value=0
    scene.view_settings.view_transform="AgX"
    scene.view_settings.exposure=0
    scene.render.resolution_x=a.width
    scene.render.resolution_y=round(a.width*9/16)
    scene.render.resolution_percentage=100
    scene.render.image_settings.file_format="PNG"
    cam=bpy.data.cameras.new("Living interior")
    ob=bpy.data.objects.new("Living interior",cam)
    bpy.context.collection.objects.link(ob); scene.camera=ob
    cam.lens=21; cam.clip_start=.03
    out=Path(a.out).resolve(); out.mkdir(parents=True,exist_ok=True)
    w=xmax-xmin; h=ymax-ymin
    views={
      "entry":((xmin+.20*w,ymin+.08*h,floor_z+1550),(xmin+.60*w,ymin+.75*h,floor_z+1300)),
      "window":((xmin+.19*w,ymax-.16*h,floor_z+1550),(xmin+.78*w,ymin+.35*h,floor_z+1280))
    }
    scenes={
      "full":{"general":1,"accent":1,"entry":1},
      "daily":{"general":.70,"accent":.50,"entry":.70},
      "evening":{"general":.12,"accent":.55,"entry":.15},
    }
    for name,levels in scenes.items():
        for l,f in lights:
            # Approximate luminous efficacy of radiation, not electrical wattage.
            l.energy=f["flux_lm"]/300*levels.get(f["group"],0)
        for view,(eye,target) in views.items():
            ob.location=pos(eye)
            ob.rotation_euler=(pos(target)-ob.location).to_track_quat("-Z","Y").to_euler()
            scene.render.filepath=str(out/(a.scheme+"-"+name+"-"+view+".png"))
            try:
                bpy.ops.render.render(write_still=True)
            except RuntimeError as err:
                if 'OpenImageDenoiser' not in str(err):
                    raise
                scene.cycles.use_denoising=False
                bpy.ops.render.render(write_still=True)
    (out/"manifest.json").write_text(json.dumps({
        "database_revision":data["revision"],"scheme":a.scheme,"fixture_count":len(fixtures),
        "nominal_flux_lm":sum(f["flux_lm"] for f in fixtures),
        "scenes":scenes,"views":views,"renderer":"Blender Cycles",
        "status":"comparison_only_not_calibrated","limitations":[
          "No manufacturer IES/LDT or measured material reflectances",
          "Approximate spot distributions and lumens-to-radiant-watts conversion",
          "Canonical room and sofa geometry remain provisional",
          "Night scenes only; fixed exposure; not a substitute for certified lux calculations"]
    },ensure_ascii=False,indent=2),encoding="utf-8")
    bpy.ops.wm.save_as_mainfile(filepath=str(out/"living-preview.blend"))

if __name__=="__main__":
    main()

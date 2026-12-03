"""
Shared Blender 5.3 bpy modeling, Cycles PBR baking, rigging, and GLB export helpers
for Claws in the Sand hero assets.

Coordinate conventions:
  - Blender uses Z-up (+Y forward or -Y forward -> glTF exporter converts Z-up to Y-up!).
  - Specifically, Blender's glTF 2.0 exporter with export_yup=True maps:
      Blender (X, Y, Z) -> Three.js (X, Z, -Y)
    So in Blender:
      +X  -> Three.js +X (right)
      -Y  -> Three.js +Z (front / facing Taboon across the board!)
      +Z  -> Three.js +Y (up; ground is Z = 0)
  - Let's double-check that! Yes: standard glTF Y-up rotation is -90° around X:
      x' = x, y' = z, z' = -y.
    Therefore placing a character facing -Y in Blender makes it face +Z in Three.js!
"""

import json
import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector


def reset_scene():
    """Start from a completely clean empty Blender scene."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = "METRIC"
    scene.unit_settings.scale_length = 1.0
    return scene


def ensure_collection(name, parent=None):
    """Create or return a named collection linked to the scene."""
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    if parent is None:
        bpy.context.scene.collection.children.link(col)
    else:
        parent.children.link(col)
    return col


def link_obj(obj, collection=None):
    """Link an object strictly to the requested collection (or scene root)."""
    target = collection or bpy.context.scene.collection
    if obj.name not in target.objects:
        target.objects.link(obj)
    for col in list(obj.users_collection):
        if col != target:
            col.objects.unlink(obj)
    return obj


def set_smooth_shading(obj):
    """Apply smooth shading to all polygons on a mesh object."""
    if obj.type != "MESH" or not obj.data:
        return
    mesh = obj.data
    vals = [True] * len(mesh.polygons)
    if vals:
        mesh.polygons.foreach_set("use_smooth", vals)
    mesh.update()


def make_bmesh_obj(name, bm, collection=None, material=None, smooth=True):
    """Convert a bmesh into a Blender mesh object, free the bmesh, and link it."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj, collection)
    if material is not None:
        obj.data.materials.append(material)
    if smooth:
        set_smooth_shading(obj)
    return obj


def add_uv_sphere(
    name,
    radius=0.2,
    location=(0, 0, 0),
    scale=(1, 1, 1),
    rotation=(0, 0, 0),
    segments=24,
    ring_count=16,
    material=None,
    collection=None,
):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=ring_count, radius=radius)
    obj = make_bmesh_obj(name, bm, collection=collection, material=material)
    obj.location = Vector(location)
    obj.scale = Vector(scale)
    obj.rotation_euler = Euler(rotation, "XYZ")
    return obj


def add_capsule_limb(
    name,
    length=0.25,
    r_bottom=0.04,
    r_top=0.05,
    segments=16,
    rings=6,
    material=None,
    collection=None,
):
    """Build a smoothly rounded tapered capsule extending along +Z from 0 to length."""
    bm = bmesh.new()
    verts_rings = []
    hemi_rings = 4

    # Bottom hemisphere cap (z <= 0)
    for i in range(hemi_rings):
        phi = -math.pi * 0.5 + (math.pi * 0.5) * (i / hemi_rings)
        z = math.sin(phi) * r_bottom
        r = math.cos(phi) * r_bottom
        if i == 0:
            v = bm.verts.new((0.0, 0.0, -r_bottom))
            verts_rings.append([v])
        else:
            ring = [
                bm.verts.new((math.cos(a) * r, math.sin(a) * r, z))
                for a in (2 * math.pi * s / segments for s in range(segments))
            ]
            verts_rings.append(ring)

    # Tapered shaft from z=0 to z=length with gentle organic fullness
    for j in range(rings + 1):
        t = j / rings
        z = t * length
        bulge = 1.0 + 0.06 * math.sin(t * math.pi)
        r = (r_bottom * (1.0 - t) + r_top * t) * bulge
        ring = [
            bm.verts.new((math.cos(a) * r, math.sin(a) * r, z))
            for a in (2 * math.pi * s / segments for s in range(segments))
        ]
        verts_rings.append(ring)

    # Top hemisphere cap (z >= length)
    for i in range(1, hemi_rings + 1):
        phi = (math.pi * 0.5) * (i / hemi_rings)
        z = length + math.sin(phi) * r_top
        r = math.cos(phi) * r_top
        if i == hemi_rings:
            v = bm.verts.new((0.0, 0.0, length + r_top))
            verts_rings.append([v])
        else:
            ring = [
                bm.verts.new((math.cos(a) * r, math.sin(a) * r, z))
                for a in (2 * math.pi * s / segments for s in range(segments))
            ]
            verts_rings.append(ring)

    # Stitch rings
    for r_idx in range(len(verts_rings) - 1):
        r0 = verts_rings[r_idx]
        r1 = verts_rings[r_idx + 1]
        if len(r0) == 1:
            pole = r0[0]
            for s in range(segments):
                bm.faces.new((pole, r1[(s + 1) % segments], r1[s]))
        elif len(r1) == 1:
            pole = r1[0]
            for s in range(segments):
                bm.faces.new((r0[s], r0[(s + 1) % segments], pole))
        else:
            for s in range(segments):
                sn = (s + 1) % segments
                bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    return make_bmesh_obj(name, bm, collection=collection, material=material)


def add_lathe_mesh(name, profile_rz, segments=24, cap_bottom=True, cap_top=True, material=None, collection=None):
    """Revolve a list of (radius, z) points around the Z axis."""
    bm = bmesh.new()
    rings = []
    for r, z in profile_rz:
        if r <= 1e-5:
            rings.append([bm.verts.new((0.0, 0.0, z))])
        else:
            rings.append(
                [
                    bm.verts.new((math.cos(a) * r, math.sin(a) * r, z))
                    for a in (2 * math.pi * s / segments for s in range(segments))
                ]
            )

    for i in range(len(rings) - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        if len(r0) == 1 and len(r1) > 1:
            for s in range(segments):
                bm.faces.new((r0[0], r1[(s + 1) % segments], r1[s]))
        elif len(r1) == 1 and len(r0) > 1:
            for s in range(segments):
                bm.faces.new((r0[s], r0[(s + 1) % segments], r1[0]))
        elif len(r0) > 1 and len(r1) > 1:
            for s in range(segments):
                sn = (s + 1) % segments
                bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))

    if cap_bottom and len(rings[0]) > 2:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top and len(rings[-1]) > 2:
        bm.faces.new(rings[-1])

    return make_bmesh_obj(name, bm, collection=collection, material=material)


def apply_modifiers_and_transforms(obj):
    """Apply transforms and any modifiers cleanly on an object."""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    for mod in list(obj.modifiers):
        if mod.type == "ARMATURE":
            continue
        bpy.ops.object.modifier_apply(modifier=mod.name)


def join_objects(objs, name):
    """Apply transforms/modifiers and join a list of mesh objects into one mesh."""
    valid = [o for o in objs if o is not None and o.type == "MESH"]
    if not valid:
        raise ValueError(f"join_objects({name}): no mesh objects provided")
    for o in valid:
        apply_modifiers_and_transforms(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in valid:
        o.select_set(True)
    bpy.context.view_layer.objects.active = valid[0]
    if len(valid) > 1:
        bpy.ops.object.join()
    joined = bpy.context.view_layer.objects.active
    joined.name = name
    joined.data.name = f"{name}_Mesh"
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    set_smooth_shading(joined)
    return joined


def smart_uv_unwrap(obj, island_margin=0.02, angle_limit_deg=66.0):
    """Ensure a clean non-overlapping UV map ready for Cycles PBR baking."""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name="UVMap")
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(
        angle_limit=math.radians(angle_limit_deg),
        island_margin=island_margin,
        correct_aspect=True,
    )
    bpy.ops.object.mode_set(mode="OBJECT")


def create_principled_material(
    name,
    base_color=(0.8, 0.8, 0.8, 1.0),
    roughness=0.8,
    metallic=0.0,
    noise_scale=18.0,
    noise_color_dark=None,
    bump_strength=0.08,
    ao_distance=0.22,
    ao_strength=0.38,
):
    """
    Create a rich procedural Principled BSDF material with subtle noise variation,
    Cycles Ambient Occlusion crevice darkening, and micro-bump detail for baking.
    """
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (650, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (320, 0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    tex_coord.location = (-750, 0)

    noise = nt.nodes.new("ShaderNodeTexNoise")
    noise.location = (-500, 120)
    noise.inputs["Scale"].default_value = noise_scale
    noise.inputs["Detail"].default_value = 6.0
    noise.inputs["Roughness"].default_value = 0.62
    nt.links.new(tex_coord.outputs["Object"], noise.inputs["Vector"])

    # Color mix (subtle painterly grain)
    dark_col = noise_color_dark or (
        base_color[0] * 0.78,
        base_color[1] * 0.74,
        base_color[2] * 0.68,
        1.0,
    )
    mix_noise = nt.nodes.new("ShaderNodeMix")
    mix_noise.data_type = "RGBA"
    mix_noise.location = (-220, 180)
    mix_noise.inputs["A"].default_value = dark_col
    mix_noise.inputs["B"].default_value = base_color
    nt.links.new(noise.outputs["Fac"], mix_noise.inputs["Factor"])

    # Ambient Occlusion crevice warmth
    ao = nt.nodes.new("ShaderNodeAmbientOcclusion")
    ao.samples = 16
    ao.inputs["Distance"].default_value = ao_distance
    ao.location = (-220, -40)

    ao_ramp = nt.nodes.new("ShaderNodeMapRange")
    ao_ramp.location = (-20, -40)
    ao_ramp.inputs["From Min"].default_value = 0.0
    ao_ramp.inputs["From Max"].default_value = 1.0
    ao_ramp.inputs["To Min"].default_value = 1.0 - ao_strength
    ao_ramp.inputs["To Max"].default_value = 1.0
    nt.links.new(ao.outputs["AO"], ao_ramp.inputs["Value"])

    mix_ao = nt.nodes.new("ShaderNodeMix")
    mix_ao.data_type = "RGBA"
    mix_ao.blend_type = "MULTIPLY"
    mix_ao.location = (110, 150)
    mix_ao.inputs["Factor"].default_value = 1.0
    nt.links.new(mix_noise.outputs["Result"], mix_ao.inputs["A"])
    nt.links.new(ao_ramp.outputs["Result"], mix_ao.inputs["B"])
    nt.links.new(mix_ao.outputs["Result"], bsdf.inputs["Base Color"])

    # Subtle roughness breakup
    rough_map = nt.nodes.new("ShaderNodeMapRange")
    rough_map.location = (40, -180)
    rough_map.inputs["From Min"].default_value = 0.2
    rough_map.inputs["From Max"].default_value = 0.8
    rough_map.inputs["To Min"].default_value = max(0.08, roughness - 0.09)
    rough_map.inputs["To Max"].default_value = min(0.98, roughness + 0.07)
    nt.links.new(noise.outputs["Fac"], rough_map.inputs["Value"])
    nt.links.new(rough_map.outputs["Result"], bsdf.inputs["Roughness"])

    # Micro surface bump
    if bump_strength > 0.001:
        bump = nt.nodes.new("ShaderNodeBump")
        bump.location = (80, -340)
        bump.inputs["Strength"].default_value = bump_strength
        bump.inputs["Distance"].default_value = 0.008
        nt.links.new(noise.outputs["Fac"], bump.inputs["Height"])
        nt.links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])

    return mat


def bake_object_to_single_pbr_material(
    obj,
    mat_name,
    tex_size=512,
    bake_normal=True,
    bake_roughness=True,
    samples=16,
    margin=6,
):
    """
    Bake all multi-material procedural shaders + Cycles AO crevices on `obj` down to
    a SINGLE lightweight PBR material (BaseColor + optional Normal + optional Roughness)
    so the exported GLB uses 1 draw call while retaining rich baked lighting depth.
    """
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 2
    scene.cycles.diffuse_bounces = 1
    scene.render.bake.margin = margin
    scene.render.bake.use_clear = True

    smart_uv_unwrap(obj, island_margin=0.025)

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    def _run_bake(img_name, bake_type, colorspace, pass_filter=None):
        img = bpy.data.images.new(img_name, width=tex_size, height=tex_size, alpha=False)
        img.colorspace_settings.name = colorspace
        temp_nodes = []
        for slot in obj.material_slots:
            if not slot.material or not slot.material.use_nodes:
                continue
            nt = slot.material.node_tree
            node = nt.nodes.new("ShaderNodeTexImage")
            node.image = img
            for n in nt.nodes:
                n.select = False
            node.select = True
            nt.nodes.active = node
            temp_nodes.append((nt, node))

        if pass_filter is not None:
            bpy.ops.object.bake(type=bake_type, pass_filter=pass_filter)
        else:
            bpy.ops.object.bake(type=bake_type)

        for nt, node in temp_nodes:
            nt.nodes.remove(node)

        img.pack()
        return img

    albedo_img = _run_bake(f"{mat_name}_BaseColor", "DIFFUSE", "sRGB", pass_filter={"COLOR"})
    rough_img = _run_bake(f"{mat_name}_Roughness", "ROUGHNESS", "Non-Color") if bake_roughness else None
    normal_img = _run_bake(f"{mat_name}_Normal", "NORMAL", "Non-Color") if bake_normal else None

    # Build clean consolidated glTF-ready Principled BSDF material
    baked_mat = bpy.data.materials.new(name=mat_name)
    baked_mat.use_nodes = True
    nt = baked_mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (420, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (120, 0)
    bsdf.inputs["Metallic"].default_value = 0.02
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_color = nt.nodes.new("ShaderNodeTexImage")
    tex_color.location = (-260, 220)
    tex_color.image = albedo_img
    nt.links.new(tex_color.outputs["Color"], bsdf.inputs["Base Color"])

    if rough_img is not None:
        tex_rough = nt.nodes.new("ShaderNodeTexImage")
        tex_rough.location = (-260, -30)
        tex_rough.image = rough_img
        nt.links.new(tex_rough.outputs["Color"], bsdf.inputs["Roughness"])
    else:
        bsdf.inputs["Roughness"].default_value = 0.84

    if normal_img is not None:
        tex_norm = nt.nodes.new("ShaderNodeTexImage")
        tex_norm.location = (-360, -290)
        tex_norm.image = normal_img
        norm_map = nt.nodes.new("ShaderNodeNormalMap")
        norm_map.location = (-90, -290)
        norm_map.inputs["Strength"].default_value = 0.72
        nt.links.new(tex_norm.outputs["Color"], norm_map.inputs["Color"])
        nt.links.new(norm_map.outputs["Normal"], bsdf.inputs["Normal"])

    # Swap object's materials cleanly to the single baked material
    obj.data.materials.clear()
    obj.data.materials.append(baked_mat)
    return baked_mat


def save_blend_and_export_glb(
    blend_path,
    glb_path,
    required_objects=None,
    required_bones=None,
    max_triangles=8000,
    max_materials=3,
    webp_quality=84,
):
    """
    Validate triangle/material/node/bone contracts, save compressed .blend source,
    and export WebP-compressed binary .glb ready for Three.js GLTFLoader.
    """
    os.makedirs(os.path.dirname(os.path.abspath(blend_path)), exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(glb_path)), exist_ok=True)

    # Validate scene contracts
    total_tris = 0
    material_names = set()
    object_names = set()
    bone_names = set()

    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in bpy.context.scene.objects:
        object_names.add(obj.name)
        if obj.type == "MESH":
            eval_obj = obj.evaluated_get(depsgraph)
            mesh = eval_obj.to_mesh()
            mesh.calc_loop_triangles()
            total_tris += len(mesh.loop_triangles)
            eval_obj.to_mesh_clear()
            for slot in obj.material_slots:
                if slot.material:
                    material_names.add(slot.material.name)
        elif obj.type == "ARMATURE":
            for b in obj.data.bones:
                bone_names.add(b.name)

    errors = []
    if total_tris > max_triangles:
        errors.append(f"Triangle count {total_tris} exceeds budget {max_triangles}")
    if len(material_names) > max_materials:
        errors.append(f"Material count {len(material_names)} ({sorted(material_names)}) exceeds budget {max_materials}")
    for req in required_objects or []:
        if req not in object_names:
            errors.append(f"Missing required object: {req}")
    for req_b in required_bones or []:
        if req_b not in bone_names:
            errors.append(f"Missing required bone: {req_b}")

    if errors:
        raise RuntimeError("Asset validation FAILED:\n  - " + "\n  - ".join(errors))

    # Pack any generated images into .blend and save compressed source
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(blend_path), compress=True)

    # Export clean GLB with native WebP textures + skins + morphs + animations
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(glb_path),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=webp_quality,
        export_skins=True,
        export_morph=True,
        export_morph_normal=True,
        export_animations=True,
        export_optimize_animation_size=True,
    )

    size_kb = round(os.path.getsize(glb_path) / 1024.0, 2)
    report = {
        "blend": blend_path,
        "glb": glb_path,
        "triangles": total_tris,
        "materials": len(material_names),
        "bones": sorted(bone_names),
        "sizeKb": size_kb,
    }
    print("ASSET_EXPORT_OK:", json.dumps(report))
    return report

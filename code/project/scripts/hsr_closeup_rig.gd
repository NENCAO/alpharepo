extends SubViewport

# Grounded Pseudo-3D Penacony Close-Up Stage inside the Tilted Comic Panel
# Transforms 3-head chibi gameplay into heroic 7-head anime-proportion MUGEN multi-frame pixel art!
# Stelle: 4-frame sequence (stelle_cu_0 Parry Brace -> stelle_cu_1 Push-Back -> stelle_cu_2 Windup Coil -> stelle_cu_3 Explosive Follow-Through)
# Silver Wolf: 4-frame sequence (sw_cu_0 Lunging Slash -> sw_cu_1 Clash Shock -> sw_cu_2 Deflected Recoil -> sw_cu_3 Counter Blown-Back)

const PixelSprite3DShader = preload("res://shaders/pixel_sprite_3d.gdshader")

const VP_W: int = 1024
const VP_H: int = 576
const PIXEL_SIZE_HERO: float = 0.0084

var world_root: Node3D
var camera: Camera3D
var env_node: WorldEnvironment
var env_res: Environment

var floor_mesh: MeshInstance3D
var bg_backdrop: Sprite3D

var stelle_root: Node3D
var stelle_spr: Sprite3D
var stelle_mat: ShaderMaterial
var stelle_ghosts: Array[Sprite3D] = []

var sw_root: Node3D
var sw_spr: Sprite3D
var sw_mat: ShaderMaterial
var sw_ghosts: Array[Sprite3D] = []

var clash_star: MeshInstance3D

var tex_penacony_bg: Texture2D
var stelle_frames: Array[Texture2D] = []
var sw_frames: Array[Texture2D] = []
var sprite_anchors: Dictionary = {}

var clash_world_pos: Vector3 = Vector3(0.05, 1.48, 0.16)


func setup(sprites: Dictionary, anchors: Dictionary = {}) -> void:
	sprite_anchors = anchors
	tex_penacony_bg = sprites.get("penacony_bg", null)

	stelle_frames = [
		sprites.get("stelle_cu_0", sprites.get("stelle_cu_parry", null)),
		sprites.get("stelle_cu_1", sprites.get("stelle_cu_parry", null)),
		sprites.get("stelle_cu_2", sprites.get("stelle_cu_counter", null)),
		sprites.get("stelle_cu_3", sprites.get("stelle_cu_counter", null)),
	]
	sw_frames = [
		sprites.get("sw_cu_0", sprites.get("sw_cu_slash", null)),
		sprites.get("sw_cu_1", sprites.get("sw_cu_slash", null)),
		sprites.get("sw_cu_2", sprites.get("sw_cu_recoil", null)),
		sprites.get("sw_cu_3", sprites.get("sw_cu_recoil", null)),
	]

	size = Vector2i(VP_W, VP_H)
	own_world_3d = true
	transparent_bg = false
	render_target_update_mode = SubViewport.UPDATE_ALWAYS
	canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_NEAREST
	msaa_3d = Viewport.MSAA_DISABLED

	_build_3d_world()


func _build_3d_world() -> void:
	world_root = Node3D.new()
	world_root.name = "Penacony3DWorld"
	add_child(world_root)

	env_res = Environment.new()
	env_res.background_mode = Environment.BG_COLOR
	env_res.background_color = Color(0.06, 0.05, 0.14, 1.0)
	env_res.ambient_light_source = Environment.AMBIENT_SOURCE_COLOR
	env_res.ambient_light_color = Color(0.82, 0.80, 0.96, 1.0)
	env_res.ambient_light_energy = 1.0
	env_node = WorldEnvironment.new()
	env_node.environment = env_res
	world_root.add_child(env_node)

	camera = Camera3D.new()
	camera.fov = 40.0
	camera.near = 0.1
	camera.far = 120.0
	camera.position = Vector3(-0.35, 1.15, 4.75)
	world_root.add_child(camera)
	camera.make_current()

	_build_penacony_stage_3d()
	_build_hero_actors_3d()
	_build_clash_star()


func _build_penacony_stage_3d() -> void:
	var img: Image = Image.create(256, 256, false, Image.FORMAT_RGBA8)
	img.fill(Color(0.09, 0.10, 0.20, 1.0))
	for y in range(256):
		for x in range(256):
			var tx: int = x % 64
			var ty: int = y % 64
			if tx == 0 or ty == 0 or tx == 1 or ty == 1:
				img.set_pixel(x, y, Color(0.86, 0.68, 0.28, 1.0))
			elif abs(tx - 32) + abs(ty - 32) == 22 or abs(tx - 32) + abs(ty - 32) == 23:
				img.set_pixel(x, y, Color(0.76, 0.60, 0.25, 0.9))
			elif abs(tx - 32) + abs(ty - 32) < 12:
				img.set_pixel(x, y, Color(0.14, 0.22, 0.34, 1.0))
			if y < 14 or y >= 242:
				img.set_pixel(x, y, Color(0.92, 0.76, 0.30, 1.0) if (y % 4 != 0) else Color(0.24, 0.82, 0.88, 1.0))
	var floor_tex := ImageTexture.create_from_image(img)

	var plane := PlaneMesh.new()
	plane.size = Vector2(28.0, 10.0)
	var fmat := StandardMaterial3D.new()
	fmat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	fmat.albedo_texture = floor_tex
	fmat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	fmat.uv1_scale = Vector3(3.0, 1.2, 1.0)
	floor_mesh = MeshInstance3D.new()
	floor_mesh.mesh = plane
	floor_mesh.material_override = fmat
	floor_mesh.position = Vector3(0.0, 0.0, -0.8)
	world_root.add_child(floor_mesh)

	if tex_penacony_bg != null:
		bg_backdrop = Sprite3D.new()
		bg_backdrop.texture = tex_penacony_bg
		bg_backdrop.pixel_size = 0.0235
		bg_backdrop.shaded = false
		bg_backdrop.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
		bg_backdrop.modulate = Color(0.62, 0.58, 0.76, 1.0)
		bg_backdrop.position = Vector3(0.35, 3.6, -12.5)
		world_root.add_child(bg_backdrop)


func _make_hero_mat(tex: Texture2D) -> ShaderMaterial:
	var m := ShaderMaterial.new()
	m.shader = PixelSprite3DShader
	if tex != null:
		m.set_shader_parameter("sprite_tex", tex)
	m.set_shader_parameter("tint_color", Color.WHITE)
	m.set_shader_parameter("flash_mix", 0.0)
	m.set_shader_parameter("flash_color", Color(1.0, 0.94, 0.62, 1.0))
	return m


func _build_hero_actors_3d() -> void:
	stelle_root = Node3D.new()
	world_root.add_child(stelle_root)
	stelle_spr = Sprite3D.new()
	stelle_spr.centered = false
	stelle_spr.pixel_size = PIXEL_SIZE_HERO
	stelle_spr.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	stelle_spr.shaded = false
	stelle_spr.double_sided = true
	stelle_mat = _make_hero_mat(stelle_frames[0])
	stelle_spr.material_override = stelle_mat
	stelle_root.add_child(stelle_spr)

	for i in range(3):
		var g := Sprite3D.new()
		g.centered = false
		g.pixel_size = PIXEL_SIZE_HERO
		g.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
		g.shaded = false
		g.double_sided = true
		g.visible = false
		var gm := _make_hero_mat(stelle_frames[3])
		gm.set_shader_parameter("tint_color", Color(0.95, 0.80, 0.30, 0.34 - float(i) * 0.09))
		gm.set_shader_parameter("flash_mix", 0.42)
		g.material_override = gm
		world_root.add_child(g)
		stelle_ghosts.append(g)

	sw_root = Node3D.new()
	world_root.add_child(sw_root)
	sw_spr = Sprite3D.new()
	sw_spr.centered = false
	sw_spr.pixel_size = PIXEL_SIZE_HERO
	sw_spr.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	sw_spr.shaded = false
	sw_spr.double_sided = true
	sw_mat = _make_hero_mat(sw_frames[0])
	sw_spr.material_override = sw_mat
	sw_root.add_child(sw_spr)

	for i in range(3):
		var g := Sprite3D.new()
		g.centered = false
		g.pixel_size = PIXEL_SIZE_HERO
		g.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
		g.shaded = false
		g.double_sided = true
		g.visible = false
		var gm := _make_hero_mat(sw_frames[2])
		gm.set_shader_parameter("tint_color", Color(0.45, 0.88, 1.0, 0.30 - float(i) * 0.08))
		gm.set_shader_parameter("flash_mix", 0.38)
		g.material_override = gm
		world_root.add_child(g)
		sw_ghosts.append(g)


func _build_clash_star() -> void:
	var img: Image = Image.create(64, 64, false, Image.FORMAT_RGBA8)
	img.fill(Color(0, 0, 0, 0))
	var c := Vector2(32.0, 32.0)
	for y in range(64):
		for x in range(64):
			var v := Vector2(x, y) - c
			var d: float = v.length()
			var spike: float = maxf(exp(-abs(v.x) * 0.45) * exp(-abs(v.y) * 0.07), exp(-abs(v.y) * 0.45) * exp(-abs(v.x) * 0.07))
			var val: float = clampf(exp(-d * 0.18) + spike * 0.9, 0.0, 1.0)
			if val > 0.05:
				img.set_pixel(x, y, Color(1.0, 0.96, 0.78, val))
	var smat := StandardMaterial3D.new()
	smat.shading_mode = BaseMaterial3D.SHADING_MODE_UNSHADED
	smat.transparency = BaseMaterial3D.TRANSPARENCY_ALPHA
	smat.blend_mode = BaseMaterial3D.BLEND_MODE_ADD
	smat.cull_mode = BaseMaterial3D.CULL_DISABLED
	smat.albedo_texture = ImageTexture.create_from_image(img)
	smat.texture_filter = BaseMaterial3D.TEXTURE_FILTER_NEAREST
	var q := QuadMesh.new()
	q.size = Vector2(2.0, 2.0)
	clash_star = MeshInstance3D.new()
	clash_star.mesh = q
	clash_star.material_override = smat
	clash_star.visible = false
	world_root.add_child(clash_star)


func _set_hero_frame(spr: Sprite3D, mat: ShaderMaterial, tex: Texture2D, anchor_key: String, facing: int = 1) -> void:
	if tex == null:
		spr.visible = false
		return
	spr.visible = true
	spr.texture = tex
	var ax: float = float(tex.get_width()) * 0.5
	var bottom_pad: float = 0.0
	if sprite_anchors.has(anchor_key):
		var a: Dictionary = sprite_anchors[anchor_key]
		ax = float(a.get("ax", ax))
		var h: float = float(a.get("h", tex.get_height()))
		var ay: float = float(a.get("ay", h))
		bottom_pad = -(h - ay)
	# Sprite3D with centered=false places texture bottom-left at offset (x, y) in +Y-up space!
	spr.offset = Vector2(-ax, bottom_pad)
	spr.scale = Vector3(1.0 if facing >= 0 else -1.0, 1.0, 1.0)
	mat.set_shader_parameter("sprite_tex", tex)


func update_closeup(stage: String, t: float, variant_mode: int, hitstop_active: bool) -> void:
	var ct: float = clampf(t, 0.0, 1.0)
	if variant_mode == 1 and stage == "parry_hold" and ct < 0.60:
		var ink_t: float = 1.0 - maxf(0.0, (ct - 0.35) / 0.25)
		env_res.background_color = Color(0.06, 0.05, 0.14, 1.0).lerp(Color(0.02, 0.01, 0.04, 1.0), ink_t * 0.90)
		if bg_backdrop != null:
			bg_backdrop.visible = ink_t < 0.35
	else:
		env_res.background_color = Color(0.06, 0.05, 0.14, 1.0)
		if bg_backdrop != null:
			bg_backdrop.visible = true

	for g in stelle_ghosts:
		g.visible = false
	for g in sw_ghosts:
		g.visible = false
	clash_star.visible = false
	stelle_mat.set_shader_parameter("flash_mix", 0.0)
	sw_mat.set_shader_parameter("flash_mix", 0.0)

	var cam_pos := Vector3(-0.30, 1.25, 4.70)
	var cam_look := Vector3(0.05, 1.38, 0.0)
	var cam_fov: float = 40.0
	var cam_roll_deg: float = -2.2

	if stage == "parry_hold":
		# 0.00..0.14: Silver Wolf lunging blade meets Stelle's overhead brace (sw_cu_0 vs stelle_cu_0)
		# 0.14..0.34: Hard clash lock & ZZZ compression zoom (sw_cu_1 clash shock vs stelle_cu_0)
		# 0.34..1.00: Stelle shoves blade skyward (stelle_cu_1) as Silver Wolf reels back (sw_cu_2)!
		if ct < 0.34:
			var bt: float = ct / 0.34
			var snap: float = 1.0 - pow(1.0 - bt, 4.0)
			var vib: float = sin(ct * 240.0) * (0.022 if hitstop_active else 0.008)
			stelle_root.position = Vector3(-0.92 + vib, 0.0, 0.18)
			sw_root.position = Vector3(1.00 - vib, 0.0, -0.14)
			stelle_root.rotation_degrees = Vector3(0.0, 7.0, 0.0)
			sw_root.rotation_degrees = Vector3(0.0, -7.0, 0.0)

			_set_hero_frame(stelle_spr, stelle_mat, stelle_frames[0], "stelle_cu_0", 1)
			var sw_idx: int = 0 if ct < 0.11 else 1
			_set_hero_frame(sw_spr, sw_mat, sw_frames[sw_idx], "sw_cu_%d" % sw_idx, 1)
			stelle_mat.set_shader_parameter("flash_mix", clampf((1.0 - bt * 4.5) * 0.52, 0.0, 0.52))
			sw_mat.set_shader_parameter("flash_mix", clampf((1.0 - bt * 4.5) * 0.48, 0.0, 0.48))

			clash_world_pos = Vector3(0.02, 1.65, 0.20)
			clash_star.visible = true
			clash_star.position = clash_world_pos + Vector3(0.0, 0.0, 0.14)
			var gs: float = lerpf(1.65, 0.72, bt)
			clash_star.scale = Vector3(gs, gs, 1.0)
			clash_star.rotation_degrees.z = bt * 42.0

			var shx: float = sin(ct * 220.0) * (0.065 if hitstop_active else 0.018)
			var shy: float = cos(ct * 260.0) * (0.055 if hitstop_active else 0.015)
			cam_pos = Vector3(-0.22 + shx, lerpf(1.22, 1.48, snap) + shy, lerpf(4.45, 3.45, snap))
			cam_look = clash_world_pos
			cam_fov = lerpf(39.0, 33.5, snap)
			cam_roll_deg = lerpf(-2.0, 3.8, snap)
		else:
			var rt: float = (ct - 0.34) / 0.66
			var ease_out: float = 1.0 - pow(1.0 - minf(rt * 1.45, 1.0), 4.0)
			stelle_root.position = Vector3(lerpf(-0.92, -1.06, ease_out), 0.0, 0.18)
			sw_root.position = Vector3(lerpf(1.00, 1.72, ease_out), 0.0, -0.14)
			stelle_root.rotation_degrees = Vector3(0.0, 6.0, 0.0)
			sw_root.rotation_degrees = Vector3(0.0, -8.0, 0.0)

			# Stelle pushes bat upward -> ready to counter!
			_set_hero_frame(stelle_spr, stelle_mat, stelle_frames[1], "stelle_cu_1", 1)
			_set_hero_frame(sw_spr, sw_mat, sw_frames[2], "sw_cu_2", 1)

			for i in range(sw_ghosts.size()):
				var show_g: bool = rt < 0.42
				if show_g:
					sw_ghosts[i].position = sw_root.position + Vector3(-0.22 * float(i + 1), 0.0, 0.02)
					_set_hero_frame(sw_ghosts[i], sw_ghosts[i].material_override as ShaderMaterial, sw_frames[2], "sw_cu_2", 1)
				sw_ghosts[i].visible = show_g

			clash_world_pos = Vector3(0.08, 1.56, 0.16)
			cam_pos = Vector3(lerpf(-0.22, -0.08, ease_out), lerpf(1.48, 1.24, ease_out), lerpf(3.45, 4.95, ease_out))
			cam_look = Vector3(lerpf(0.02, 0.24, ease_out), lerpf(1.62, 1.40, ease_out), 0.0)
			cam_fov = lerpf(33.5, 43.5, ease_out)
			cam_roll_deg = lerpf(3.8, -2.4, ease_out)

	elif stage == "followup":
		# 追加攻擊 (4-frame MUGEN sequence!):
		# 0.00..0.24: Stelle coils bat low lunging in (stelle_cu_2) vs staggered Silver Wolf (sw_cu_2)
		# 0.24..1.00: Explosive horizontal bat follow-through (stelle_cu_3) blasts Silver Wolf mid-air (sw_cu_3)!
		var dash_t: float = clampf(ct / 0.42, 0.0, 1.0)
		var ease_d: float = 1.0 - pow(1.0 - dash_t, 4.0)
		stelle_root.position = Vector3(lerpf(-1.06, 0.52, ease_d), 0.0, 0.18)
		var sw_fly: float = maxf(0.0, (ct - 0.24) / 0.76)
		sw_root.position = Vector3(lerpf(1.72, 2.38, sw_fly), sin(sw_fly * PI * 0.75) * 0.28, -0.14)

		var st_idx: int = 2 if ct < 0.22 else 3
		var sw_idx: int = 2 if ct < 0.26 else 3
		_set_hero_frame(stelle_spr, stelle_mat, stelle_frames[st_idx], "stelle_cu_%d" % st_idx, 1)
		_set_hero_frame(sw_spr, sw_mat, sw_frames[sw_idx], "sw_cu_%d" % sw_idx, 1)

		if ct > 0.24 and ct < 0.56:
			sw_mat.set_shader_parameter("flash_mix", 0.65)
			sw_mat.set_shader_parameter("flash_color", Color(1.0, 0.94, 0.85, 1.0))

		for i in range(stelle_ghosts.size()):
			var show_g: bool = ct >= 0.12 and dash_t < 0.92
			if show_g:
				stelle_ghosts[i].position = stelle_root.position + Vector3(-0.28 * float(i + 1), 0.0, -0.02)
				_set_hero_frame(stelle_ghosts[i], stelle_ghosts[i].material_override as ShaderMaterial, stelle_frames[st_idx], "stelle_cu_%d" % st_idx, 1)
			stelle_ghosts[i].visible = show_g

		clash_world_pos = Vector3(1.15, 1.48, 0.16)
		cam_pos = Vector3(lerpf(-0.08, 0.20, ease_d), 1.22, lerpf(4.95, 4.18, ease_d))
		cam_look = Vector3(lerpf(0.24, 0.84, ease_d), 1.42, 0.0)
		cam_fov = lerpf(43.5, 40.5, ease_d)
		cam_roll_deg = lerpf(-2.4, 2.6, ease_d)

	camera.position = cam_pos
	camera.fov = cam_fov
	camera.look_at(cam_look, Vector3.UP)
	camera.rotate_object_local(Vector3.FORWARD, deg_to_rad(cam_roll_deg))


func get_clash_viewport_uv() -> Vector2:
	if camera == null:
		return Vector2(0.5, 0.45)
	var sp: Vector2 = camera.unproject_position(clash_world_pos)
	return Vector2(clampf(sp.x / float(VP_W), 0.12, 0.88), clampf(sp.y / float(VP_H), 0.12, 0.88))

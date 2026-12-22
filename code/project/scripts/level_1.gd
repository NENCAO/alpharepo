extends "res://scripts/hsr_boss_battle.gd"

# 第一關：匹諾康尼·鐘錶街
# 玩家的操作與手感直接沿用 Boss 戰那套，這裡負責地形、機關、鏡頭、重生與過關。

const Map = preload("res://scripts/level_1_map.gd")
const BOSS_SCENE: String = "res://hsr_boss_battle.tscn"
const C: float = 48.0
const HALF_W: float = 18.0
const STAND_H: float = 100.0
const ROLL_H: float = 56.0

# 地圖、機關、裝飾全部在 level_1_map.gd，一個房間一段。機關種類：
#   check 檢查點  sign 提示  key 鑰匙  gate 大門  item 能力/上限道具 (djump, wjump, heart)
#   wisp 夢泡 (懸浮，一下就破)  gear 齒輪蟲 (地面巡邏，會加速衝過來)  turret 砲台 (aim = 會瞄準，砲彈可打回去)
#   rotor 旋轉刃  bob 擺錘  saw 鋸片  crush 壓錘  mover 移動平台  spring 彈簧  plate 踏板 (開閘門)
const START_WITH_ALL_MOVES: bool = false # true = 一開始就有二段跳與反跳
const GATE_OPEN_TIME: float = 2.5 # 離開踏板後閘門還開多久
const ROOM_FADE: float = 0.13

var tex: Dictionary = {}
var grid: Array[PackedByteArray] = []
var gw: int = 0
var gh: int = 0
var objs: Array = []
var crates: Dictionary = {} # Vector2i -> true
var crumbles: Dictionary = {} # Vector2i -> {"t": 碎裂計時, "gone": 重生倒數}
var bolts: Array = []

var cam := Vector2.ZERO
var look: float = 0.0
var safe_pos := Vector2.ZERO
var safe_t: float = 0.0
var check_pos := Vector2.ZERO
var ride: Dictionary = {} # 正踩著的移動平台
var has_key: bool = false
var fade: float = 1.0
var fade_goal: float = 0.0
var respawn_at := Vector2.INF # 變黑後要送回的位置
var respawn_full: bool = false
var leaving: bool = false
var hazard_grace: float = 0.0
var area_t: float = 0.0
var area_name: String = "匹諾康尼·鐘錶街"
var deaths: int = 0

# 房間
var rooms: Array = []
var room_of: PackedInt32Array = [] # 每個畫面格屬於哪個房間
var room: int = 0
var visited: Dictionary = {}
var room_to: int = -1 # 正在切換到的房間
var room_t: float = 0.0
# 能力與收集
var has_djump: bool = false
var has_wjump: bool = false
var hearts: int = 0
var gate_t: float = 0.0
var opened: Dictionary = {} # 打破的裂牆、活板
var in_water: bool = false

var fade_rect: ColorRect
var sky: Array[Sprite2D] = []
var glow_tex: Texture2D


# ==============================================================================
# 建立
# ==============================================================================

func _load_assets() -> void:
	super()
	for nm in ["tiles", "lamp", "banner", "sign_a", "sign_arrow", "clock", "window", "rail", "column", "skyline", "saw", "bob", "orb", "turret", "bolt", "spring0", "spring1", "crate", "mover", "check0", "check1", "key", "gate0", "gate1", "crusher", "wisp0", "wisp1", "gear", "gear_eye", "it_djump", "it_wjump", "it_heart", "plate0", "plate1", "shutter", "redbar", "hatch", "cracked"]:
		tex[nm] = _load_tex_pck_safe("res://assets/level/%s.png" % nm)


func _build_scene() -> void:
	super()
	_parse_map()
	# 收起 Boss 戰專用的介面
	for n in hud_layer.get_children():
		if n != hud_draw and n != hud_prompt_lbl and n != hud_sub_prompt_lbl:
			n.visible = false
	sw_spr.visible = false
	bg_rect.position = Vector2(-70.0, -50.0)
	bg_rect.size = Vector2(1450.0, 830.0)
	bg_mat.set_shader_parameter("darken", 0.30)

	for layer in range(2):
		var sp := Sprite2D.new()
		sp.texture = tex["skyline"]
		sp.centered = false
		sp.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		sp.texture_repeat = CanvasItem.TEXTURE_REPEAT_ENABLED
		sp.region_enabled = true
		sp.region_rect = Rect2(0, 0, 2400, 240)
		sp.scale = Vector2(2.0, 2.0) if layer == 0 else Vector2(3.0, 3.0)
		sp.modulate = Color(0.62, 0.60, 0.82, 0.85) if layer == 0 else Color(0.80, 0.76, 0.92, 1.0)
		add_child(sp)
		move_child(sp, world_2d.get_index())
		sky.append(sp)

	var grad := Gradient.new()
	grad.colors = PackedColorArray([Color(1, 1, 1, 1), Color(1, 1, 1, 0.35), Color(1, 1, 1, 0)])
	grad.offsets = PackedFloat32Array([0.0, 0.35, 1.0])
	var gt := GradientTexture2D.new()
	gt.gradient = grad
	gt.fill = GradientTexture2D.FILL_RADIAL
	gt.fill_from = Vector2(0.5, 0.5)
	gt.fill_to = Vector2(1.0, 0.5)
	gt.width = 64
	gt.height = 64
	glow_tex = gt

	for pass_i in range(2): # 先背景牆，再前景地形；每個房間各自一張圖
		var holder := Node2D.new()
		holder.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
		world_2d.add_child(holder)
		world_2d.move_child(holder, pass_i)
		for r in rooms:
			var sp := Sprite2D.new()
			sp.texture = ImageTexture.create_from_image(_compose_tiles(pass_i == 1, r))
			sp.centered = false
			sp.scale = Vector2(2.0, 2.0)
			sp.position = r["rect"].position
			sp.modulate = {"cave": Color(0.74, 0.84, 1.0), "out": Color(0.94, 0.96, 1.0)}.get(r["theme"], Color.WHITE)
			holder.add_child(sp)
		if pass_i == 0:
			var deco := Node2D.new()
			deco.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
			deco.draw.connect(_draw_deco.bind(deco))
			world_2d.add_child(deco)
			world_2d.move_child(deco, 1)

	stage_draw.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	fade_rect = ColorRect.new()
	fade_rect.size = Vector2(VIEW_W, VIEW_H)
	fade_rect.color = Color(0.02, 0.01, 0.06, 1.0)
	fade_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	hud_layer.add_child(fade_rect)
	hud_prompt_lbl.position.y = 150.0
	hud_sub_prompt_lbl.position.y = 596.0
	hud_sub_prompt_lbl.add_theme_font_size_override("font_size", 21)


func _parse_map() -> void:
	gw = Map.COLS * Map.ROOM_W
	gh = Map.ROWS_N * Map.ROOM_H
	grid.clear()
	for y in range(gh):
		var row := PackedByteArray()
		row.resize(gw)
		row.fill("#".unicode_at(0))
		grid.append(row)
	rooms.clear()
	room_of.resize(Map.COLS * Map.ROWS_N)
	room_of.fill(-1)
	for m in Map.ROOMS:
		var c: Array = m["cell"]
		var ox: int = int(c[0]) * Map.ROOM_W
		var oy: int = int(c[1]) * Map.ROOM_H
		for y in range(m["rows"].size()):
			var src: PackedByteArray = str(m["rows"][y]).to_ascii_buffer()
			for x in range(src.size()):
				grid[oy + y][ox + x] = src[x]
		for cy in range(int(c[3])):
			for cx in range(int(c[2])):
				room_of[(int(c[1]) + cy) * Map.COLS + int(c[0]) + cx] = rooms.size()
		rooms.append({"id": m["id"], "name": m["name"], "theme": m["theme"], "cell": c, "ox": ox, "oy": oy, "src": m,
			"rect": Rect2(Vector2(ox, oy) * C, Vector2(int(c[2]) * Map.ROOM_W, int(c[3]) * Map.ROOM_H) * C)})


func _ch(x: int, y: int) -> String:
	if x < 0 or x >= gw or y < 0 or y >= gh:
		return "#"
	return char(grid[y][x])


func _room_at(at: Vector2) -> int:
	var cx: int = int(floor(at.x / (Map.ROOM_W * C)))
	var cy: int = int(floor(at.y / (Map.ROOM_H * C)))
	if cx < 0 or cy < 0 or cx >= Map.COLS or cy >= Map.ROWS_N:
		return -1
	return room_of[cy * Map.COLS + cx]


# 用地磚圖集把一個房間拼成一張圖，邊緣自動接上金邊
func _compose_tiles(front: bool, rm: Dictionary) -> Image:
	var src: Image = tex["tiles"].get_image()
	src.convert(Image.FORMAT_RGBA8)
	var ox: int = rm["ox"]
	var oy: int = rm["oy"]
	var rw: int = int(rm["cell"][2]) * Map.ROOM_W
	var rh: int = int(rm["cell"][3]) * Map.ROOM_H
	var theme: String = rm["theme"]
	var out: Image = Image.create(rw * 24, rh * 24, false, Image.FORMAT_RGBA8)
	var put := func(tx: int, ty: int, x: int, y: int) -> void:
		out.blend_rect(src, Rect2i(tx * 24, ty * 24, 24, 24), Vector2i((x - ox) * 24, (y - oy) * 24))
	for y in range(oy, oy + rh):
		for x in range(ox, ox + rw):
			var ly: int = y - oy
			var lx: int = x - ox
			if not front:
				if theme == "out":
					continue
				var pillar: bool = lx % 7 == 3
				# 迴廊與涼亭中段開敞，看得到外面的夜空
				if theme in ["veranda", "porch"] and ly >= 4 and ly <= 9 and not pillar:
					continue
				var h: int = absi(hash(Vector2i(x, y))) % 100
				var cave: bool = theme == "cave" or (theme == "mix" and ly >= 14)
				if pillar and not cave:
					put.call(1, 4, x, y)
				elif h < (2 if cave else 5):
					put.call(0, 4, x, y)
				else:
					put.call(3 + (h % 2), 3, x, y)
				continue
			match _ch(x, y):
				"#":
					var h: int = absi(hash(Vector2i(x, y + 91))) % 100
					var base: int = 2 if h < 9 else (3 if h < 12 else (4 if h < 18 else h % 2))
					put.call(base, 0, x, y)
					if not _ch(x, y + 1) in ["#", "b"]:
						put.call(4, 1, x, y)
					if not _ch(x - 1, y) in ["#", "b"]:
						put.call(2, 1, x, y)
					if not _ch(x + 1, y) in ["#", "b"]:
						put.call(3, 1, x, y)
					if not _ch(x, y - 1) in ["#", "b"]:
						put.call(1 if x % 3 == 0 else 0, 1, x, y)
				"_":
					put.call(5, 1, x, y)
				"=":
					var l: bool = _ch(x - 1, y) == "="
					var r: bool = _ch(x + 1, y) == "="
					put.call(1 if l and r else (0 if r else (2 if l else 3)), 2, x, y)
				"^":
					put.call(5, 2, x, y)
				"v":
					put.call(0, 3, x, y)
				"<", ">":
					put.call(1 if _ch(x, y) == "<" else 2, 3, x, y)
	return out


func _reset_match() -> void:
	super()
	b_state = "none" # 這關沒有 Boss
	b_pos = Vector2(-9999.0, -9999.0)
	objs.clear()
	for ri in range(rooms.size()):
		var off := Vector2(rooms[ri]["ox"], rooms[ri]["oy"])
		for o in rooms[ri]["src"]["objs"]:
			var d: Dictionary = o.duplicate(true)
			d["room"] = ri
			d["t"] = 0.0
			if d.has("path"):
				for p in d["path"]:
					p[0] = float(p[0]) + off.x
					p[1] = float(p[1]) + off.y
				d["pos"] = Vector2(float(d["path"][0][0]), float(d["path"][0][1])) * C
				d["delta"] = Vector2.ZERO
			elif d.has("pivot"):
				d["pivot"] = [float(d["pivot"][0]) + off.x, float(d["pivot"][1]) + off.y]
			else:
				d["x"] = float(d["x"]) + off.x
				if d.has("y"):
					d["y"] = float(d["y"]) + off.y
					d["pos"] = Vector2(float(d["x"]), float(d["y"])) * C
				if d.has("y0"):
					d["y0"] = float(d["y0"]) + off.y
					d["y1"] = float(d["y1"]) + off.y
			d["home"] = d.get("pos", Vector2.ZERO)
			objs.append(d)
	bolts.clear()
	opened.clear()
	_restore_tiles()
	has_key = false
	has_djump = START_WITH_ALL_MOVES
	has_wjump = START_WITH_ALL_MOVES
	hearts = 0
	gate_t = 0.0
	deaths = 0
	for o in objs:
		if o["k"] == "check":
			check_pos = o["pos"]
			break
	safe_pos = check_pos
	p_pos = check_pos
	p_facing = 1
	ride = {}
	respawn_at = Vector2.INF
	leaving = false
	fade = 1.0
	fade_goal = 0.0
	visited.clear()
	room_to = -1
	_enter_room(_room_at(p_pos - Vector2(0, 50)))
	area_name = "匹諾康尼·鐘錶街"
	area_t = 3.2


# 換房間：敵人回到原位、鏡頭直接切過去
func _enter_room(i: int) -> void:
	room = i
	if not visited.has(i):
		visited[i] = true
		area_name = rooms[i]["name"]
		area_t = 1.8
	bolts.clear()
	for o in objs:
		if o["k"] in ["wisp", "gear", "turret"]:
			o["dead"] = 0.0
			o["hp"] = 1
			o["hurt"] = 0.0
			o["pos"] = o["home"]
			o["t"] = 0.0
			if o["k"] == "gear":
				o["dir"] = -1 if p_pos.x < o["pos"].x else 1
	_snap_camera()


func _max_hp() -> int:
	return P_MAX_HP + hearts


func _restore_tiles() -> void:
	crates.clear()
	crumbles.clear()
	for y in range(gh):
		for x in range(gw):
			if _ch(x, y) == "c" or (_ch(x, y) in ["b", "k"] and not opened.has(Vector2i(x, y))):
				crates[Vector2i(x, y)] = true
			elif _ch(x, y) == "f":
				crumbles[Vector2i(x, y)] = {"t": -1.0, "gone": 0.0}


func _set_auto_demo(_on: bool) -> void:
	super(false)


func _force_boss_move(_kind: String) -> void:
	pass


func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo:
		if event.keycode == KEY_F12:
			get_tree().change_scene_to_file(BOSS_SCENE)
			return
		if event.keycode in [KEY_TAB, KEY_F1, KEY_F2, KEY_F3, KEY_F4, KEY_F5, KEY_F6]:
			return
		if event.keycode == KEY_E:
			_try_gate()
			return
	super(event)


func _input_locked() -> bool:
	return respawn_at != Vector2.INF or leaving or room_to >= 0


# ==============================================================================
# 地形碰撞
# ==============================================================================

func _body_h() -> float:
	return ROLL_H if p_state == "roll" else STAND_H


func _body(at: Vector2, h: float = -1.0) -> Rect2:
	var hh: float = h if h > 0.0 else _body_h()
	return Rect2(at.x - HALF_W, at.y - hh, HALF_W * 2.0, hh)


func _solid_at(r: Rect2) -> bool:
	var x0: int = int(floor(r.position.x / C))
	var x1: int = int(floor((r.end.x - 0.01) / C))
	var y0: int = int(floor(r.position.y / C))
	var y1: int = int(floor((r.end.y - 0.01) / C))
	for y in range(y0, y1 + 1):
		for x in range(x0, x1 + 1):
			var c: String = _ch(x, y)
			if c == "#":
				return true
			if c == "_" and r.end.y > (float(y) + 0.5) * C + 0.01:
				return true
			if c in ["c", "b", "k"] and crates.has(Vector2i(x, y)):
				return true
			if c == "R" and not has_key:
				return true
			if c == "G" and gate_t <= 0.0:
				return true
	return false


# 腳下的單向平台高度；沒有就回傳 INF
func _ledge_under(prev_y: float, new_y: float, x: float) -> float:
	var best: float = INF
	var y0: int = int(floor((prev_y - 1.0) / C))
	var y1: int = int(floor((new_y + 1.0) / C))
	for y in range(y0, y1 + 1):
		var top: float = float(y) * C
		if prev_y > top + 1.5 or new_y < top:
			continue
		for sx in [-HALF_W + 4.0, HALF_W - 4.0]:
			var cell := Vector2i(int(floor((x + sx) / C)), y)
			var c: String = _ch(cell.x, cell.y)
			if c == "=" or (c == "f" and float(crumbles[cell]["gone"]) <= 0.0):
				best = minf(best, top)
	return best


func _mover_rect(o: Dictionary) -> Rect2:
	return Rect2(o["pos"].x - 72.0, o["pos"].y, 144.0, 20.0)


func _move_player(dt: float) -> void:
	var was_grounded: bool = p_on_ground
	if not p_on_ground:
		p_vel.y = minf(p_vel.y + (T.GRAVITY_UP if p_vel.y < 0.0 else T.GRAVITY_FALL) * dt, T.MAX_FALL_SPEED)
	# 憶質池：走得慢、沉得慢，按跳可以一直往上划
	var wet: bool = _ch(int(floor(p_pos.x / C)), int(floor((p_pos.y - 34.0) / C))) == "~"
	if wet != in_water:
		in_water = wet
		_spawn_sparks(p_pos + Vector2(0, -40), 14, Color(0.45, 0.95, 1.0), 220.0)
	if in_water and not p_on_ground:
		p_vel.y = minf(p_vel.y, 230.0)
		if p_vel.y > -120.0:
			p_coyote = maxf(p_coyote, 0.05)

	# 跟著腳下的平台走
	if not ride.is_empty():
		var moved: Vector2 = ride["delta"]
		if not _solid_at(_body(p_pos + Vector2(moved.x, 0.0))):
			p_pos.x += moved.x
		p_pos.y = ride["pos"].y

	# 水平
	var dx: float = (p_vel.x + p_recoil) * dt * (0.55 if in_water else 1.0)
	var left: float = absf(dx)
	while left > 0.0:
		var s: float = minf(left, 12.0) * signf(dx)
		left -= 12.0
		if not _solid_at(_body(p_pos + Vector2(s, 0.0))):
			p_pos.x += s
		elif p_on_ground and not _solid_at(_body(p_pos + Vector2(s, -25.0))):
			p_pos += Vector2(s, -25.0) # 半階自動踩上去
		else:
			p_vel.x = 0.0
			p_recoil = 0.0
			break

	# 貼牆偵測
	p_wall_dir = 0
	if not p_on_ground and p_state in ["jump", "charge", "attack"]:
		for dir in [p_facing, -p_facing]:
			if has_wjump and _solid_at(Rect2(p_pos.x + (HALF_W if dir > 0 else -HALF_W - 9.0), p_pos.y - 84.0, 9.0, 66.0)):
				p_wall_dir = dir
				break
	var sliding: bool = p_wall_dir != 0 and p_vel.y > 0.0 and _move_axis() * float(p_wall_dir) > 0.0
	if sliding:
		p_vel.y = minf(p_vel.y, T.WALL_SLIDE_SPEED)
		if randf() < 0.35:
			_spawn_sparks(p_pos + Vector2(float(p_wall_dir) * HALF_W, -30.0), 1, Color(0.95, 0.85, 0.60), 50.0)

	# 垂直
	p_on_ground = false
	ride = {}
	var dy: float = p_vel.y * dt
	if dy < 0.0:
		var up: float = -dy
		while up > 0.0:
			var s: float = minf(up, 12.0)
			up -= 12.0
			if not _solid_at(_body(p_pos - Vector2(0.0, s))):
				p_pos.y -= s
				continue
			# 頭頂只擦到一點邊角就滑過去
			var nudged: bool = false
			for n in [-14.0, 14.0]:
				if not _solid_at(_body(p_pos + Vector2(n, -s))):
					p_pos += Vector2(n, -s)
					nudged = true
					break
			if not nudged:
				_bump_hatch()
				p_vel.y = 0.0
				break
	else:
		var prev_y: float = p_pos.y
		var ny: float = p_pos.y + maxf(dy, 1.0)
		if p_drop_through <= 0.0:
			var ledge: float = _ledge_under(prev_y, ny, p_pos.x)
			for o in objs:
				if o["k"] == "mover" and absf(p_pos.x - o["pos"].x) < 72.0 + HALF_W - 4.0:
					var top: float = o["pos"].y
					if prev_y <= top + maxf(4.0, o["delta"].y + 4.0) and ny >= top - maxf(0.0, -o["delta"].y) - 1.0 and top < ledge:
						ledge = top
						ride = o
			if ledge < INF and not _solid_at(_body(Vector2(p_pos.x, ledge))):
				p_pos.y = ledge
				p_on_ground = true
				_touch_crumble()
		if not p_on_ground:
			ride = {}
			var down: float = ny - p_pos.y
			while down > 0.0:
				var s: float = minf(down, 8.0)
				down -= 8.0
				if _solid_at(_body(p_pos + Vector2(0.0, s))):
					for k in range(int(s) + 1): # 貼齊地面
						if _solid_at(_body(p_pos + Vector2(0.0, 1.0))):
							break
						p_pos.y += 1.0
					p_pos.y = roundf(p_pos.y)
					p_on_ground = true
					break
				p_pos.y += s
		# 下階梯時貼著地面走，不會一格一格騰空
		if was_grounded and not p_on_ground and p_drop_through <= 0.0 and _solid_at(_body(p_pos + Vector2(0.0, 26.0))):
			while not _solid_at(_body(p_pos + Vector2(0.0, 1.0))):
				p_pos.y += 1.0
			p_pos.y = roundf(p_pos.y)
			p_on_ground = true

	if p_on_ground:
		p_vel.y = 0.0
		p_coyote = T.COYOTE_TIME
		p_air_jumps = 1 if has_djump else 0
		p_last_wall = 0
		p_flip_t = 0.0
		if p_state == "jump":
			p_state = "idle"
			p_state_t = 0.0
		if not was_grounded:
			_spawn_sparks(p_pos, 5, Color(0.85, 0.82, 0.72), 90.0)
	elif p_state in ["idle", "run"]:
		p_state = "jump"
		p_state_t = 0.0


# 活板只能從下面頂開，開了就是捷徑
func _bump_hatch() -> void:
	var y: int = int(floor((p_pos.y - _body_h() - 6.0) / C))
	for x in [int(floor((p_pos.x - HALF_W) / C)), int(floor((p_pos.x + HALF_W) / C))]:
		if _ch(x, y) == "k" and crates.has(Vector2i(x, y)):
			for c in crates.keys():
				if c.y == y and _ch(c.x, c.y) == "k":
					crates.erase(c)
					opened[c] = true
					_spawn_sparks((Vector2(c) + Vector2(0.5, 0.5)) * C, 10, Color(0.45, 1.0, 0.9), 260.0)
			arena_shake = 6.0
			_play_sfx("panel_slam", -4.0, 1.2)
			_spawn_float_text(p_pos + Vector2(0, -130), "捷徑打開了", Color(0.55, 1.0, 0.92))
			return


func _floor_below(pos: Vector2) -> float:
	for i in range(30):
		var y: float = pos.y + float(i) * 12.0
		if _solid_at(Rect2(pos.x - 10.0, y, 20.0, 4.0)):
			return floorf((y + 4.0) / 24.0) * 24.0
		if _ledge_under(y, y + 12.0, pos.x) < INF:
			return _ledge_under(y, y + 12.0, pos.x)
	return pos.y + 400.0


func _touch_crumble() -> void:
	for sx in [-HALF_W + 4.0, HALF_W - 4.0]:
		var cell := Vector2i(int(floor((p_pos.x + sx) / C)), int(floor((p_pos.y + 2.0) / C)))
		if crumbles.has(cell) and float(crumbles[cell]["t"]) < 0.0 and float(crumbles[cell]["gone"]) <= 0.0:
			# 相連的整塊一起碎
			for dx in [-1, 0, 1]:
				var n: Vector2i = cell + Vector2i(dx, 0)
				if crumbles.has(n) and float(crumbles[n]["t"]) < 0.0:
					crumbles[n]["t"] = 0.0
			_play_sfx("guard_clink", -8.0, 0.6)


# 單向平台往下跳：Boss 戰只有兩個台子，這裡改看地圖
func _try_player_jump() -> bool:
	if not (p_state in ["roll", "hurt", "execute"]) and p_on_ground and (Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)):
		if not _solid_at(_body(p_pos + Vector2(0.0, 3.0))):
			p_drop_through = 0.18
			p_on_ground = false
			p_coyote = 0.0
			p_vel.y = 130.0
			p_state = "jump"
			p_state_t = 0.0
			return true
	if p_state == "roll" and _solid_at(_body(p_pos, STAND_H)):
		return false
	return super()


# ==============================================================================
# 主迴圈
# ==============================================================================

func _step_game(dt: float) -> void:
	sim_time += dt
	arena_shake = maxf(0.0, arena_shake - dt * 32.0)
	area_t = maxf(0.0, area_t - dt)
	hazard_grace = maxf(0.0, hazard_grace - dt)
	fade = move_toward(fade, fade_goal, dt * 4.5)
	if respawn_at != Vector2.INF or leaving:
		_step_particles(dt)
		if fade >= 1.0:
			if leaving:
				get_tree().change_scene_to_file(BOSS_SCENE)
				leaving = false
				return
			_finish_respawn()
		_update_visuals()
		return
	if room_to >= 0:
		_step_room_change(dt)
		_update_visuals()
		return
	if hitstop_timer > 0.0:
		hitstop_timer = maxf(0.0, hitstop_timer - dt)
		_step_particles(dt * 0.6)
		_update_visuals()
		return
	_step_objects(dt)
	# 在矮洞裡不能站起來，翻滾會一直延續
	if p_state == "roll" and p_state_t + dt >= p_state_dur and _solid_at(_body(p_pos, STAND_H)):
		p_state_t = p_state_dur - dt * 1.5
		var mx: float = _move_axis()
		if mx != 0.0:
			p_facing = 1 if mx > 0.0 else -1
		p_vel.x = float(p_facing) * 420.0
	_step_player(dt)
	_step_bolts(dt)
	_check_hazards()
	_step_particles(dt)
	_track_safe_ground(dt)
	var ri: int = _room_at(p_pos - Vector2(0, 50))
	if ri >= 0 and ri != room and respawn_at == Vector2.INF:
		room_to = ri
		room_t = 0.0
	_step_camera(dt)
	_update_prompt()
	_update_visuals()


func _step_room_change(dt: float) -> void:
	room_t += dt
	if room_t < ROOM_FADE:
		fade = room_t / ROOM_FADE
		return
	if room != room_to:
		var rc: Rect2 = rooms[room_to]["rect"]
		p_pos.x = clampf(p_pos.x, rc.position.x + 34.0, rc.end.x - 34.0)
		_enter_room(room_to)
	fade = 1.0 - (room_t - ROOM_FADE) / ROOM_FADE
	if room_t >= ROOM_FADE * 2.0:
		fade = 0.0
		room_to = -1


func _track_safe_ground(dt: float) -> void:
	# 兩腳都踩在不會動、不會碎的地面上才算安全點
	var cy: int = int(floor((p_pos.y + 4.0) / C))
	var solid: bool = _ch(int(floor((p_pos.x - 26.0) / C)), cy) in ["#", "=", "_"] and _ch(int(floor((p_pos.x + 26.0) / C)), cy) in ["#", "=", "_"]
	for sx in [-30.0, 30.0]: # 腳邊有尖刺也不算
		if _ch(int(floor((p_pos.x + sx) / C)), cy - 1) == "^" or _ch(int(floor((p_pos.x + sx) / C)), cy) == "^":
			solid = false
	if p_on_ground and hazard_grace <= 0.0 and ride.is_empty() and solid and not in_water and p_state in ["idle", "run"] and not _near_moving_hazard(p_pos):
		safe_t += dt
		if safe_t > 0.06:
			safe_pos = p_pos
	else:
		safe_t = 0.0


func _near_moving_hazard(at: Vector2) -> bool:
	for o in objs:
		if o["room"] == room and o["k"] in ["saw", "crush", "rotor", "bob", "gear", "wisp"]:
			var reach: float = 96.0
			if o["k"] == "saw":
				for p in o["path"]:
					if Vector2(float(p[0]), float(p[1])).distance_to(at / C) < 3.0:
						return true
			elif o["k"] == "crush" and absf(float(o["x"]) * C - at.x) < reach:
				return true
			elif o["k"] in ["gear", "wisp"] and float(o["dead"]) <= 0.0 and o["pos"].distance_to(at) < 130.0:
				return true
			elif o["k"] == "bob" and absf(float(o["pivot"][0]) * C - at.x) < float(o["len"]) * C:
				return true
			elif o["k"] == "rotor" and (Vector2(float(o["x"]), float(o["y"])) * C).distance_to(at) < (float(o["arm"]) + 2.0) * C:
				return true
	return false


func _step_objects(dt: float) -> void:
	gate_t = maxf(0.0, gate_t - dt)
	# 閘門落下時人還在裡面就先撐著
	if gate_t <= 0.05 and _ch(int(floor(p_pos.x / C)), int(floor((p_pos.y - 20.0) / C))) == "G":
		gate_t = 0.05
	elif gate_t <= 0.05:
		for sx in [-HALF_W - 2.0, HALF_W + 2.0]:
			if _ch(int(floor((p_pos.x + sx) / C)), int(floor((p_pos.y - 20.0) / C))) == "G":
				gate_t = maxf(gate_t, 0.05 if gate_t > 0.0 else 0.0)
	for o in objs:
		if int(o["room"]) != room:
			continue
		o["t"] += dt
		match str(o["k"]):
			"saw", "mover":
				var a := Vector2(float(o["path"][0][0]), float(o["path"][0][1])) * C
				var b := Vector2(float(o["path"][1][0]), float(o["path"][1][1])) * C
				var span: float = maxf(1.0, a.distance_to(b)) / (float(o["speed"]) * C)
				var u: float = 0.5 - 0.5 * cos(float(o["t"]) / span * PI * 0.75)
				var np: Vector2 = a.lerp(b, u)
				o["delta"] = np - o["pos"]
				o["pos"] = np
			"bob":
				o["ang"] = float(o["amp"]) * sin(float(o["t"]) * TAU / float(o["period"]))
				o["pos"] = Vector2(float(o["pivot"][0]), float(o["pivot"][1])) * C + Vector2(sin(o["ang"]), cos(o["ang"])) * float(o["len"]) * C
			"crush":
				var ph: float = fposmod(float(o["t"]) + float(o["phase"]), float(o["period"])) / float(o["period"])
				var y: float = 0.0
				if ph < 0.45:
					y = 0.0
				elif ph < 0.53:
					y = 0.05 * sin((ph - 0.45) / 0.08 * PI) # 砸下前先抖一下
				elif ph < 0.60:
					y = pow((ph - 0.53) / 0.07, 2.0)
				elif ph < 0.74:
					y = 1.0
				else:
					y = 1.0 - (ph - 0.74) / 0.26
				var ny: float = lerpf(float(o["y0"]), float(o["y1"]), y) * C
				if y >= 1.0 and float(o.get("last", 0.0)) < 1.0:
					if absf(p_pos.x - float(o["x"]) * C) < 700.0:
						arena_shake = maxf(arena_shake, 5.0)
						_play_sfx("panel_slam", -8.0, 0.8)
					_spawn_sparks(Vector2(float(o["x"]) * C, float(o["y1"]) * C), 10, Color(0.85, 0.82, 0.75), 200.0)
				o["last"] = y
				o["pos_y"] = ny
			"turret":
				if float(o.get("dead", 0.0)) > 0.0:
					continue
				if o.get("aim", false):
					o["dir"] = 1 if p_pos.x > o["pos"].x else -1
				if float(o["t"]) >= float(o["period"]):
					o["t"] = 0.0
					if absf(p_pos.x - o["pos"].x) < 900.0:
						var dirv := Vector2(float(o["dir"]), 0.0)
						if o.get("aim", false):
							dirv = (p_pos + Vector2(0, -56) - (o["pos"] + Vector2(0, -30))).normalized()
						bolts.append({"pos": o["pos"] + Vector2(0, -30.0) + dirv * 40.0, "vel": dirv * 430.0, "back": false, "t": 0.0})
						_play_sfx("slash_light", -9.0, 0.7)
			"plate":
				if p_on_ground and absf(p_pos.x - o["pos"].x) < 46.0 and absf(p_pos.y - o["pos"].y) < 12.0:
					if gate_t <= 0.0:
						_play_sfx("panel_slam", -8.0, 1.3)
					gate_t = GATE_OPEN_TIME
			"wisp":
				o["hurt"] = maxf(0.0, float(o["hurt"]) - dt)
				var ph: float = float(o["home"].x) * 0.013
				o["pos"] = o["home"] + Vector2(sin(sim_time * 1.3 + ph) * 16.0, sin(sim_time * 2.1 + ph) * 12.0)
			"gear":
				_step_gear(o, dt)
			"item":
				if not o.has("got") and (p_pos + Vector2(0, -50)).distance_to(o["pos"] + Vector2(0, -50)) < 66.0:
					_take_item(o)
			"spring":
				if p_vel.y >= 0.0 and absf(p_pos.x - o["pos"].x) < 46.0 and absf(p_pos.y - o["pos"].y) < 30.0:
					o["t"] = 0.0
					o["hit"] = true
					p_vel.y = -1420.0
					p_on_ground = false
					p_coyote = 0.0
					p_air_jumps = 1 if has_djump else 0
					if not p_state in ["attack", "roll"]:
						p_state = "jump"
						p_state_t = 0.0
					ride = {}
					_play_sfx("guard_clink", -2.0, 1.4)
					_spawn_jump_ring(p_pos, Color(0.45, 1.0, 0.90))
			"check":
				if p_on_ground and p_pos.distance_to(o["pos"]) < 60.0 and check_pos != o["pos"]:
					check_pos = o["pos"]
					o["lit"] = true
					p_hp = _max_hp()
					_play_sfx("zzz_light_parry", -4.0, 1.4)
					_spawn_jump_ring(o["pos"] + Vector2(0, -100), Color(0.45, 1.0, 0.90))
					_spawn_float_text(o["pos"] + Vector2(0, -160), "記錄點　血量回滿", Color(0.55, 1.0, 0.92))
			"key":
				if not has_key and (p_pos + Vector2(0, -50)).distance_to(o["pos"] + Vector2(0, -40)) < 62.0:
					has_key = true
					_play_sfx("zzz_parry_clang", -3.0, 1.3)
					_spawn_sparks(o["pos"] + Vector2(0, -40), 30, Color(1.0, 0.88, 0.40), 280.0)
					_spawn_float_text(p_pos + Vector2(0, -130), "拿到大劇院鑰匙", Color(1.0, 0.90, 0.45))
					area_name = "大劇院鑰匙　所有紅色封鎖解除"
					area_t = 3.4
	for cell in crumbles.keys():
		var c: Dictionary = crumbles[cell]
		if float(c["t"]) >= 0.0:
			c["t"] += dt
			if float(c["t"]) >= 0.50:
				c["t"] = -1.0
				c["gone"] = 2.4
				_spawn_sparks((Vector2(cell) + Vector2(0.5, 0.3)) * C, 8, Color(0.70, 0.58, 0.48), 150.0)
		elif float(c["gone"]) > 0.0:
			c["gone"] = maxf(0.0, float(c["gone"]) - dt)


# 齒輪蟲：沿地面來回滾，看到玩家會加速
func _step_gear(o: Dictionary, dt: float) -> void:
	o["hurt"] = maxf(0.0, float(o["hurt"]) - dt)
	if float(o["dead"]) > 0.0:
		return
	var pos: Vector2 = o["pos"]
	var seen: bool = absf(p_pos.x - pos.x) < 330.0 and absf(p_pos.y - pos.y) < 90.0
	var sp: float = 215.0 if seen else 95.0
	if float(o["hurt"]) > 0.0:
		return
	if seen and absf(p_pos.x - pos.x) > 70.0 and float(o["t"]) > 0.7 and signf(p_pos.x - pos.x) != float(o["dir"]):
		o["dir"] = int(signf(p_pos.x - pos.x))
		o["t"] = 0.0
	var nx: float = pos.x + float(o["dir"]) * sp * dt
	var ahead: float = nx + float(o["dir"]) * 22.0
	for dy in [0.0, -24.0, 24.0]:
		var y: float = pos.y + dy
		if not _solid_at(Rect2(nx - 20.0, y - 46.0, 40.0, 46.0)) and _solid_at(Rect2(ahead - 3.0, y + 1.0, 6.0, 25.0)) and _solid_at(Rect2(nx - 20.0, y + 1.0, 40.0, 3.0)):
			if _ch(int(floor(ahead / C)), int(floor((y - 10.0) / C))) == "~":
				break
			o["pos"] = Vector2(nx, y)
			o["roll"] = float(o.get("roll", 0.0)) + float(o["dir"]) * sp * dt / 28.0
			return
	o["dir"] = -int(o["dir"])
	o["t"] = 0.0


func _take_item(o: Dictionary) -> void:
	o["got"] = true
	match str(o["item"]):
		"djump":
			has_djump = true
			area_name = "時鐘之心　空中再按一次 [空白] = 二段跳"
		"wjump":
			has_wjump = true
			area_name = "蹬牆靴　貼牆按 [空白] = 反跳"
		"heart":
			hearts += 1
			p_hp = _max_hp()
			area_name = "憶質結晶　本關血量上限 +1"
	area_t = 4.0
	hitstop_timer = 0.16
	_play_sfx("zzz_parry_clang", -3.0, 1.25)
	_spawn_sparks(o["pos"] + Vector2(0, -44), 34, Color(0.55, 1.0, 0.92), 320.0)
	_spawn_jump_ring(o["pos"] + Vector2(0, -44), Color(0.45, 1.0, 0.90))


func _hit_enemy(o: Dictionary, dmg: int) -> void:
	if float(o["hurt"]) > 0.0 or float(o["dead"]) > 0.0:
		return
	o["hp"] = int(o["hp"]) - dmg
	o["hurt"] = 0.26
	var at: Vector2 = o["pos"] + (Vector2(0, -24) if o["k"] == "gear" else Vector2.ZERO)
	hitstop_timer = maxf(hitstop_timer, 0.06)
	arena_shake = maxf(arena_shake, 4.0)
	_spawn_sparks(at, 18, Color(1.0, 0.78, 0.35) if o["k"] == "gear" else Color(0.60, 0.90, 1.0), 300.0)
	if int(o["hp"]) <= 0:
		o["dead"] = 1.0
		_play_sfx("clash_metal", -4.0, 1.1 if o["k"] == "gear" else 1.6)
		_spawn_jump_ring(at, Color(0.60, 0.90, 1.0))
	else:
		_play_sfx("guard_clink", -3.0, 1.0)
		var kb: float = float(p_facing) * 44.0
		if not _solid_at(Rect2(o["pos"].x + kb - 20.0, o["pos"].y - 46.0, 40.0, 44.0)) and _solid_at(Rect2(o["pos"].x + kb - 4.0, o["pos"].y + 1.0, 8.0, 4.0)):
			o["pos"].x += kb


# ==============================================================================
# 陷阱
# ==============================================================================

func _check_hazards() -> void:
	if hazard_grace > 0.0:
		return
	var body: Rect2 = _body(p_pos).grow(-5.0)
	# 尖刺：扣血並送回安全點，翻滾也擋不住
	for y in range(int(floor(body.position.y / C)), int(floor(body.end.y / C)) + 1):
		for x in range(int(floor(body.position.x / C)), int(floor(body.end.x / C)) + 1):
			var r := Rect2(float(x) * C, float(y) * C, C, C)
			match _ch(x, y):
				"^": r = Rect2(r.position + Vector2(4, 20), Vector2(40, 28))
				"v": r = Rect2(r.position + Vector2(4, 0), Vector2(40, 28))
				"<": r = Rect2(r.position + Vector2(20, 4), Vector2(28, 40))
				">": r = Rect2(r.position + Vector2(0, 4), Vector2(28, 40))
				_: continue
			if r.intersects(body):
				_spike_hit()
				return
	if p_pos.y > float(gh) * C:
		_spike_hit()
		return
	# 機關：扣血並擊退，翻滾無敵可以穿過
	for o in objs:
		if int(o["room"]) != room:
			continue
		match str(o["k"]):
			"wisp":
				if float(o["dead"]) <= 0.0 and _circle_hits(o["pos"], 24.0, body):
					_damage_player(o["pos"].x, "撞上夢泡! -1 血格")
			"gear":
				if float(o["dead"]) <= 0.0 and float(o["hurt"]) <= 0.0 and _circle_hits(o["pos"] + Vector2(0, -26), 22.0, body):
					_damage_player(o["pos"].x, "被齒輪蟲輾過! -1 血格")
			"saw":
				if _circle_hits(o["pos"] + Vector2(0, -6), 44.0, body):
					_damage_player(o["pos"].x, "被鋸片割傷! -1 血格")
			"bob":
				if _circle_hits(o["pos"], 50.0, body):
					_damage_player(o["pos"].x, "被擺錘撞上! -1 血格")
			"rotor":
				for p in _rotor_points(o):
					if _circle_hits(p, 14.0, body):
						_damage_player(p.x, "被旋轉刃打中! -1 血格")
						break
			"crush":
				if o.get("pos_y") != null:
					var r := Rect2(float(o["x"]) * C - 66.0, float(o["pos_y"]) - 116.0, 132.0, 112.0)
					if r.intersects(body):
						if float(o["last"]) > 0.15 and p_on_ground and p_invuln_timer <= 0.0:
							_spike_hit("被壓錘砸中! -1 血格")
							return
						_damage_player(float(o["x"]) * C, "被壓錘撞上! -1 血格")


func _circle_hits(c: Vector2, r: float, body: Rect2) -> bool:
	return c.clamp(body.position, body.end).distance_to(c) < r


func _rotor_points(o: Dictionary) -> Array[Vector2]:
	var out: Array[Vector2] = []
	var center := Vector2(float(o["x"]), float(o["y"])) * C
	for a in range(int(o["n"])):
		var ang: float = float(o["t"]) * float(o["spin"]) + TAU * float(a) / float(o["n"])
		var steps: int = int(float(o["arm"]) * C / 30.0)
		for i in range(1, steps + 1):
			out.append(center + Vector2.from_angle(ang) * 30.0 * float(i))
	return out


func _step_bolts(dt: float) -> void:
	var body: Rect2 = _body(p_pos).grow(-4.0)
	for i in range(bolts.size() - 1, -1, -1):
		var b: Dictionary = bolts[i]
		b["t"] += dt
		b["pos"] += b["vel"] * dt
		var pos: Vector2 = b["pos"]
		if float(b["t"]) > 4.0 or _solid_at(Rect2(pos - Vector2(6, 4), Vector2(12, 8))):
			_spawn_sparks(pos, 6, Color(1.0, 0.45, 0.40), 140.0)
			bolts.remove_at(i)
			continue
		if bool(b["back"]):
			for o in objs:
				if o["room"] == room and o["k"] in ["wisp", "gear"] and float(o["dead"]) <= 0.0 and pos.distance_to(o["pos"] + Vector2(0, -20)) < 46.0:
					_hit_enemy(o, 2)
					continue
				if o["room"] == room and o["k"] == "turret" and float(o.get("dead", 0.0)) <= 0.0 and pos.distance_to(o["pos"] + Vector2(0, -30)) < 46.0:
					_kill_turret(o)
					bolts.remove_at(i)
					break
			continue
		if _circle_hits(pos, 12.0, body):
			if p_invuln_timer > 0.0:
				continue
			bolts.remove_at(i)
			_damage_player(pos.x, "被砲彈擊中! -1 血格")


func _kill_turret(o: Dictionary) -> void:
	o["dead"] = 1.0
	arena_shake = maxf(arena_shake, 8.0)
	_play_sfx("clash_metal", 0.0, 0.8)
	_spawn_sparks(o["pos"] + Vector2(0, -30), 34, Color(1.0, 0.70, 0.30), 360.0)


# 揮棒打機關：木箱、砲彈、砲台
func _check_player_bat_hits() -> void:
	var reach: float = float(p_atk["reach"])
	var x0: float = p_pos.x - 24.0 if p_facing > 0 else p_pos.x - reach
	var hit := Rect2(x0, p_pos.y - 124.0, reach + 24.0, 128.0)
	for cell in crates.keys():
		if _ch(cell.x, cell.y) == "k":
			continue
		if Rect2(Vector2(cell) * C, Vector2(C, C)).intersects(hit):
			if _ch(cell.x, cell.y) == "b": # 裂牆整面一起垮
				_break_wall(cell)
				break
			crates.erase(cell)
			hitstop_timer = maxf(hitstop_timer, 0.04)
			arena_shake = maxf(arena_shake, 4.0)
			_play_sfx("clash_metal", -6.0, 1.3)
			_spawn_sparks((Vector2(cell) + Vector2(0.5, 0.5)) * C, 16, Color(0.75, 0.52, 0.32), 260.0)
	for b in bolts:
		if not bool(b["back"]) and hit.grow(8.0).has_point(b["pos"]):
			b["back"] = true
			b["vel"] = -b["vel"] * 1.9
			hitstop_timer = maxf(hitstop_timer, 0.06)
			arena_shake = maxf(arena_shake, 5.0)
			_play_sfx("zzz_light_parry", -1.0, 1.2)
			_spawn_sparks(b["pos"], 18, Color(1.0, 0.88, 0.35), 300.0)
	for o in objs:
		if o["room"] != room:
			continue
		if o["k"] == "wisp" and hit.grow(18.0).has_point(o["pos"]):
			_hit_enemy(o, 1)
		elif o["k"] == "gear" and hit.grow(14.0).has_point(o["pos"] + Vector2(0, -26)):
			_hit_enemy(o, 1)
		if o["k"] == "turret" and float(o.get("dead", 0.0)) <= 0.0 and hit.has_point(o["pos"] + Vector2(0, -30)):
			_kill_turret(o)
			hitstop_timer = maxf(hitstop_timer, 0.08)


func _break_wall(cell: Vector2i) -> void:
	for c in crates.keys():
		if _ch(c.x, c.y) == "b" and Vector2(c - cell).length() < 6.0:
			crates.erase(c)
			opened[c] = true
			_spawn_sparks((Vector2(c) + Vector2(0.5, 0.5)) * C, 12, Color(0.75, 0.62, 0.60), 300.0)
	hitstop_timer = maxf(hitstop_timer, 0.08)
	arena_shake = maxf(arena_shake, 9.0)
	_play_sfx("panel_slam", -2.0, 0.9)


func _spike_hit(msg: String = "") -> void:
	if respawn_at != Vector2.INF:
		return
	p_hp -= 1
	arena_shake = 10.0
	_play_sfx("clash_metal", 0.0, 0.8)
	_spawn_sparks(p_pos + Vector2(0, -50), 24, Color(1.0, 0.35, 0.45), 320.0)
	if not msg.is_empty():
		_spawn_float_text(p_pos + Vector2(0, -118), msg, Color(1.0, 0.38, 0.44))
	_begin_respawn(p_hp <= 0)


func _damage_player(from_x: float, msg: String = "") -> void:
	if respawn_at != Vector2.INF or hazard_grace > 0.0:
		return
	super(from_x, msg)
	if game_over == "defeat":
		game_over = ""
		_begin_respawn(true)


func _begin_respawn(to_check: bool) -> void:
	respawn_full = to_check
	respawn_at = check_pos if to_check else safe_pos
	fade_goal = 1.0
	p_state = "hurt"
	p_state_t = 0.0


func _finish_respawn() -> void:
	p_pos = respawn_at
	p_vel = Vector2.ZERO
	p_recoil = 0.0
	p_state = "idle"
	p_state_t = 0.0
	p_on_ground = true
	p_charging_btn = false
	p_charge_hold = 0.0
	p_buf_t = 0.0
	p_invuln_timer = 1.0
	hazard_grace = 0.5
	ride = {}
	bolts.clear()
	if respawn_full:
		p_hp = _max_hp()
		deaths += 1
		_restore_tiles()
	respawn_at = Vector2.INF
	fade_goal = 0.0
	in_water = false
	_enter_room(_room_at(p_pos - Vector2(0, 50)))


func _gate_obj() -> Dictionary:
	for o in objs:
		if o["k"] == "gate":
			return o
	return {}


func _try_gate() -> void:
	var g: Dictionary = _gate_obj()
	if leaving or absf(p_pos.x - g["pos"].x) > 80.0 or absf(p_pos.y - g["pos"].y) > 20.0:
		return
	if not has_key:
		_spawn_float_text(p_pos + Vector2(0, -130), "鎖住了，需要鑰匙", Color(1.0, 0.55, 0.50))
		_play_sfx("guard_clink", -3.0, 0.6)
		return
	leaving = true
	fade_goal = 1.0
	_play_sfx("sf6_di_brush", -2.0, 0.9)


func _update_prompt() -> void:
	hud_prompt_lbl.text = area_name if area_t > 0.0 else ""
	hud_prompt_lbl.modulate.a = clampf(area_t * 2.0, 0.0, 1.0)
	var txt: String = ""
	var best: float = 200.0
	for o in objs:
		if int(o["room"]) != room:
			continue
		if o["k"] == "sign":
			var d: float = p_pos.distance_to(o["pos"])
			if d < best:
				best = d
				txt = str(o["text"])
		elif o["k"] == "gate" and absf(p_pos.x - o["pos"].x) < 90.0 and absf(p_pos.y - o["pos"].y) < 20.0:
			txt = "按 [E] 進入大劇院" if has_key else "大門鎖住了，需要大劇院鑰匙"
			best = 0.0
	hud_sub_prompt_lbl.text = txt


# ==============================================================================
# 鏡頭與畫面
# ==============================================================================

func _cam_target() -> Vector2:
	var y_look: float = 0.0
	if p_on_ground and Input.is_key_pressed(KEY_S):
		y_look = 130.0
	var t := Vector2(p_pos.x + look - VIEW_W * 0.5, p_pos.y - 80.0 + y_look - VIEW_H * 0.56)
	var rc: Rect2 = rooms[room]["rect"] # 鏡頭鎖在房間裡
	return Vector2(clampf(t.x, rc.position.x + 8.0, rc.end.x - VIEW_W - 8.0), clampf(t.y, rc.position.y, rc.end.y - VIEW_H))


func _snap_camera() -> void:
	look = 0.0
	cam = _cam_target()


func _step_camera(dt: float) -> void:
	look = move_toward(look, float(p_facing) * 130.0, 260.0 * dt)
	var t: Vector2 = _cam_target()
	cam.x = lerpf(cam.x, t.x, 1.0 - exp(-8.0 * dt))
	cam.y = lerpf(cam.y, t.y, 1.0 - exp(-(6.0 if p_vel.y < 600.0 else 13.0) * dt))


func _update_visuals() -> void:
	super()
	sw_spr.visible = false
	if p_wall_dir != 0 and p_state == "jump" and p_vel.y > 0.0 and p_flip_t <= 0.0:
		_apply_anchored_sprite(stelle_spr, "stelle_jump", p_pos, -p_wall_dir, false, 1.12)
	world_2d.position += -cam.round()
	vfx_renderer.position = world_2d.position
	var ry: float = cam.y - rooms[room]["rect"].position.y
	bg_rect.position = Vector2(-70.0 - cam.x * 0.004, -50.0 - ry * 0.02 + 24.0)
	for i in range(sky.size()):
		var f: float = 0.14 if i == 0 else 0.30
		var tile: float = 480.0 * sky[i].scale.x
		sky[i].position = Vector2(-fposmod(cam.x * f, tile), (420.0 if i == 0 else 560.0) - ry * f * 0.4)
	fade_rect.color.a = fade


func _draw_deco(n: Node2D) -> void:
	for r in rooms:
		for d in r["src"]["deco"]:
			_draw_one_deco(n, d, Vector2(r["ox"], r["oy"]))


func _draw_one_deco(n: Node2D, d: Array, off: Vector2) -> void:
		if d[0] == "fall":
			return
		var t: Texture2D = tex[d[0]]
		var sz: Vector2 = t.get_size() * 2.0
		var at := Vector2((float(d[1]) + off.x) * C - sz.x * 0.5, (float(d[2]) + off.y) * C - sz.y)
		n.draw_texture_rect(t, Rect2(at, sz), false, Color(1, 1, 1) if d[0] != "window" else Color(0.85, 0.82, 0.80))
		if bool(d[3]):
			var warm: bool = d[0] in ["lamp", "window"]
			var c := at + sz * Vector2(0.5, 0.22 if d[0] == "lamp" else 0.5)
			var rad: float = 190.0 if warm else 130.0
			n.draw_texture_rect(glow_tex, Rect2(c - Vector2(rad, rad), Vector2(rad, rad) * 2.0), false, Color(1.0, 0.74, 0.36, 0.20) if warm else Color(0.30, 0.95, 0.90, 0.16))


func _draw_prop(nm: String, at: Vector2, sc := Vector2(2, 2), rot: float = 0.0, col := Color.WHITE, center: bool = false) -> void:
	var t: Texture2D = tex[nm]
	var sz: Vector2 = t.get_size()
	stage_draw.draw_set_transform(at, rot, sc)
	stage_draw.draw_texture(t, -sz * 0.5 if center else Vector2(-sz.x * 0.5, -sz.y), col)
	stage_draw.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _on_screen(at: Vector2, pad: float = 320.0) -> bool:
	return at.x > cam.x - pad and at.x < cam.x + VIEW_W + pad and at.y > cam.y - pad and at.y < cam.y + VIEW_H + pad


func _draw_stage() -> void:
	_draw_tiles_fx()
	for o in objs:
		if int(o["room"]) != room:
			continue
		var pos: Vector2 = o.get("pos", Vector2.ZERO)
		if o["k"] == "crush":
			pos = Vector2(float(o["x"]), float(o["y0"])) * C
		if not _on_screen(pos, 500.0):
			continue
		match str(o["k"]):
			"gate":
				_draw_prop("gate1" if has_key else "gate0", pos)
				if has_key:
					stage_draw.draw_texture_rect(glow_tex, Rect2(pos + Vector2(-190, -320), Vector2(380, 380)), false, Color(0.60, 0.45, 1.0, 0.30 + 0.10 * sin(sim_time * 4.0)))
			"check":
				_draw_prop("check1" if check_pos == pos else "check0", pos)
				if check_pos == pos:
					stage_draw.draw_texture_rect(glow_tex, Rect2(pos + Vector2(-110, -220), Vector2(220, 220)), false, Color(0.30, 1.0, 0.90, 0.28))
			"key":
				if not has_key:
					var k: Vector2 = pos + Vector2(0, -24 + sin(sim_time * 3.0) * 7.0)
					stage_draw.draw_texture_rect(glow_tex, Rect2(k + Vector2(-80, -104), Vector2(160, 160)), false, Color(1.0, 0.85, 0.40, 0.45))
					_draw_prop("key", k)
			"item":
				if not o.has("got"):
					var k: Vector2 = pos + Vector2(0, -44 + sin(sim_time * 3.0) * 6.0)
					stage_draw.draw_texture_rect(glow_tex, Rect2(k + Vector2(-95, -95), Vector2(190, 190)), false, Color(0.40, 1.0, 0.90, 0.45))
					_draw_prop("it_" + str(o["item"]), k, Vector2(2, 2), 0.0, Color.WHITE, true)
			"plate":
				_draw_prop("plate1" if gate_t > GATE_OPEN_TIME - 0.05 else "plate0", pos)
			"wisp":
				if float(o["dead"]) <= 0.0:
					stage_draw.draw_texture_rect(glow_tex, Rect2(pos - Vector2(70, 70), Vector2(140, 140)), false, Color(0.45, 0.70, 1.0, 0.30))
					_draw_prop("wisp%d" % (int(sim_time * 4.0) % 2), pos, Vector2(2, 2), 0.0, Color.WHITE, true)
			"gear":
				if float(o["dead"]) <= 0.0:
					var gc: Vector2 = pos + Vector2(sin(sim_time * 80.0) * 3.0 if float(o["hurt"]) > 0.0 else 0.0, -29)
					var gcol: Color = Color(2, 2, 2) if float(o["hurt"]) > 0.17 else Color.WHITE
					_draw_prop("gear", gc, Vector2(1.8, 1.8), float(o.get("roll", 0.0)), gcol, true)
					_draw_prop("gear_eye", gc, Vector2(2.0 * float(o["dir"]), 2.0), 0.0, gcol, true)
			"mover":
				var a := Vector2(float(o["path"][0][0]), float(o["path"][0][1])) * C + Vector2(0, 10)
				var b := Vector2(float(o["path"][1][0]), float(o["path"][1][1])) * C + Vector2(0, 10)
				_draw_rail(a, b, Color(0.30, 0.78, 0.76, 0.45))
				_draw_prop("mover", pos + Vector2(0, 32))
			"saw":
				var a := Vector2(float(o["path"][0][0]), float(o["path"][0][1])) * C + Vector2(0, -6)
				var b := Vector2(float(o["path"][1][0]), float(o["path"][1][1])) * C + Vector2(0, -6)
				_draw_rail(a, b, Color(0.65, 0.50, 0.28, 0.75))
				_draw_prop("saw", pos + Vector2(0, -6), Vector2(1.7, 1.7), sim_time * 13.0, Color.WHITE, true)
			"bob":
				var pv := Vector2(float(o["pivot"][0]), float(o["pivot"][1])) * C
				var n: int = int(pv.distance_to(pos) / 16.0)
				for i in range(n):
					var q: Vector2 = pv.lerp(pos, float(i) / float(n))
					stage_draw.draw_rect(Rect2(q - Vector2(4, 4), Vector2(8, 8)), Color(0.78, 0.60, 0.30) if i % 2 else Color(0.42, 0.28, 0.14))
				stage_draw.draw_rect(Rect2(pv - Vector2(16, 10), Vector2(32, 16)), Color(0.55, 0.40, 0.20))
				_draw_prop("bob", pos, Vector2(1.7, 1.7), -float(o.get("ang", 0.0)), Color.WHITE, true)
			"rotor":
				var c: Vector2 = pos
				stage_draw.draw_rect(Rect2(c - Vector2(14, 14), Vector2(28, 28)), Color(0.42, 0.28, 0.14))
				stage_draw.draw_rect(Rect2(c - Vector2(8, 8), Vector2(16, 16)), Color(0.92, 0.80, 0.48))
				for p in _rotor_points(o):
					_draw_prop("orb", p, Vector2(1.9, 1.9), sim_time * 5.0, Color.WHITE, true)
			"turret":
				if float(o.get("dead", 0.0)) > 0.0:
					_draw_prop("turret", pos, Vector2(2.0 * -float(o["dir"]) * -1.0, 1.5), 0.12, Color(0.40, 0.38, 0.45))
				else:
					var warn: bool = float(o["t"]) > float(o["period"]) - 0.45 and int(sim_time * 18.0) % 2 == 0
					_draw_prop("turret", pos, Vector2(2.0 if int(o["dir"]) < 0 else -2.0, 2.0), 0.0, Color(1.6, 1.1, 1.0) if warn else Color.WHITE)
			"spring":
				_draw_prop("spring0" if o.has("hit") and float(o["t"]) < 0.18 else "spring1", pos)
			"crush":
				if o.get("pos_y") != null:
					var top: float = float(o["y0"]) * C - 260.0
					var yy: float = float(o["pos_y"])
					stage_draw.draw_rect(Rect2(float(o["x"]) * C - 10.0, top, 20.0, yy - 110.0 - top), Color(0.36, 0.26, 0.20))
					stage_draw.draw_rect(Rect2(float(o["x"]) * C - 4.0, top, 6.0, yy - 110.0 - top), Color(0.76, 0.58, 0.30))
					_draw_prop("crusher", Vector2(float(o["x"]) * C, yy))
			"sign":
				stage_draw.draw_rect(Rect2(pos + Vector2(-3, -46), Vector2(6, 46)), Color(0.36, 0.25, 0.16))
				stage_draw.draw_rect(Rect2(pos + Vector2(-26, -78), Vector2(52, 34)), Color(0.08, 0.14, 0.22))
				stage_draw.draw_rect(Rect2(pos + Vector2(-26, -78), Vector2(52, 34)), Color(0.76, 0.58, 0.30), false, 3.0)
				for i in range(3):
					stage_draw.draw_rect(Rect2(pos + Vector2(-18, -70 + 8 * i), Vector2(36 - 8 * (i % 2), 3)), Color(0.35, 0.90, 0.86))
	for cell in crates.keys():
		_draw_prop({"b": "cracked", "k": "hatch"}.get(_ch(cell.x, cell.y), "crate"), (Vector2(cell) + Vector2(0.5, 1.0)) * C)
	for cell in crumbles.keys():
		var c: Dictionary = crumbles[cell]
		var at: Vector2 = Vector2(cell) * C
		if float(c["gone"]) > 0.35:
			continue
		var jig: float = sin(sim_time * 90.0) * 2.5 if float(c["t"]) >= 0.0 else 0.0
		stage_draw.draw_texture_rect_region(tex["tiles"], Rect2(at + Vector2(jig, 0), Vector2(C, C)), Rect2(96, 48, 24, 24), Color(1, 1, 1, 0.45 if float(c["gone"]) > 0.0 else 1.0))
	for b in bolts:
		_draw_prop("bolt", b["pos"], Vector2(2.0 if b["vel"].x < 0.0 else -2.0, 2.0), 0.0, Color(1.0, 0.95, 0.55) if bool(b["back"]) else Color.WHITE, true)
	# 玩家影子與殘影
	var fy: float = _floor_below(p_pos)
	if fy - p_pos.y < 380.0:
		stage_draw.draw_set_transform(Vector2(p_pos.x, fy + 1.0), 0.0, Vector2(1.0, 0.20))
		stage_draw.draw_circle(Vector2.ZERO, lerpf(32.0, 14.0, clampf((fy - p_pos.y) / 380.0, 0.0, 1.0)), Color(0, 0, 0, 0.40))
		stage_draw.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	for g in afterimages:
		var key: String = str(g["key"])
		var t: Texture2D = sprites.get(key, null)
		if t == null:
			continue
		var col: Color = g["col"]
		col.a *= clampf(1.0 - float(g["t"]) / float(g["dur"]), 0.0, 1.0)
		var a: Dictionary = sprite_anchors.get(key, {})
		stage_draw.draw_set_transform(g["pos"], 0.0, Vector2(float(g["sc"]) * float(g["facing"]), float(g["sc"])))
		stage_draw.draw_texture(t, Vector2(-float(a.get("ax", t.get_width() * 0.5)), -float(a.get("ay", t.get_height()))), col)
	stage_draw.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


# 會變動的地磚：水面、瀑布、紅色封鎖、閘門
func _draw_tiles_fx() -> void:
	var x0: int = int(floor(cam.x / C)) - 1
	var y0: int = int(floor(cam.y / C)) - 1
	for x in range(x0, x0 + 30):
		for y in range(y0, y0 + 18):
			var c: String = _ch(x, y)
			var at := Vector2(x, y) * C
			if c == "~":
				var top: bool = _ch(x, y - 1) != "~"
				stage_draw.draw_rect(Rect2(at + Vector2(0, 8 if top else 0), Vector2(C, C - (8 if top else 0))), Color(0.10, 0.46, 0.62, 0.50))
				if top:
					for i in range(8):
						var w: float = sin(sim_time * 2.6 + float(x * 8 + i) * 0.55) * 2.5
						stage_draw.draw_rect(Rect2(at + Vector2(i * 6, 6 + roundf(w)), Vector2(6, 4)), Color(0.72, 1.0, 0.98, 0.9))
				elif (x * 7 + y * 3) % 5 == 0:
					stage_draw.draw_rect(Rect2(at + Vector2(20, 40.0 - fposmod(sim_time * 22.0 + float(x * 13), 40.0)), Vector2(4, 4)), Color(0.72, 1.0, 0.98, 0.55))
			elif c == "R" and _ch(x, y - 1) != "R" and not has_key:
				stage_draw.draw_texture_rect(tex["redbar"], Rect2(at, Vector2(C, C * 4.0)), false, Color(1, 1, 1, 0.80 + 0.2 * sin(sim_time * 5.0)))
			elif c == "G" and _ch(x, y - 1) != "G":
				var up: float = clampf(gate_t / 0.35, 0.0, 1.0)
				var h: float = C * 4.0 * (1.0 - up) + 10.0
				stage_draw.draw_texture_rect_region(tex["shutter"], Rect2(at, Vector2(C, h)), Rect2(0, 96.0 - h * 0.5, 24, h * 0.5))
	for d in rooms[room]["src"]["deco"]:
		if d[0] != "fall":
			continue
		var top := Vector2(float(d[1]) + float(rooms[room]["ox"]), float(rooms[room]["oy"])) * C
		var bot: float = (float(d[2]) + float(rooms[room]["oy"])) * C + 8.0
		stage_draw.draw_rect(Rect2(top.x - 26.0, top.y, 52.0, bot - top.y), Color(0.30, 0.78, 0.92, 0.28))
		for i in range(26):
			var fx: float = float((i * 37) % 48) - 24.0
			var fy: float = fposmod(sim_time * (420.0 + float(i % 5) * 60.0) + float(i * 97), bot - top.y)
			stage_draw.draw_rect(Rect2(top.x + fx, top.y + fy, 4.0, minf(34.0, bot - top.y - fy)), Color(0.80, 1.0, 1.0, 0.55))


func _draw_rail(a: Vector2, b: Vector2, col: Color) -> void:
	var n: int = maxi(1, int(a.distance_to(b) / 14.0))
	for i in range(n + 1):
		var p: Vector2 = a.lerp(b, float(i) / float(n))
		stage_draw.draw_rect(Rect2(p - Vector2(3, 3), Vector2(6, 6)), col)


func _draw_combat_hud() -> void:
	var font := ThemeDB.fallback_font
	for i in range(_max_hp()):
		var cx: float = 42.0 + float(i) * 44.0
		var cy: float = 40.0
		var filled: bool = i < p_hp
		var hex := PackedVector2Array([Vector2(cx - 16, cy), Vector2(cx - 8, cy - 13), Vector2(cx + 8, cy - 13), Vector2(cx + 16, cy), Vector2(cx + 8, cy + 13), Vector2(cx - 8, cy + 13)])
		hud_draw.draw_colored_polygon(hex, Color(0.98, 0.78, 0.22) if filled else Color(0.14, 0.14, 0.24, 0.85))
		hex.append(hex[0])
		hud_draw.draw_polyline(hex, Color(1.0, 0.96, 0.72) if filled else Color(0.45, 0.46, 0.62), 2.0)
	var ix: float = 24.0
	for a in [["it_djump", has_djump], ["it_wjump", has_wjump], ["key", has_key]]:
		if a[1]:
			hud_draw.draw_texture_rect(tex[a[0]], Rect2(ix, 62, 36, 36), false)
			ix += 44.0
	# 小地圖：走過的房間才會顯示
	var o := Vector2(VIEW_W - 14.0 * 17.0 - 22.0, 20.0)
	hud_draw.draw_rect(Rect2(o - Vector2(6, 6), Vector2(14.0 * 17.0 + 12.0, 6.0 * 11.0 + 12.0)), Color(0.05, 0.05, 0.12, 0.55))
	for i in visited.keys():
		var c: Array = rooms[i]["cell"]
		var r := Rect2(o + Vector2(float(c[0]) * 17.0, float(c[1]) * 11.0), Vector2(float(c[2]) * 17.0, float(c[3]) * 11.0))
		hud_draw.draw_rect(r, Color(0.36, 0.30, 0.62, 0.95))
		hud_draw.draw_rect(r, Color(0.86, 0.78, 0.98), false, 1.0)
		for ob in objs:
			if int(ob["room"]) == i and (ob["k"] in ["check", "gate"] or (ob["k"] in ["item", "key"] and not ob.has("got") and not (ob["k"] == "key" and has_key))):
				var q: Vector2 = o + ob["pos"] / C / Vector2(27, 15) * Vector2(17, 11) - Vector2(0, 4)
				hud_draw.draw_rect(Rect2(q - Vector2(2, 2), Vector2(4, 4)), {"check": Color(0.35, 1.0, 0.75), "gate": Color(0.75, 0.50, 1.0)}.get(ob["k"], Color(1.0, 0.85, 0.35)))
	if int(sim_time * 4.0) % 2 == 0:
		hud_draw.draw_rect(Rect2(o + p_pos / C / Vector2(27, 15) * Vector2(17, 11) - Vector2(3, 6), Vector2(6, 6)), Color.WHITE)
	hud_draw.draw_string(font, Vector2(24, 704), "[A/D] 移動　[空白] 跳　[S+跳] 下平台　[Shift] 翻滾　[J] 攻擊　[E] 進門　[R] 重來　[F12] 直接到 Boss", HORIZONTAL_ALIGNMENT_LEFT, -1, 13, Color(0.85, 0.88, 0.98, 0.75))

extends Node2D

# Honkai: Star Rail MUGEN-Grade Pixel-Art Parry Prototype (Godot 4.7)
# Player: 開拓者(女版 / Stelle) + 球棒 (3-head Q-chibi 20+ frame MUGEN sprites -> 7-head 4-frame 3D Close-Up)
# Boss:   銀狼 (原版 Silver Wolf, 3-head Q-chibi 20+ frame MUGEN sprites -> 7-head 4-frame 3D Close-Up)
# Stage:  匹諾康尼主城區面向大劇院入口 (AI pixel art + soft blur + Penacony Art-Deco floor + 2 platforms)
# Audio:  Pure Zenless Zone Zero (ZZZ_RedFlash_Indicator + ZZZ_DefensiveAssist_HeavyParry / LightParry)
# Modes:  [Tab] 真正遊玩 / 一鍵演示   [1/2/3] A純絕區零 / B SF6潑墨 / C SF6+絕區零
# Quick Boss Tests: [F1]平砍(含二連)  [F2]特攻1一排光束  [F3]特攻2繞背彈反  [F4]特攻3光炮砸3方塊

const BgSoftBlurShader = preload("res://shaders/bg_soft_blur.gdshader")
const ComicPanelSliceShader = preload("res://shaders/comic_panel_slice.gdshader")
const HsrCloseupRig = preload("res://scripts/hsr_closeup_rig.gd")
const ParryVfxRenderer = preload("res://scripts/parry_vfx_renderer.gd")
const T = preload("res://scripts/combat_tuning.gd")
const BossBrain = preload("res://scripts/boss_brain.gd")
const Combos = preload("res://scripts/boss_combos.gd")

const VIEW_W: float = 1280.0
const VIEW_H: float = 720.0
const HUD_H: float = 52.0
const ARENA_H: float = VIEW_H - HUD_H
const GROUND_Y: float = 612.0

# 出招提示的顏色：金 = 同時揮棒可拚刀，紅 = 繞背斬 (抓準進特寫)，藍 = 擋不住、要閃避
const GLINT_GOLD: int = 0
const GLINT_RED: int = 1
const GLINT_BLUE: int = 2

# 2 Penacony jump-through Art-Deco balconies (台子)
const PLATFORMS: Array[Rect2] = [
	Rect2(175.0, 456.0, 220.0, 18.0),
	Rect2(885.0, 456.0, 220.0, 18.0),
]

const VARIANT_LABELS: Array[String] = [
	"A  絕區零語言",
	"B  SF6 彩帶潑墨·同色框",
	"C  彩帶環繞·對比色框",
]

const PHASE_PILLS: Array[Dictionary] = [
	{"id": "combo", "label": "三段連招"},
	{"id": "charge", "label": "蓄力重擊"},
	{"id": "roll", "label": "翻滾無敵"},
	{"id": "guard", "label": "拚刀招架"},
	{"id": "closeup", "label": "特寫"},
	{"id": "followup", "label": "追加一分為二"},
	{"id": "execute", "label": "處決"},
]

# MUGEN-style 60fps tick frame tables: [sprite_key, ticks_at_60fps]
const STELLE_ANIMS: Dictionary = {
	"run": [["stelle_run_0", 4], ["stelle_run_1", 4], ["stelle_run_2", 4], ["stelle_run_3", 4]],
	"roll": [["stelle_roll_0", 4], ["stelle_roll_1", 4], ["stelle_roll_2", 5], ["stelle_roll_3", 4]],
	"charge_hold": [["stelle_charge", 6], ["stelle_charge_1", 6]],
	"execute": [["stelle_atk_1", 5], ["stelle_atk_2", 5], ["stelle_charge_1", 6], ["stelle_atk_3", 17]],
}

const SW_ANIMS: Dictionary = {
	"idle": [["sw_idle_0", 18], ["sw_idle_1", 18]],
	"stagger": [["sw_hit_0", 6], ["sw_stagger_1", 24]],
	"broken": [["sw_break_0", 14], ["sw_broken_1", 60]],
}

# Loaded textures, anchors & SFX (100% PCK-safe!)
var sprites: Dictionary = {}
var sprite_anchors: Dictionary = {}
var sfx_streams: Dictionary = {}
var sfx_players: Array[AudioStreamPlayer] = []
var sfx_cursor: int = 0

# Global mode state
var variant_mode: int = 2 # Default C (SF6+ZZZ Hybrid)
var auto_demo: bool = false # Default playable! Click [一鍵演示] or press [Tab] anytime
var paused: bool = false
var game_over: String = "" # "", "victory", "defeat"
var game_over_t: float = 0.0
var sim_time: float = 0.0
var hitstop_timer: float = 0.0
var arena_shake: float = 0.0
var engage_idle_timer: float = 0.0 # Passive play timer (>4.5s -> Boss posture recovers!)

# Player (Stelle) state
var p_pos := Vector2(360.0, GROUND_Y)
var p_vel := Vector2.ZERO
var p_facing: int = 1
var p_on_ground: bool = true
var p_drop_through: float = 0.0
var p_hp: int = 3
const P_MAX_HP: int = 3

var p_state: String = "idle" # idle, run, jump, roll, attack, charge, hurt, execute
var p_state_t: float = 0.0
var p_state_dur: float = 0.3
var p_combo_step: int = 0 # 1 = Hit1 Horizontal, 2 = Hit2 Uppercut, 3 = Hit3 Home-Run Slam, 4 = Air Bat
var p_combo_buf: bool = false # MUGEN-style buffered next combo input!
var p_combo_reset_t: float = 0.0
var p_attack_is_charged: bool = false
var p_attack_hit_boss: bool = false
var p_charge_hold: float = 0.0
var p_charging_btn: bool = false
const CHARGE_THRESHOLD: float = T.CHARGE_TIME

var p_invuln_timer: float = 0.0
var p_roll_cd: float = 0.0 # Strict 0.50s gap between rolls!
const ROLL_COOLDOWN: float = T.ROLL_GAP
var p_roll_perfect_done: bool = false
var p_clash_t: float = 0.0 # 剛拚過刀 (介面提示用)
var p_atk_sprite: String = "stelle_atk_1"
var p_last_swing_t: float = INF # 距離上一棒開始過了多久
var p_last_swing_vs: int = -1 # 上一棒是對著她的哪一次出招
var p_swing_fresh: bool = true # 這一棒是看準揮的，不是亂揮
var p_coyote: float = 0.0
var p_air_jumps: int = 1 # 剩餘的空中跳躍次數
var p_flip_t: float = 0.0 # 二段跳翻身動畫
var p_wall_dir: int = 0 # 貼著哪一側的牆 (-1 左 / 1 右)，由地形碰撞設定
var p_last_wall: int = 0 # 上一次蹬的是哪面牆
var p_wall_lock: float = 0.0 # 反跳後短暫鎖住方向，才不會黏回牆上
var p_jump_held: bool = false
var p_buf_action: String = "" # 預先輸入：jump / roll / attack / charged
var p_buf_t: float = 0.0
var p_atk: Dictionary = {}
var p_atk_id: int = 0
var p_recoil: float = 0.0
var p_charge_only: bool = false # 用 [U] 蓄力時不先揮一棒
var p_last_stand_y: float = GROUND_Y
var slowmo_t: float = 0.0
var pending_victory: bool = false
var p_hurt_roll_window: float = 0.0 # Allows rolling out of hitstun ("被打中翻滾")!
var p_ghost_cd: float = 0.0
var p_cur_sprite_key: String = "stelle_idle"

# Boss (Original Silver Wolf) state
var b_pos := Vector2(920.0, GROUND_Y)
var b_vel := Vector2.ZERO
var b_facing: int = -1
var b_nodes: int = 2 # 2 Execution cells (2格)
const B_MAX_NODES: int = 2
var b_phase: int = 1 # Phase 1 (2 nodes) -> Phase 2 Overclock (1 node left!)
var b_posture: float = 0.0 # 0..100 Sekiro-style Posture/Stagger bar!
var b_posture_recovering: bool = false

var b_state: String = "idle" # idle, dash, approach, backstep, slash, sp1_beams, sp2_blink, sp3_cubes, recover, stagger, broken, executed
var b_state_t: float = 0.0
var b_state_dur: float = 0.8
var b_ai_cd: float = 0.72
var b_brain := BossBrain.new()
var b_floor_y: float = GROUND_Y # 繞背時可能站上台子
var b_attack_kind: String = ""
var b_chain: int = 0 # 這次進攻已經派生幾次
var b_pattern: String = "one" # 目前的平砍型態
var b_want_pattern: String = "" # 追上玩家後要用的型態
var b_next: String = "" # 已決定的下一招
var b_result: String = "miss" # 這招的結果
var b_blink_delay: float = 0.5
var b_wave_count: int = 1 # 這次要放幾道劍氣
var b_wave_fired: int = 0
var b_wave_next_t: float = 0.0
var b_wave_hop: bool = false
var b_wave_last_t: float = 0.0
var b_route: Array[String] = [] # 派生路線 (F5 顯示)
var show_route: bool = false
var b_strikes: Array[float] = [] # 這一輪平砍每一刀的時間點
var b_strike_i: int = 0
var b_glint_i: int = -1
var b_swing_i: int = -1
var b_clash_streak: int = 0
var b_deflect_t: float = 0.0
var b_attack_id: int = 0
var b_leap_from := Vector2.ZERO
var b_leap_to := Vector2.INF
var b_beam_waves: int = 0
var b_pressure_t: float = 0.0
var b_glint_t: float = -1.0 # 出招前的刀光提示
var b_rot: float = 0.0
var b_glint_kind: int = GLINT_GOLD
var b_hit_done: bool = false
var b_telegraph_played: bool = false
var b_blink_done: bool = false
var b_beams_spawned: bool = false
var b_cubes_spawned: int = 0
var b_next_cube_t: float = 0.0
var b_ghost_cd: float = 0.0
var b_pressure_hits: int = 0
var b_cur_sprite_key: String = "sw_idle_0"

# Active Arena Hazards, MUGEN Afterimages & Particles
var active_beams: Array = []
var active_cubes: Array = []
var active_waves: Array = []
var b_drones: Array = [] # 浮游炮
var afterimages: Array = [] # [{tex_key, pos, facing, art_left, scale, col, t, dur}]
var particles: Array = []
var slash_arcs: Array = []
var floating_texts: Array = []

# Comic-Panel Close-Up State (Special 2 Perfect Parry -> Optional Player Follow-Up!)
var closeup_active: bool = false
var closeup_stage: String = "" # "parry_hold", "followup"
var closeup_t: float = 0.0
var closeup_seq: int = 0
var closeup_followup_chosen: bool = false
var closeup_slice_applied: bool = false

# Demo AI timers
var demo_ai_followup_delay: float = 0.48
var demo_ai_combo_cd: float = 0.0
var demo_ai_clash_lead: float = 0.08
var demo_ai_jump_beam_toggle: bool = false

# Verification CLI capture support
var verify_out_dir: String = ""
var verify_frames: int = 0
var verify_stride: int = 1
var verify_idx: int = 0
var verify_warmup: int = 3
var verify_pending: bool = false

# Scene Nodes
var bg_rect: TextureRect
var bg_mat: ShaderMaterial
var world_2d: Node2D
var stage_draw: Node2D
var stelle_spr: Sprite2D
var sw_spr: Sprite2D
var fx_2d_draw: Node2D

var overlay_layer: CanvasLayer
var dim_rect: ColorRect
var closeup_rig: SubViewport
var panel_rect: ColorRect
var panel_mat: ShaderMaterial
var vfx_renderer: Node2D

var hud_layer: CanvasLayer
var hud_variant_lbl: Label
var hud_controls_lbl: Label
var hud_prompt_lbl: Label
var hud_sub_prompt_lbl: Label
var hud_btn_play: Button
var hud_btn_demo: Button
var hud_btn_variants: Array[Button] = []
var hud_pill_panels: Dictionary = {}
var hud_pill_labels: Dictionary = {}
var hud_draw: Node2D


func _ready() -> void:
	_parse_cli()
	_load_assets()
	_build_scene()
	_set_variant(variant_mode)
	_set_auto_demo(auto_demo)
	_reset_match()
	if not verify_out_dir.is_empty():
		RenderingServer.frame_post_draw.connect(_on_verify_frame)


func _exit_tree() -> void:
	if not verify_out_dir.is_empty() and RenderingServer.frame_post_draw.is_connected(_on_verify_frame):
		RenderingServer.frame_post_draw.disconnect(_on_verify_frame)


func _parse_cli() -> void:
	var args: PackedStringArray = OS.get_cmdline_args()
	args.append_array(OS.get_cmdline_user_args())
	for a in args:
		if a == "--demo":
			auto_demo = true
		elif a == "--play":
			auto_demo = false
		elif a.begins_with("--variant="):
			var v: String = a.substr("--variant=".length()).to_upper()
			variant_mode = 0 if v == "A" else (1 if v == "B" else 2)
		elif a.begins_with("--verify-out="):
			verify_out_dir = a.substr("--verify-out=".length())
			auto_demo = true
		elif a.begins_with("--verify-frames="):
			verify_frames = maxi(30, int(a.substr("--verify-frames=".length())))
		elif a.begins_with("--verify-stride="):
			verify_stride = maxi(1, int(a.substr("--verify-stride=".length())))
	if not verify_out_dir.is_empty():
		DirAccess.make_dir_recursive_absolute(verify_out_dir)
		if verify_frames <= 0:
			verify_frames = 360


func _load_tex_pck_safe(res_path: String) -> Texture2D:
	if FileAccess.file_exists(res_path):
		var bytes: PackedByteArray = FileAccess.get_file_as_bytes(res_path)
		if not bytes.is_empty():
			var img := Image.new()
			if img.load_png_from_buffer(bytes) == OK and not img.is_empty():
				return ImageTexture.create_from_image(img)
	if ResourceLoader.exists(res_path):
		return load(res_path)
	return null


func _load_wav_pck_safe(res_path: String) -> AudioStream:
	if FileAccess.file_exists(res_path):
		var bytes: PackedByteArray = FileAccess.get_file_as_bytes(res_path)
		if not bytes.is_empty():
			var s := AudioStreamWAV.load_from_buffer(bytes)
			if s != null:
				return s
	if ResourceLoader.exists(res_path):
		return load(res_path)
	return null


func _load_assets() -> void:
	# 1. Load MUGEN Sprite Anchor Metadata (PCK-safe!)
	var anchor_res: String = "res://assets/sprites/sprite_anchors.json"
	if FileAccess.file_exists(anchor_res):
		var txt: String = FileAccess.get_file_as_string(anchor_res)
		var parsed: Variant = JSON.parse_string(txt)
		if parsed is Dictionary:
			sprite_anchors = parsed

	# 2. Load ALL 57 Pixel Art Textures (Background + Chibi Multi-Frame + 4-Frame 7-Head Close-Ups!)
	var tex_names: Array[String] = [
		"penacony_bg",
		# Stelle Chibi Multi-Frame (19 frames)
		"stelle_idle", "stelle_jump", "stelle_charge", "stelle_guard", "stelle_attack", "stelle_run",
		"stelle_run_0", "stelle_run_1", "stelle_run_2", "stelle_run_3",
		"stelle_roll_0", "stelle_roll_1", "stelle_roll_2", "stelle_roll_3",
		"stelle_atk_windup", "stelle_atk_1", "stelle_atk_2", "stelle_atk_3",
		"stelle_hurt_0", "stelle_charge_1", "stelle_air_atk", "stelle_guard_1",
		# Silver Wolf Chibi Multi-Frame (20 frames)
		"sw_idle", "sw_slash", "sw_blink", "sw_cannon", "sw_stagger", "sw_broken",
		"sw_idle_0", "sw_idle_1", "sw_dash_0", "sw_backstep_0",
		"sw_slash_windup", "sw_slash_1", "sw_slash_2", "sw_slash_rec",
		"sw_blink_0", "sw_blink_1", "sw_cannon_aim", "sw_cannon_fire",
		"sw_hit_0", "sw_stagger_1", "sw_break_0", "sw_broken_1", "sw_slide_0", "sw_slide_1", "ult_hand",
		# 7-Head Anime Close-Up 4-Frame Sequences (8 frames + fallbacks)
		"stelle_cu_0", "stelle_cu_1", "stelle_cu_2", "stelle_cu_3",
		"sw_cu_0", "sw_cu_1", "sw_cu_2", "sw_cu_3",
		"stelle_cu_parry", "stelle_cu_counter", "sw_cu_slash", "sw_cu_recoil",
	]
	for nm in tex_names:
		var t: Texture2D = _load_tex_pck_safe("res://assets/sprites/%s.png" % nm)
		if t != null:
			sprites[nm] = t

	# 3. Load Pure ZZZ Audio SFX
	var sfx_names: Array[String] = [
		"slash_light", "guard_clink", "clash_metal", "zzz_telegraph_flash",
		"panel_slam", "zzz_parry_clang", "zzz_light_parry", "counter_slice", "sf6_di_brush",
	]
	for nm in sfx_names:
		var s: AudioStream = _load_wav_pck_safe("res://assets/sfx/%s.wav" % nm)
		if s != null:
			sfx_streams[nm] = s
	for i in range(12):
		var p := AudioStreamPlayer.new()
		add_child(p)
		sfx_players.append(p)


func _play_sfx(nm: String, vol_db: float = 0.0, pitch: float = 1.0) -> void:
	if not verify_out_dir.is_empty() or not sfx_streams.has(nm):
		return
	var p: AudioStreamPlayer = sfx_players[sfx_cursor % sfx_players.size()]
	sfx_cursor += 1
	p.stream = sfx_streams[nm]
	p.volume_db = vol_db
	p.pitch_scale = pitch
	p.play()


func _eval_mugen_anim(frames: Array, t_sec: float, loop: bool) -> String:
	if frames.is_empty():
		return ""
	var total_ticks: float = 0.0
	for f in frames:
		total_ticks += float(f[1])
	var tick: float = maxf(0.0, t_sec * 60.0)
	if loop and total_ticks > 0.0:
		tick = fmod(tick, total_ticks)
	var acc: float = 0.0
	for f in frames:
		acc += float(f[1])
		if tick < acc:
			return str(f[0])
	return str(frames[frames.size() - 1][0])


func _spawn_afterimage(tex_key: String, pos: Vector2, facing: int, art_left: bool, sc: float, col: Color, dur: float = 0.20) -> void:
	if not sprites.has(tex_key):
		return
	afterimages.append({
		"key": tex_key,
		"pos": pos,
		"facing": facing,
		"art_left": art_left,
		"sc": sc,
		"col": col,
		"t": 0.0,
		"dur": dur,
	})


func _build_scene() -> void:
	# 1. Penacony Grand Theater Plaza Pixel Backdrop with subtle soft blur
	bg_rect = TextureRect.new()
	bg_rect.position = Vector2.ZERO
	bg_rect.size = Vector2(VIEW_W, ARENA_H)
	bg_rect.stretch_mode = TextureRect.STRETCH_SCALE
	bg_rect.expand_mode = TextureRect.EXPAND_IGNORE_SIZE
	bg_rect.texture = sprites.get("penacony_bg", null)
	bg_mat = ShaderMaterial.new()
	bg_mat.shader = BgSoftBlurShader
	bg_mat.set_shader_parameter("blur_px", 1.9)
	bg_mat.set_shader_parameter("darken", 0.22)
	bg_rect.material = bg_mat
	add_child(bg_rect)

	# 2. 2D Arena World (Floor + 2 Platforms + Afterimages + Chibi Characters + Arena FX)
	world_2d = Node2D.new()
	add_child(world_2d)

	stage_draw = Node2D.new()
	stage_draw.draw.connect(_draw_stage)
	world_2d.add_child(stage_draw)

	sw_spr = Sprite2D.new()
	sw_spr.centered = false
	sw_spr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	world_2d.add_child(sw_spr)

	stelle_spr = Sprite2D.new()
	stelle_spr.centered = false
	stelle_spr.texture_filter = CanvasItem.TEXTURE_FILTER_NEAREST
	world_2d.add_child(stelle_spr)

	fx_2d_draw = Node2D.new()
	fx_2d_draw.draw.connect(_draw_arena_fx)
	world_2d.add_child(fx_2d_draw)

	# 3. Dedicated CanvasLayer (layer = 30) for Tilted Comic Panel + 4-Frame Pseudo-3D Close-Up + VFX!
	overlay_layer = CanvasLayer.new()
	overlay_layer.layer = 30
	add_child(overlay_layer)

	dim_rect = ColorRect.new()
	dim_rect.position = Vector2.ZERO
	dim_rect.size = Vector2(VIEW_W, ARENA_H)
	dim_rect.color = Color(0.03, 0.02, 0.07, 0.0)
	dim_rect.visible = false
	dim_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	overlay_layer.add_child(dim_rect)

	closeup_rig = HsrCloseupRig.new()
	closeup_rig.name = "HsrCloseupRig"
	add_child(closeup_rig)
	closeup_rig.setup(sprites, sprite_anchors)

	panel_rect = ColorRect.new()
	panel_rect.name = "ComicPanelSurface"
	panel_rect.position = Vector2.ZERO
	panel_rect.size = Vector2(VIEW_W, VIEW_H)
	panel_rect.mouse_filter = Control.MOUSE_FILTER_IGNORE
	panel_rect.visible = false
	panel_mat = ShaderMaterial.new()
	panel_mat.shader = ComicPanelSliceShader
	panel_mat.set_shader_parameter("panel_tex", closeup_rig.get_texture())
	panel_mat.set_shader_parameter("panel_alpha", 0.0)
	panel_mat.set_shader_parameter("slice_progress", 0.0)
	panel_mat.set_shader_parameter("slice_sep", 0.20)
	panel_rect.material = panel_mat
	overlay_layer.add_child(panel_rect)

	vfx_renderer = ParryVfxRenderer.new()
	vfx_renderer.name = "ParryVfxRenderer"
	overlay_layer.add_child(vfx_renderer)
	vfx_renderer.set_variant(variant_mode)

	# 4. Top-Layer HUD (layer = 50): 3-Cell Player HP, 2-Node + Posture Boss HUD, Live Mode Buttons
	hud_layer = CanvasLayer.new()
	hud_layer.layer = 50
	add_child(hud_layer)

	hud_draw = Node2D.new()
	hud_draw.draw.connect(_draw_combat_hud)
	hud_layer.add_child(hud_draw)

	var toolbar := HBoxContainer.new()
	toolbar.position = Vector2(265.0, 10.0)
	toolbar.size = Vector2(750.0, 28.0)
	toolbar.alignment = BoxContainer.ALIGNMENT_CENTER
	toolbar.add_theme_constant_override("separation", 5)
	hud_layer.add_child(toolbar)

	hud_btn_play = _make_btn("真正遊玩", func() -> void: _set_auto_demo(false))
	hud_btn_demo = _make_btn("一鍵演示", func() -> void: _set_auto_demo(true))
	toolbar.add_child(hud_btn_play)
	toolbar.add_child(hud_btn_demo)
	toolbar.add_child(VSeparator.new())

	var vnames: Array[String] = ["A 絕區零", "B SF6潑墨", "C SF6+絕區零"]
	for i in range(3):
		var idx: int = i
		var vb := _make_btn(vnames[i], func() -> void: _set_variant(idx))
		toolbar.add_child(vb)
		hud_btn_variants.append(vb)
	toolbar.add_child(VSeparator.new())

	toolbar.add_child(_make_btn("F1平砍", func() -> void: _force_boss_move("slash")))
	toolbar.add_child(_make_btn("F2光束", func() -> void: _force_boss_move("sp1_beams")))
	toolbar.add_child(_make_btn("F3繞背彈反", func() -> void: _force_boss_move("sp2_blink")))
	toolbar.add_child(_make_btn("F4三方塊", func() -> void: _force_boss_move("sp3_cubes")))
	toolbar.add_child(_make_btn("F6劍氣波", func() -> void: _force_boss_move("wave")))

	hud_controls_lbl = Label.new()
	hud_controls_lbl.position = Vector2(215.0, 42.0)
	hud_controls_lbl.size = Vector2(780.0, 20.0)
	hud_controls_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hud_controls_lbl.add_theme_font_size_override("font_size", 11)
	hud_controls_lbl.add_theme_color_override("font_color", Color(0.84, 0.88, 0.98))
	hud_controls_lbl.add_theme_color_override("font_outline_color", Color(0.05, 0.04, 0.10))
	hud_controls_lbl.add_theme_constant_override("outline_size", 3)
	hud_layer.add_child(hud_controls_lbl)

	hud_prompt_lbl = Label.new()
	hud_prompt_lbl.position = Vector2(240.0, 84.0)
	hud_prompt_lbl.size = Vector2(800.0, 46.0)
	hud_prompt_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hud_prompt_lbl.add_theme_font_size_override("font_size", 28)
	hud_prompt_lbl.add_theme_color_override("font_color", Color(1.0, 0.90, 0.28))
	hud_prompt_lbl.add_theme_color_override("font_outline_color", Color(0.05, 0.04, 0.09))
	hud_prompt_lbl.add_theme_constant_override("outline_size", 6)
	hud_layer.add_child(hud_prompt_lbl)

	hud_sub_prompt_lbl = Label.new()
	hud_sub_prompt_lbl.position = Vector2(260.0, 130.0)
	hud_sub_prompt_lbl.size = Vector2(760.0, 28.0)
	hud_sub_prompt_lbl.horizontal_alignment = HORIZONTAL_ALIGNMENT_CENTER
	hud_sub_prompt_lbl.add_theme_font_size_override("font_size", 16)
	hud_sub_prompt_lbl.add_theme_color_override("font_color", Color(0.76, 0.94, 1.0))
	hud_sub_prompt_lbl.add_theme_color_override("font_outline_color", Color(0.05, 0.04, 0.09))
	hud_sub_prompt_lbl.add_theme_constant_override("outline_size", 4)
	hud_layer.add_child(hud_sub_prompt_lbl)

	var bar := ColorRect.new()
	bar.position = Vector2(0.0, ARENA_H)
	bar.size = Vector2(VIEW_W, HUD_H)
	bar.color = Color(0.08, 0.07, 0.14, 0.98)
	hud_layer.add_child(bar)

	var line := ColorRect.new()
	line.position = Vector2(0.0, ARENA_H)
	line.size = Vector2(VIEW_W, 2.0)
	line.color = Color(0.76, 0.62, 0.28, 0.85)
	hud_layer.add_child(line)

	hud_variant_lbl = Label.new()
	hud_variant_lbl.position = Vector2(20.0, ARENA_H + 12.0)
	hud_variant_lbl.add_theme_font_size_override("font_size", 19)
	hud_variant_lbl.add_theme_color_override("font_color", Color(0.96, 0.94, 0.90))
	hud_layer.add_child(hud_variant_lbl)

	var hbox := HBoxContainer.new()
	hbox.position = Vector2(520.0, ARENA_H + 10.0)
	hbox.size = Vector2(740.0, 32.0)
	hbox.alignment = BoxContainer.ALIGNMENT_END
	hbox.add_theme_constant_override("separation", 8)
	hud_layer.add_child(hbox)

	for p in PHASE_PILLS:
		var pid: String = str(p["id"])
		var panel := PanelContainer.new()
		var sb := StyleBoxFlat.new()
		sb.bg_color = Color(0.14, 0.14, 0.24, 0.0)
		sb.set_corner_radius_all(4)
		sb.content_margin_left = 9
		sb.content_margin_right = 9
		sb.content_margin_top = 3
		sb.content_margin_bottom = 3
		panel.add_theme_stylebox_override("panel", sb)
		var lbl := Label.new()
		lbl.text = str(p["label"])
		lbl.add_theme_font_size_override("font_size", 15)
		lbl.add_theme_color_override("font_color", Color(0.48, 0.50, 0.64))
		panel.add_child(lbl)
		hbox.add_child(panel)
		hud_pill_panels[pid] = panel
		hud_pill_labels[pid] = lbl


func _make_btn(txt: String, cb: Callable) -> Button:
	var b := Button.new()
	b.text = txt
	b.focus_mode = Control.FOCUS_NONE
	b.add_theme_font_size_override("font_size", 11)
	b.pressed.connect(cb)
	return b


func _style_btn(b: Button, active: bool) -> void:
	if b == null:
		return
	var sb := StyleBoxFlat.new()
	sb.bg_color = Color(0.95, 0.74, 0.18, 1.0) if active else Color(0.14, 0.13, 0.24, 0.92)
	sb.border_color = Color(1.0, 0.92, 0.54, 1.0) if active else Color(0.40, 0.36, 0.58, 0.85)
	sb.set_border_width_all(1)
	sb.set_corner_radius_all(4)
	sb.content_margin_left = 7
	sb.content_margin_right = 7
	sb.content_margin_top = 2
	sb.content_margin_bottom = 2
	b.add_theme_stylebox_override("normal", sb)
	b.add_theme_stylebox_override("hover", sb)
	b.add_theme_stylebox_override("pressed", sb)
	b.add_theme_color_override("font_color", Color(0.08, 0.08, 0.12) if active else Color(0.88, 0.90, 0.98))
	b.add_theme_color_override("font_hover_color", Color(0.08, 0.08, 0.12) if active else Color.WHITE)


func _set_variant(m: int) -> void:
	variant_mode = clampi(m, 0, 2)
	hud_variant_lbl.text = VARIANT_LABELS[variant_mode]
	for i in range(hud_btn_variants.size()):
		_style_btn(hud_btn_variants[i], i == variant_mode)
	if vfx_renderer != null:
		vfx_renderer.set_variant(variant_mode)
	if panel_mat != null:
		panel_mat.set_shader_parameter("variant_mode", variant_mode)


func _set_auto_demo(on: bool) -> void:
	auto_demo = on
	_style_btn(hud_btn_play, not auto_demo)
	_style_btn(hud_btn_demo, auto_demo)
	if auto_demo:
		hud_controls_lbl.text = "【一鍵演示中】三段連招 / 極限翻滾 / 二連招架 / 繞背彈反4幀特寫+一分為二 / 蓄力打飛巨型方塊 / 二階段處決  [Tab]手玩"
	else:
		hud_controls_lbl.text = "[A/D]跑 [W/空白]跳·二段跳 [S+跳]下台 [Shift/L]翻滾 [J/K]攻擊=招架·按住蓄力 [U]蓄力 [R]重置　金光=拚刀 紅光=特寫反擊 藍光=閃避"


func _reset_match() -> void:
	game_over = ""
	game_over_t = 0.0
	p_pos = Vector2(360.0, GROUND_Y)
	p_vel = Vector2.ZERO
	p_facing = 1
	p_on_ground = true
	p_hp = P_MAX_HP
	p_state = "idle"
	p_state_t = 0.0
	p_combo_step = 0
	p_combo_buf = false
	p_combo_reset_t = 0.0
	p_last_swing_t = INF
	p_charge_hold = 0.0
	p_charging_btn = false
	p_invuln_timer = 0.0
	p_roll_cd = 0.0
	p_clash_t = 0.0
	b_clash_streak = 0
	b_deflect_t = 0.0
	p_hurt_roll_window = 0.0
	p_coyote = 0.0
	p_air_jumps = 1
	p_flip_t = 0.0
	p_wall_dir = 0
	p_wall_lock = 0.0
	p_jump_held = false
	p_buf_action = ""
	p_buf_t = 0.0
	p_recoil = 0.0
	p_charge_only = false
	slowmo_t = 0.0
	pending_victory = false

	b_pos = Vector2(920.0, GROUND_Y)
	b_vel = Vector2.ZERO
	b_facing = -1
	b_nodes = B_MAX_NODES
	b_phase = 1
	b_posture = 0.0
	b_posture_recovering = false
	b_state = "idle"
	b_state_t = 0.0
	b_ai_cd = 1.20 # 開場先給玩家準備
	b_pressure_hits = 0
	b_brain.reset()
	b_floor_y = GROUND_Y
	b_chain = 0
	b_want_pattern = ""
	b_next = ""
	b_route.clear()
	b_pressure_t = 0.0
	b_glint_t = -1.0

	active_beams.clear()
	active_cubes.clear()
	active_waves.clear()
	_clear_extra()
	afterimages.clear()
	particles.clear()
	slash_arcs.clear()
	floating_texts.clear()
	engage_idle_timer = 0.0
	hitstop_timer = 0.0
	arena_shake = 0.0
	closeup_active = false
	_hide_closeup()
	vfx_renderer.telegraph_active = false
	_update_visuals()


func _force_boss_move(kind: String) -> void:
	if not game_over.is_empty() or pending_victory:
		_reset_match()
	if closeup_active:
		closeup_active = false
		_hide_closeup()
	active_beams.clear()
	active_cubes.clear()
	active_waves.clear()
	_clear_extra()
	b_floor_y = GROUND_Y
	b_chain = 99 # 測試單招時不派生連段
	b_want_pattern = ""
	b_route.clear()
	_start_boss_attack(kind)


func _hide_closeup() -> void:
	dim_rect.visible = false
	panel_rect.visible = false
	panel_mat.set_shader_parameter("panel_alpha", 0.0)
	panel_mat.set_shader_parameter("slice_progress", 0.0)
	vfx_renderer.panel_visible = false
	vfx_renderer.panel_alpha = 0.0
	vfx_renderer.slice_progress = 0.0
	vfx_renderer.counter_beam_alpha = 0.0


# ==============================================================================
# INPUT HANDLING
# ==============================================================================

func _input(event: InputEvent) -> void:
	if not verify_out_dir.is_empty():
		return
	if event is InputEventKey:
		var kc: int = event.keycode
		if event.pressed and not event.echo:
			if kc == KEY_1:
				_set_variant(0)
			elif kc == KEY_2:
				_set_variant(1)
			elif kc == KEY_3:
				_set_variant(2)
			elif kc == KEY_TAB:
				_set_auto_demo(not auto_demo)
			elif kc == KEY_R:
				_reset_match()
			elif kc == KEY_P:
				paused = not paused
			elif kc == KEY_F5:
				show_route = not show_route
			elif kc == KEY_F1:
				_force_boss_move("slash")
			elif kc == KEY_F2:
				_force_boss_move("sp1_beams")
			elif kc == KEY_F3:
				_force_boss_move("sp2_blink")
			elif kc == KEY_F4:
				_force_boss_move("sp3_cubes")
			elif kc == KEY_F6:
				_force_boss_move("wave")
			elif not auto_demo and game_over.is_empty():
				if closeup_active:
					if (kc == KEY_J or kc == KEY_K) and closeup_stage == "parry_hold":
						_trigger_closeup_followup()
					return
				if kc == KEY_W or kc == KEY_UP or kc == KEY_SPACE:
					p_jump_held = true
					_press("jump")
				elif kc == KEY_SHIFT or kc == KEY_L:
					_press("roll")
				elif kc == KEY_J or kc == KEY_K: # 攻擊與招架是同一個動作
					p_charging_btn = true
					p_charge_only = false
					p_charge_hold = 0.0
					_press("attack")
				elif kc == KEY_U:
					if _can_execute():
						_press("attack")
					else:
						p_charging_btn = true
						p_charge_only = true
						p_charge_hold = 0.0
		elif not event.pressed:
			if kc == KEY_W or kc == KEY_UP or kc == KEY_SPACE:
				_release_jump()
			elif (kc == KEY_J or kc == KEY_K or kc == KEY_U) and p_charging_btn and not auto_demo:
				_release_charge()


# 按鍵統一入口：當下能做就立刻做，不能做就記住，一能動就補上。
func _press(action: String) -> void:
	if hitstop_timer <= 0.0 and not _input_locked() and _try_action(action):
		p_buf_action = ""
		p_buf_t = 0.0
		return
	p_buf_action = action
	p_buf_t = T.INPUT_BUFFER


func _try_action(action: String) -> bool:
	match action:
		"jump":
			return _try_player_jump()
		"roll":
			return _try_player_roll()
		"attack":
			return _try_player_attack(false)
		"charged":
			return _try_player_attack(true)
	return false


# ---- 給延伸腳本 (boss_skills.gd / level_1.gd) 覆寫的接點 ----
func _input_locked() -> bool: # 鎖住時按鍵會先記住，解鎖瞬間執行
	return false


func _extra_closeup(_dt: float) -> bool: # 回傳 true = 這一幀由特寫接管
	return false


func _start_extra(_kind: String) -> void:
	pass


func _step_extra(_ph: int, _dt: float) -> void:
	pass


func _step_hazards_extra(_dt: float) -> void:
	pass


func _clear_extra() -> void:
	pass


func _draw_extra() -> void:
	pass


func _time_to_strike_extra() -> float:
	return INF


func _extra_frame() -> String:
	return "sw_idle_0"


func _extra_pose() -> Vector4:
	return Vector4.ZERO


func _face_incoming() -> void: # 面向飛來的東西
	for w in active_waves:
		if (p_pos.x - float(w["pos"].x)) * float(w["dir"]) > 0.0:
			p_facing = -1 if float(w["dir"]) > 0.0 else 1


func _release_jump() -> void:
	p_jump_held = false
	if p_state == "jump" and p_vel.y < 0.0:
		p_vel.y *= T.JUMP_CUT


func _release_charge() -> void:
	var full: bool = p_charge_hold >= CHARGE_THRESHOLD
	var was_charge_only: bool = p_charge_only
	p_charging_btn = false
	p_charge_only = false
	p_charge_hold = 0.0
	if p_state == "charge":
		p_state = "idle" if p_on_ground else "jump"
	if closeup_active or not game_over.is_empty():
		return
	if full:
		_press("charged")
	elif was_charge_only:
		_press("attack")


func _move_axis() -> float:
	if auto_demo:
		return 0.0
	var mx: float = 0.0
	if Input.is_key_pressed(KEY_A) or Input.is_key_pressed(KEY_LEFT): mx -= 1.0
	if Input.is_key_pressed(KEY_D) or Input.is_key_pressed(KEY_RIGHT): mx += 1.0
	return mx


func _can_execute() -> bool:
	return b_state == "broken" and p_pos.distance_to(b_pos) < 185.0


func _try_player_jump() -> bool:
	if p_state in ["roll", "hurt", "execute"]:
		return false
	if p_state == "attack" and p_state_t < float(p_atk["cancel"]):
		return false
	if not auto_demo and (Input.is_key_pressed(KEY_S) or Input.is_key_pressed(KEY_DOWN)):
		if p_on_ground and p_pos.y < GROUND_Y - 5.0:
			p_drop_through = 0.22
			p_on_ground = false
			p_coyote = 0.0
			p_vel.y = 130.0
			p_state = "jump"
			p_state_t = 0.0
			return true
	if not p_on_ground and p_coyote <= 0.0:
		return _try_air_jump()
	p_on_ground = false
	p_coyote = 0.0
	# 預先輸入的跳躍若起跳時已放開按鍵，就給小跳
	p_vel.y = -T.JUMP_SPEED * (1.0 if (p_jump_held or auto_demo) else 0.72)
	p_state = "jump"
	p_state_t = 0.0
	p_combo_buf = false
	_spawn_sparks(p_pos, 8, Color(0.95, 0.85, 0.55), 130.0)
	return true


# 貼牆 = 反跳；在空中 = 二段跳
func _try_air_jump() -> bool:
	if p_wall_dir != 0:
		p_facing = -p_wall_dir
		# 連續蹬同一面牆幾乎不會上升，要左右交替反跳才爬得上去
		var same: bool = p_last_wall == p_wall_dir
		p_vel = Vector2(float(p_facing) * T.WALL_JUMP_X, -(T.WALL_JUMP_SAME if same else T.WALL_JUMP_Y))
		p_wall_lock = T.WALL_JUMP_LOCK
		p_last_wall = p_wall_dir
		if not same:
			p_air_jumps = 1
		_spawn_sparks(p_pos + Vector2(float(p_wall_dir) * 18.0, -50.0), 10, Color(0.95, 0.85, 0.55), 170.0)
		_play_sfx("slash_light", -8.0, 1.5)
	elif p_air_jumps > 0:
		p_air_jumps -= 1
		p_vel.y = -T.DOUBLE_JUMP_SPEED
		p_flip_t = T.FLIP_TIME
		_spawn_jump_ring(p_pos, Color(0.45, 0.92, 1.0))
		_play_sfx("slash_light", -5.0, 1.65)
	else:
		return false
	p_wall_dir = 0
	p_state = "jump"
	p_state_t = 0.0
	p_combo_buf = false
	return true


# 二段跳踩出的光環 (玩家與銀狼共用)
func _spawn_jump_ring(at: Vector2, col: Color) -> void:
	for i in range(18):
		var a: float = TAU * float(i) / 18.0
		particles.append({"pos": at + Vector2(cos(a) * 16.0, sin(a) * 5.0), "vel": Vector2(cos(a) * 250.0, sin(a) * 60.0 - 60.0), "life": 0.0, "max_life": 0.28, "size": 7.0, "col": col if i % 3 else Color.WHITE})


func _try_player_roll() -> bool:
	# 0.5s gap between rolls; usable actively, as an attack-cancel, or to escape hitstun ("被打中翻滾").
	if p_roll_cd > 0.0 or p_state == "roll" or p_state == "execute":
		return false
	if p_state == "hurt" and p_hurt_roll_window <= 0.0:
		return false
	var dir: float = _move_axis()
	if dir == 0.0:
		dir = float(p_facing)
	var was_hurt: bool = (p_state == "hurt")
	p_facing = 1 if dir > 0.0 else -1
	p_state = "roll"
	p_state_t = 0.0
	p_state_dur = T.ROLL_TIME
	p_invuln_timer = maxf(p_invuln_timer, T.ROLL_INVULN)
	p_roll_cd = ROLL_COOLDOWN + p_state_dur # gap counted AFTER the roll finishes
	p_roll_perfect_done = false
	p_charge_hold = 0.0
	p_combo_buf = false
	p_recoil = 0.0
	p_vel.x = dir * T.ROLL_SPEED
	p_ghost_cd = 0.0
	_play_sfx("slash_light", -2.5, 1.20)
	_spawn_sparks(p_pos + Vector2(0, -35), 12, Color(0.42, 0.94, 1.0), 190.0)
	if was_hurt:
		_spawn_float_text(p_pos + Vector2(0, -112), "受身翻滾!", Color(0.55, 0.95, 1.0))
	return true


func _try_player_attack(is_charged: bool) -> bool:
	if p_state in ["roll", "hurt", "execute"]:
		return false
	if _can_execute():
		_trigger_execution()
		return true
	if p_state == "attack":
		if p_state_t >= float(p_atk["cancel"]):
			if not is_charged and p_combo_step in [1, 2] and not p_attack_is_charged and p_on_ground:
				_start_player_attack(false, p_combo_step + 1)
				return true
			if p_combo_step == 4 and not p_on_ground:
				return false
		else:
			return false
	if is_charged:
		_start_player_attack(true)
	elif not p_on_ground:
		_start_player_air_attack()
	else:
		_start_player_attack(false)
	return true


func _begin_swing(key: String, step: int, is_charged: bool) -> void:
	p_atk = T.ATTACKS[key]
	p_atk_id += 1
	p_swing_fresh = p_last_swing_t >= T.CLASH_FRESH_GAP or p_last_swing_vs != b_attack_id
	p_last_swing_vs = b_attack_id
	p_last_swing_t = 0.0
	p_state = "attack"
	p_state_t = 0.0
	p_state_dur = float(p_atk["dur"])
	p_combo_step = step
	p_combo_buf = false
	p_attack_is_charged = is_charged
	p_attack_hit_boss = false
	p_ghost_cd = 0.0
	var mx: float = _move_axis()
	if mx != 0.0:
		p_facing = 1 if mx > 0.0 else -1
	elif _time_to_wave() < 0.35:
		_face_incoming()
	elif p_pos.distance_to(b_pos) < T.CLASH_AUTO_FACE and not b_state in ["broken", "executed"]:
		p_facing = 1 if b_pos.x >= p_pos.x else -1
	p_atk_sprite = {"atk1": "stelle_atk_1", "atk2": "stelle_atk_2", "atk3": "stelle_atk_3", "air": "stelle_air_atk", "charged": "stelle_atk_3"}[key]
	# 前踏補距離，但不會穿過銀狼
	var gap: float = (b_pos.x - p_pos.x) * float(p_facing)
	if not (gap > 0.0 and gap < 100.0 and absf(b_pos.y - p_pos.y) < 90.0):
		p_vel.x = float(p_facing) * maxf(float(p_atk["lunge"]), absf(p_vel.x) * 0.5)


func _start_player_air_attack() -> void:
	if p_state in ["roll", "hurt", "execute"]:
		return
	var keep_vx: float = p_vel.x
	_begin_swing("air", 4, false)
	p_vel.x = keep_vx # 空中保留原本的移動
	_play_sfx("slash_light", -1.5, 1.15)
	_add_swing_arc(82.0, Color(0.45, 0.92, 1.0), false)


# 刀光跟著判定開啟的時間出現，看到的就是打得到的
func _add_swing_arc(r: float, col: Color, heavy: bool) -> void:
	slash_arcs.append({
		"pos": p_pos, "follow": true, "ofs": Vector2(float(p_facing) * 24.0, -58.0), "dir": float(p_facing),
		"r": r, "col": col, "t": -float(p_atk["on"]), "dur": 0.15 if not heavy else 0.20, "charged": heavy,
	})


func _start_player_attack(is_charged: bool, forced_step: int = 0) -> void:
	if p_state in ["roll", "hurt", "execute"]:
		return
	if is_charged:
		_begin_swing("charged", 3, true)
		_play_sfx("clash_metal", 0.8, 0.92)
		_add_swing_arc(116.0, Color(1.0, 0.82, 0.22), true)
		return
	var step: int = 1
	if forced_step > 0:
		step = forced_step
	elif p_combo_reset_t > 0.0 and p_combo_step in [1, 2]:
		step = p_combo_step + 1
	# 她快出刀時一律用快棒，拚刀的按鍵時機才會永遠一致
	if step == 3 and minf(_time_to_strike(), _time_to_wave()) < 0.45:
		step = 1
	match step:
		1:
			_begin_swing("atk1", 1, false)
			_play_sfx("slash_light", -2.5, 1.08)
			_add_swing_arc(78.0, Color(0.55, 0.90, 1.0), false)
		2:
			_begin_swing("atk2", 2, false)
			_play_sfx("slash_light", -1.5, 1.22)
			_add_swing_arc(82.0, Color(0.45, 0.94, 1.0), false)
		_:
			_begin_swing("atk3", 3, false)
			_play_sfx("slash_light", 0.0, 0.85)
			_add_swing_arc(98.0, Color(1.0, 0.84, 0.30), true)
	p_combo_reset_t = p_state_dur + T.COMBO_KEEP


# ==============================================================================
# MAIN LOOP
# ==============================================================================

func _process(delta: float) -> void:
	if not verify_out_dir.is_empty():
		if verify_warmup > 0:
			verify_warmup -= 1
			return
		_step_game(1.0 / 60.0 * _time_scale(1.0 / 60.0))
		verify_pending = true
		return
	if paused:
		return
	_step_game(minf(delta, 1.0 / 30.0) * _time_scale(delta))


# 處決慢動作
func _time_scale(real_dt: float) -> float:
	if slowmo_t <= 0.0:
		return 1.0
	slowmo_t = maxf(0.0, slowmo_t - real_dt)
	return 0.30


func _on_verify_frame() -> void:
	if not verify_pending or verify_idx >= verify_frames:
		return
	verify_pending = false
	if verify_idx % verify_stride == 0:
		get_viewport().get_texture().get_image().save_png("%s/frame_%04d.png" % [verify_out_dir, verify_idx])
	verify_idx += 1
	if verify_idx >= verify_frames:
		get_tree().quit(0)


func _step_game(dt: float) -> void:
	sim_time += dt
	arena_shake = maxf(0.0, arena_shake - dt * 32.0)

	if not game_over.is_empty():
		game_over_t += dt
		hud_prompt_lbl.text = "★ 處決勝利！銀狼擊破 ★" if game_over == "victory" else "✕ 敗北（三格血耗盡）"
		hud_sub_prompt_lbl.text = "按 [R] 重新挑戰   |   [F11] 回第一關   |   [Tab] 一鍵演示"
		_step_particles(dt)
		p_state_t += dt
		b_state_t += dt
		_update_visuals()
		if auto_demo and game_over_t >= 2.2:
			_reset_match()
		return

	# 1. Active Comic-Panel Close-Up (4-Frame Pseudo-3D Special 2 Perfect Parry + Optional Follow-Up!)
	if closeup_active:
		_step_closeup(dt)
		_update_visuals()
		return
	if _extra_closeup(dt):
		_update_visuals()
		return

	# Micro hitstop freeze for crunchy MUGEN bat/parry impact
	if hitstop_timer > 0.0:
		# 只凍結攻守雙方，粒子照常噴、飛行物放慢，打擊感才不會像卡頓
		hitstop_timer = maxf(0.0, hitstop_timer - dt)
		_step_beams(dt * 0.25)
		_step_cubes(dt * 0.25)
		_step_waves(dt * 0.25)
		_step_hazards_extra(dt * 0.25)
		_step_particles(dt * 0.6)
		_update_visuals()
		return

	# Auto-Demo AI driver
	if auto_demo:
		_step_demo_player_ai(dt)

	# 2. Step Player & Boss & Hazards
	_step_player(dt)
	_step_boss(dt)
	_step_beams(dt)
	_step_cubes(dt)
	_step_waves(dt)
	_step_hazards_extra(dt)
	_step_particles(dt)

	# 3. Passive Play Posture Recovery (> 4.5s idle -> Silver Wolf recovers posture slowly!)
	engage_idle_timer += dt
	if engage_idle_timer > T.PASSIVE_DELAY and not b_state in ["broken", "executed"] and b_posture > 0.0:
		b_posture = maxf(0.0, b_posture - T.PASSIVE_RECOVER * dt)
		b_posture_recovering = true
	else:
		b_posture_recovering = false

	# 4. Prompts & Phase HUD
	_update_prompts_and_pills()
	_update_visuals()


# ==============================================================================
# COMIC-PANEL CLOSE-UP & PLAYER-CONTROLLED FOLLOW-UP (一分為二)
# ==============================================================================

func _trigger_parry_closeup() -> void:
	closeup_active = true
	closeup_stage = "parry_hold"
	closeup_t = 0.0
	closeup_seq += 1
	closeup_followup_chosen = false
	closeup_slice_applied = false
	vfx_renderer.telegraph_active = false
	b_glint_t = -1.0
	p_charging_btn = false
	p_charge_hold = 0.0
	p_buf_action = ""
	p_buf_t = 0.0
	active_beams.clear()
	active_cubes.clear()
	active_waves.clear()
	_clear_extra()

	# Player HP recovery (+1 cell on Close-Up!) + heavy Boss Posture gain!
	var healed: bool = p_hp < P_MAX_HP
	p_hp = mini(P_MAX_HP, p_hp + 1)
	_add_boss_posture(T.POSTURE_CLOSEUP)
	engage_idle_timer = 0.0

	_play_sfx("zzz_parry_clang", 1.8)
	arena_shake = 10.0
	if healed:
		_spawn_float_text(p_pos + Vector2(0, -130), "完美彈反！+1 血格", Color(0.42, 1.0, 0.65))
	else:
		_spawn_float_text(p_pos + Vector2(0, -130), "完美彈反！特寫觸發", Color(1.0, 0.90, 0.30))


func _trigger_closeup_followup() -> void:
	if closeup_followup_chosen:
		return
	closeup_followup_chosen = true
	closeup_stage = "followup"
	closeup_t = 0.0
	_play_sfx("counter_slice", 1.6)
	_add_boss_posture(T.POSTURE_FOLLOWUP)
	arena_shake = 12.0


func _step_closeup(dt: float) -> void:
	closeup_t += dt
	var dur: float = 1.25 if closeup_stage == "parry_hold" else 0.90
	var pt: float = clampf(closeup_t / dur, 0.0, 1.0)

	if auto_demo and closeup_stage == "parry_hold" and closeup_t >= demo_ai_followup_delay:
		_trigger_closeup_followup()
		return

	if closeup_stage == "parry_hold":
		hud_prompt_lbl.text = "⚡ 完美彈反特寫！按 [J] 追加攻擊！"
		hud_sub_prompt_lbl.text = "是否追加由你決定 — 按 [J] 揮棒一分為二收尾 / 不按則自動結束特寫"
		_set_active_pill("closeup")
	else:
		hud_prompt_lbl.text = "★ 追加反擊！一分為二 ★"
		hud_sub_prompt_lbl.text = ""
		_set_active_pill("followup")
		if pt >= 0.42 and not closeup_slice_applied:
			closeup_slice_applied = true
			_set_boss_stagger(1.10)
			b_vel.x = float(p_facing) * 390.0
			vfx_renderer.trigger_arena_counter_burst(b_pos + Vector2(0, -71), Vector2(40, 420), Vector2(1240, 560))

	var vfx_phase: String = "parry" if closeup_stage == "parry_hold" else "counter"
	vfx_renderer.phase_name = vfx_phase
	vfx_renderer.phase_t = pt
	vfx_renderer.counter_beam_alpha = 0.0
	vfx_renderer.slice_progress = 0.0

	var slam_scale: float = 1.0
	var panel_alpha: float = 1.0
	var jitter := Vector2.ZERO
	var impact_flash: float = 0.0
	var chroma: float = 0.0
	var radial_blur: float = 0.0
	var horiz_smear: float = 0.0
	var sf6_ink: float = 0.0
	var slice_prog: float = 0.0
	var impact_vfx: float = 0.0
	var hitstop_now: bool = false

	var slice_p0 := Vector2(0.0, 265.0)
	var slice_p1 := Vector2(VIEW_W, 430.0)
	if closeup_seq % 2 == 1:
		slice_p0 = Vector2(0.0, 415.0)
		slice_p1 = Vector2(VIEW_W, 255.0)

	if closeup_stage == "parry_hold":
		dim_rect.color.a = 0.70
		hitstop_now = pt < 0.20
		if pt < 0.34:
			var bt: float = pt / 0.34
			impact_vfx = clampf(1.0 - bt * 0.25, 0.0, 1.0)
			impact_flash = clampf(1.0 - bt * 5.5, 0.0, 0.70)
			chroma = clampf(1.0 - bt * 2.2, 0.0, 1.0) * 0.22
			radial_blur = clampf(1.0 - bt * 1.8, 0.0, 1.0) * 0.10
			sf6_ink = 0.85 if variant_mode == 1 else 0.0
			jitter = Vector2(sin(pt * 210.0), cos(pt * 250.0)) * (1.0 - bt * 0.6) * 7.0
			slam_scale = 1.0 + (1.0 - bt) * 0.03
		else:
			var rt: float = (pt - 0.34) / 0.66
			impact_vfx = clampf((1.0 - rt * 1.8) * 0.65, 0.0, 1.0)
			horiz_smear = sin(clampf(rt * 1.4, 0.0, 1.0) * PI) * 0.24
			sf6_ink = maxf(0.0, (1.0 - rt * 1.4) * 0.80) if variant_mode == 1 else 0.0
			if rt > 0.82:
				panel_alpha = clampf(1.0 - (rt - 0.82) / 0.18, 0.0, 1.0)
				dim_rect.color.a = panel_alpha * 0.70
	else:
		if pt >= 0.18 and pt < 0.85:
			vfx_renderer.counter_beam_alpha = clampf(sin(((pt - 0.18) / 0.67) * PI) * 1.35, 0.0, 1.0)
			vfx_renderer.counter_beam_p0 = slice_p0
			vfx_renderer.counter_beam_p1 = slice_p1
		if pt >= 0.34:
			slice_prog = clampf((pt - 0.34) / 0.58, 0.0, 1.0)
			panel_alpha = clampf(1.0 - maxf(0.0, (slice_prog - 0.58) / 0.42), 0.0, 1.0)
			dim_rect.color.a = panel_alpha * 0.66
		else:
			dim_rect.color.a = 0.68
		impact_flash = clampf(1.0 - abs(pt - 0.28) * 9.0, 0.0, 0.65)
		chroma = 0.18 if (pt > 0.22 and pt < 0.55) else 0.0

	closeup_rig.update_closeup(closeup_stage, pt, variant_mode, hitstop_now)
	var quad: PackedVector2Array = _compute_panel_quad(closeup_seq, slam_scale, jitter)
	var clash_uv: Vector2 = closeup_rig.get_clash_viewport_uv()
	var clash_scr: Vector2 = quad[0].lerp(quad[1], clash_uv.x).lerp(quad[3].lerp(quad[2], clash_uv.x), clash_uv.y)

	dim_rect.visible = panel_alpha > 0.01
	panel_rect.visible = panel_alpha > 0.01
	panel_mat.set_shader_parameter("quad_tl", Vector2(quad[0].x / VIEW_W, quad[0].y / VIEW_H))
	panel_mat.set_shader_parameter("quad_tr", Vector2(quad[1].x / VIEW_W, quad[1].y / VIEW_H))
	panel_mat.set_shader_parameter("quad_br", Vector2(quad[2].x / VIEW_W, quad[2].y / VIEW_H))
	panel_mat.set_shader_parameter("quad_bl", Vector2(quad[3].x / VIEW_W, quad[3].y / VIEW_H))
	panel_mat.set_shader_parameter("panel_alpha", panel_alpha)
	panel_mat.set_shader_parameter("variant_mode", variant_mode)
	panel_mat.set_shader_parameter("impact_flash", impact_flash)
	panel_mat.set_shader_parameter("chroma_strength", chroma)
	panel_mat.set_shader_parameter("radial_blur", radial_blur)
	panel_mat.set_shader_parameter("horiz_smear", horiz_smear)
	panel_mat.set_shader_parameter("focal_uv", clash_uv)
	panel_mat.set_shader_parameter("sf6_ink_mix", sf6_ink)
	panel_mat.set_shader_parameter("slice_progress", slice_prog)
	panel_mat.set_shader_parameter("slice_p0", Vector2(slice_p0.x / VIEW_W, slice_p0.y / VIEW_H))
	panel_mat.set_shader_parameter("slice_p1", Vector2(slice_p1.x / VIEW_W, slice_p1.y / VIEW_H))
	panel_mat.set_shader_parameter("slice_sep", 0.20)

	vfx_renderer.panel_visible = panel_alpha > 0.01
	vfx_renderer.panel_alpha = panel_alpha
	vfx_renderer.panel_quad = quad
	vfx_renderer.impact_intensity = impact_vfx
	vfx_renderer.clash_pos = clash_scr
	vfx_renderer.slice_progress = slice_prog
	vfx_renderer.slice_p0 = slice_p0
	vfx_renderer.slice_p1 = slice_p1
	vfx_renderer.step_fx(dt)

	if closeup_t >= dur:
		closeup_active = false
		_hide_closeup()
		p_state = "idle" if p_on_ground else "jump"
		p_state_t = 0.0
		p_invuln_timer = 0.35
		if not closeup_followup_chosen:
			_set_boss_stagger(0.70)
			b_vel.x = float(p_facing) * 240.0
		if b_posture >= 100.0:
			_enter_boss_broken()


# ==============================================================================
# PLAYER PHYSICS, 3-HIT COMBO, CHARGE ATTACK, ROLL AFTERIMAGES & EXECUTION
# ==============================================================================

func _step_player(dt: float) -> void:
	p_invuln_timer = maxf(0.0, p_invuln_timer - dt)
	p_roll_cd = maxf(0.0, p_roll_cd - dt)
	p_clash_t = maxf(0.0, p_clash_t - dt)
	p_last_swing_t += dt
	p_hurt_roll_window = maxf(0.0, p_hurt_roll_window - dt)
	p_drop_through = maxf(0.0, p_drop_through - dt)
	p_combo_reset_t = maxf(0.0, p_combo_reset_t - dt)
	p_ghost_cd = maxf(0.0, p_ghost_cd - dt)
	p_coyote = maxf(0.0, p_coyote - dt)
	p_flip_t = maxf(0.0, p_flip_t - dt)
	p_wall_lock = maxf(0.0, p_wall_lock - dt)
	p_recoil = move_toward(p_recoil, 0.0, 1700.0 * dt)

	# 補上剛才太早按的鍵
	if p_buf_t > 0.0:
		p_buf_t -= dt
		if _try_action(p_buf_action):
			p_buf_action = ""
			p_buf_t = 0.0

	# 按住攻擊鍵：第一棒先揮出去，之後開始蓄力
	if p_charging_btn and not p_state in ["hurt", "roll", "execute"]:
		var before: float = p_charge_hold
		p_charge_hold += dt
		if p_charge_hold >= T.CHARGE_POSE_TIME and p_state in ["idle", "run", "jump"]:
			p_state = "charge"
			p_state_t = 0.0
		if p_charge_hold >= CHARGE_THRESHOLD and before < CHARGE_THRESHOLD:
			_play_sfx("panel_slam", -1.5, 1.38)
			_spawn_sparks(p_pos + Vector2(0, -92), 16, Color(1.0, 0.88, 0.26), 190.0)

	var mx: float = _move_axis()
	if p_state in ["idle", "run", "jump", "charge"]:
		p_state_t += dt
		if auto_demo:
			mx = clampf(p_vel.x / 360.0, -1.0, 1.0)
		elif p_wall_lock <= 0.0:
			p_vel.x = mx * (T.CHARGE_MOVE_SPEED if p_state == "charge" else T.RUN_SPEED)
		if absf(mx) > 0.1 and p_wall_lock <= 0.0:
			p_facing = 1 if mx > 0.0 else -1
			if p_on_ground and p_state != "charge":
				if p_state != "run":
					p_state_t = 0.0
				p_state = "run"
				if int(sim_time * 18.0) % 4 == 0 and randf() < 0.35:
					_spawn_sparks(p_pos + Vector2(-float(p_facing) * 16.0, -4.0), 1, Color(0.85, 0.82, 0.72), 45.0)
		elif p_on_ground and p_state != "charge":
			p_state = "idle"
	else:
		p_state_t += dt
		if p_state == "roll":
			p_vel.x = move_toward(p_vel.x, 0.0, 820.0 * dt)
			if p_ghost_cd <= 0.0:
				p_ghost_cd = 0.045
				_spawn_afterimage(p_cur_sprite_key, p_pos, p_facing, false, 1.12, Color(0.36, 0.92, 1.0, 0.58), 0.22)
		elif p_state == "attack" and absf(mx) > 0.1:
			# 揮棒時仍能移動，不會被釘在原地
			var top: float = T.ATTACK_MOVE_SPEED if p_on_ground else T.RUN_SPEED
			if p_vel.x * mx < top:
				p_vel.x = move_toward(p_vel.x, mx * top, 3200.0 * dt)
			else:
				p_vel.x = move_toward(p_vel.x, mx * top, 1450.0 * dt)
		else:
			p_vel.x = move_toward(p_vel.x, 0.0, 1450.0 * dt)

		if p_state == "attack":
			if (p_attack_is_charged or p_combo_step == 3) and p_state_t < 0.26 and p_ghost_cd <= 0.0:
				p_ghost_cd = 0.045
				_spawn_afterimage(p_cur_sprite_key, p_pos, p_facing, false, 1.12, Color(1.0, 0.84, 0.25, 0.55), 0.20)
			if p_state_t >= float(p_atk["on"]) and p_state_t <= float(p_atk["off"]):
				_check_player_bat_hits()
			# 一鍵演示用的連段接續 (手玩走輸入緩衝)
			if p_combo_buf and not p_attack_is_charged and p_combo_step in [1, 2] and p_state_t >= float(p_atk["cancel"]):
				_start_player_attack(false, p_combo_step + 1)
		elif p_state == "execute":
			if p_state_t >= 0.27 and p_state_t - dt < 0.27:
				_execution_impact()
			if p_ghost_cd <= 0.0:
				p_ghost_cd = 0.05
				_spawn_afterimage(p_cur_sprite_key, p_pos, p_facing, false, 1.12, Color(1.0, 0.86, 0.28, 0.62), 0.22)

		if p_state_t >= p_state_dur:
			if p_state == "execute" and pending_victory:
				pending_victory = false
				game_over = "victory"
				game_over_t = 0.0
			p_state = "idle" if p_on_ground else "jump"
			p_state_t = 0.0

	_move_player(dt)


func _move_player(dt: float) -> void:
	var prev_y: float = p_pos.y
	var was_grounded: bool = p_on_ground
	if not p_on_ground:
		p_vel.y = minf(p_vel.y + (T.GRAVITY_UP if p_vel.y < 0.0 else T.GRAVITY_FALL) * dt, T.MAX_FALL_SPEED)
	p_pos += (p_vel + Vector2(p_recoil, 0.0)) * dt
	p_pos.x = clampf(p_pos.x, 70.0, VIEW_W - 70.0)

	p_on_ground = false
	if p_vel.y >= 0.0 and p_drop_through <= 0.0:
		for plat in PLATFORMS:
			if p_pos.x >= plat.position.x - 12.0 and p_pos.x <= plat.end.x + 12.0:
				if prev_y <= plat.position.y + 2.0 and p_pos.y >= plat.position.y:
					p_pos.y = plat.position.y
					p_on_ground = true
					break
	if p_pos.y >= GROUND_Y:
		p_pos.y = GROUND_Y
		p_on_ground = true

	if p_on_ground:
		p_vel.y = 0.0
		p_coyote = T.COYOTE_TIME
		p_air_jumps = 1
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


func _floor_below(pos: Vector2) -> float:
	for plat in PLATFORMS:
		if pos.x >= plat.position.x - 12.0 and pos.x <= plat.end.x + 12.0 and pos.y <= plat.position.y + 2.0:
			return plat.position.y
	return GROUND_Y


func _check_player_bat_hits() -> void:
	var reach: float = float(p_atk["reach"])
	var heavy: bool = p_attack_is_charged or p_combo_step == 3
	var hit_c := p_pos + Vector2(float(p_facing) * reach * 0.48, -60.0)
	var hit_r: float = reach * 0.60

	# 1. Bat back Silver Wolf's falling digital cubes (Special 3!)
	for cube in active_cubes:
		if bool(cube["deflected"]) or int(cube.get("swing", -1)) == p_atk_id:
			continue
		var cpos: Vector2 = cube["pos"]
		if cpos.distance_to(hit_c) > hit_r + float(cube["size"]) * 0.56:
			continue
		cube["swing"] = p_atk_id # 同一棒只判定一次
		var is_giant: bool = bool(cube["is_giant"])
		if is_giant and not p_attack_is_charged:
			_play_sfx("guard_clink", -1.0, 0.7)
			_spawn_sparks(cpos, 12, Color(1.0, 0.35, 0.45), 180.0)
			_spawn_float_text(cpos + Vector2(0, -48), "需蓄力攻擊!", Color(1.0, 0.38, 0.45))
			continue
		cube["deflected"] = true
		var to_boss: Vector2 = (b_pos + Vector2(0, -71) - cpos).normalized()
		cube["vel"] = to_boss * (1180.0 if is_giant else 940.0)
		hitstop_timer = 0.13 if is_giant else 0.055
		arena_shake = 12.0 if is_giant else 5.5
		engage_idle_timer = 0.0
		_play_sfx("zzz_parry_clang" if is_giant else "zzz_light_parry", 0.6 if is_giant else -1.5, 1.05)
		_spawn_sparks(cpos, 28 if is_giant else 14, Color(1.0, 0.85, 0.25) if is_giant else Color(0.45, 0.92, 1.0), 320.0)
		if is_giant:
			vfx_renderer.trigger_arena_clash(cpos, Color(1.0, 0.82, 0.25), Color(1.0, 0.30, 0.42))

	# 2. Direct Bat Hits on Silver Wolf
	if p_attack_hit_boss or b_state in ["broken", "executed"]:
		return
	var ahead: float = (b_pos.x - p_pos.x) * float(p_facing)
	if ahead < -40.0 or ahead > reach + T.BOSS_BODY or absf(b_pos.y - p_pos.y) > 118.0:
		return
	# 她的刀馬上要落下：先不算命中，等刀落下那一刻判斷是不是拚刀
	if p_swing_fresh and _time_to_strike() <= T.CLASH_WINDOW:
		return
	if _try_boss_deflect():
		return
	p_attack_hit_boss = true
	engage_idle_timer = 0.0
	b_pressure_hits += 1
	b_pressure_t = 1.6
	if p_attack_is_charged and b_state in ["slash", "wave"]:
		_enter_recover(0.60) # 蓄力重擊能打斷連刀和劍氣波
	var punish: bool = b_state == "recover"
	var hit_at := Vector2(lerpf(p_pos.x, b_pos.x, 0.72), b_pos.y - 58.0)
	hitstop_timer = float(p_atk["stop"])
	arena_shake = maxf(arena_shake, float(p_atk["shake"]))
	_play_sfx("clash_metal" if heavy else "guard_clink", -0.6 if heavy else -2.0, randf_range(0.94, 1.06))
	_spawn_sparks(hit_at, 22 if heavy else 11, Color(1.0, 0.84, 0.28) if not punish else Color(1.0, 0.55, 0.22), 340.0 if heavy else 240.0)
	if heavy:
		slash_arcs.clear() # 命中改用重擊特效，避免兩道弧重疊
		vfx_renderer.trigger_arena_slash(hit_at - Vector2(float(p_facing) * 30.0, 0.0), float(p_facing), Color(1.0, 0.74, 0.22), 74.0, true)
	# 玩家後座力：避免貼臉無腦連打；正往前推時減半
	p_recoil = -float(p_facing) * float(p_atk["recoil"]) * (0.6 if _move_axis() * float(p_facing) > 0.0 else 1.0)
	if p_combo_step == 4:
		p_vel.y = minf(p_vel.y, -T.AIR_HIT_BOUNCE)
	# 出招中的銀狼有霸體，不會被打斷
	if b_state in ["idle", "dash", "recover", "stagger"]:
		b_vel.x = float(p_facing) * float(p_atk["push"])
	_add_boss_posture(float(p_atk["posture"]) * (T.PUNISH_MULT if punish else 1.0))


func _damage_player(from_x: float, msg: String = "") -> void:
	if p_invuln_timer > 0.0 or closeup_active or p_state == "execute":
		return
	p_hp = maxi(0, p_hp - 1)
	p_recoil = 0.0
	p_buf_action = ""
	p_buf_t = 0.0
	p_charge_hold = 0.0
	p_combo_buf = false
	p_state = "hurt"
	p_state_t = 0.0
	p_state_dur = T.HURT_TIME
	p_invuln_timer = T.HURT_INVULN
	p_hurt_roll_window = T.HURT_TIME # Enables "被打中翻滾"!
	p_vel.x = (1.0 if p_pos.x >= from_x else -1.0) * 330.0
	p_vel.y = minf(p_vel.y, 0.0)
	hitstop_timer = 0.10
	arena_shake = 10.0
	_play_sfx("clash_metal", 0.5, 0.82)
	_spawn_sparks(p_pos + Vector2(0, -56), 18, Color(1.0, 0.28, 0.38), 260.0)
	_spawn_float_text(p_pos + Vector2(0, -118), msg if not msg.is_empty() else "-1 血格 (可翻滾脫身)", Color(1.0, 0.38, 0.44))
	if p_hp <= 0:
		game_over = "defeat"


func _trigger_execution() -> void:
	p_state = "execute"
	p_state_t = 0.0
	p_state_dur = 0.56
	p_invuln_timer = 1.0
	p_charging_btn = false
	p_charge_hold = 0.0
	p_recoil = 0.0
	p_vel = Vector2.ZERO
	p_facing = 1 if b_pos.x >= p_pos.x else -1
	p_pos.x = clampf(b_pos.x - float(p_facing) * 84.0, 70.0, VIEW_W - 70.0)
	p_pos.y = b_floor_y
	p_on_ground = true
	active_beams.clear()
	active_cubes.clear()
	active_waves.clear()
	_clear_extra()

	b_nodes = maxi(0, b_nodes - 1)
	b_posture = 0.0
	# Execution restores +1 Player HP cell!
	p_hp = mini(P_MAX_HP, p_hp + 1)
	engage_idle_timer = 0.0
	b_pressure_hits = 0
	b_state = "executed"
	b_state_t = 0.0
	b_state_dur = 99.0
	b_vel = Vector2.ZERO
	_play_sfx("slash_light", 0.0, 0.85)


# 處決動畫揮到最重的那一棒才爆發
func _execution_impact() -> void:
	_play_sfx("counter_slice", 2.0)
	_play_sfx("zzz_parry_clang", 0.6, 0.92)
	hitstop_timer = 0.14
	arena_shake = 16.0
	vfx_renderer.trigger_arena_counter_burst(b_pos + Vector2(0, -68), Vector2(40, 440), Vector2(1240, 560))
	_spawn_sparks(b_pos + Vector2(0, -68), 44, Color(1.0, 0.85, 0.25), 440.0)
	_spawn_float_text(b_pos + Vector2(0, -177), "★ 處決成功！+1 血格 ★", Color(1.0, 0.90, 0.25))
	b_vel.x = float(p_facing) * 420.0
	if b_nodes <= 0:
		pending_victory = true
		slowmo_t = 0.75
	else:
		# Enter Phase 2 Overclock Mode!
		b_phase = 2
		_set_boss_stagger(1.15)
		b_brain.enter_phase2()
		slowmo_t = 0.30
		_spawn_float_text(Vector2(VIEW_W * 0.5, 220.0), "⚡ 銀狼超頻 第二階段", Color(0.55, 0.88, 1.0))


# ==============================================================================
# BOSS SILVER WOLF 2-PHASE MUGEN AI & 4 AUTHENTIC ATTACKS
# ==============================================================================

func _add_boss_posture(amount: float) -> void:
	if b_state in ["broken", "executed"]:
		return
	b_posture = clampf(b_posture + amount * (T.PHASE2_POSTURE if b_phase >= 2 else 1.0), 0.0, 100.0)
	if b_posture >= 100.0 and not closeup_active:
		_enter_boss_broken()


func _set_boss_stagger(dur: float) -> void:
	b_state = "stagger"
	b_state_t = 0.0
	b_state_dur = dur
	b_glint_t = -1.0
	b_floor_y = GROUND_Y


func _enter_boss_broken() -> void:
	b_state = "broken"
	b_state_t = 0.0
	b_state_dur = T.BROKEN_TIME
	b_vel = Vector2.ZERO
	b_floor_y = GROUND_Y
	b_glint_t = -1.0
	vfx_renderer.telegraph_active = false
	active_beams.clear()
	active_cubes.clear()
	active_waves.clear()
	_clear_extra()
	hitstop_timer = maxf(hitstop_timer, 0.12)
	arena_shake = maxf(arena_shake, 9.0)
	_play_sfx("zzz_light_parry", 1.2, 0.80)
	_spawn_sparks(b_pos + Vector2(0, -71), 30, Color(1.0, 0.40, 0.25), 340.0)
	_spawn_float_text(b_pos + Vector2(0, -169), "軀幹擊破！按 [J] 處決！", Color(1.0, 0.36, 0.28))


func _face_player() -> void:
	b_facing = -1 if p_pos.x <= b_pos.x else 1


func _start_boss_attack(kind: String) -> void:
	b_state = kind
	b_attack_kind = kind
	b_next = ""
	b_result = "miss"
	b_state_t = 0.0
	b_hit_done = false
	b_telegraph_played = false
	b_blink_done = false
	b_beams_spawned = false
	b_beam_waves = 0
	b_cubes_spawned = 0
	b_next_cube_t = T.CUBE_FIRST
	b_swing_i = -1
	b_clash_streak = 0
	b_deflect_t = 0.0
	b_leap_to = Vector2.INF
	b_attack_id += 1
	b_glint_t = -1.0
	vfx_renderer.telegraph_active = false
	_face_player()
	match kind:
		"slash":
			# 先追到刀的距離內，再停下來擺出預備動作
			b_state = "approach"
			b_state_dur = 1.10
			if absf(p_pos.x - b_pos.x) <= T.SLASH_START_DIST and absf(p_pos.y - b_pos.y) < 130.0:
				_begin_slash()
		"leap":
			b_vel.x = 0.0
			b_state_dur = T.LEAP_CROUCH + T.LEAP_TIME[b_phase - 1] + 0.18
		"sp1_beams":
			b_vel.x = -float(b_facing) * 560.0 # 後跳拉開 = 預告遠程
			b_state_dur = 1.80 if b_phase == 1 else 2.50
		"sp2_blink":
			b_vel.x = 0.0
			b_blink_delay = T.BLINK_DELAYS[b_phase - 1][randi() % T.BLINK_DELAYS[b_phase - 1].size()]
			b_state_dur = T.BLINK_AT + b_blink_delay + 0.20
		"sp3_cubes":
			b_vel.x = 0.0
			b_state_dur = T.CUBE_FIRST + T.CUBE_GAP[b_phase - 1] + T.CUBE_GIANT_GAP + 0.75
		"wave":
			b_vel.x = 0.0
			b_swing_i = -1
			b_glint_i = -1
			_begin_wave_count()
		"backstep":
			b_state_dur = 0.34
			b_vel.x = -float(b_facing) * T.BACKSTEP_SPEED
			_play_sfx("slash_light", -3.0, 1.35)
			_spawn_sparks(b_pos + Vector2(0, -61), 10, Color(0.55, 0.45, 1.0), 180.0)
		_:
			_start_extra(kind)
	if kind == "wave":
		_log_route("wave%d" % b_wave_count)
	elif kind != "slash":
		_log_route(kind)


func _start_glint(kind: int) -> void:
	b_glint_t = 0.0
	b_glint_kind = kind
	_play_sfx("zzz_telegraph_flash", -9.0 if kind == GLINT_GOLD else -7.0, 1.35 if kind == GLINT_GOLD else 0.80)


# 出招後的破綻：玩家的反擊時間，軀幹傷害加倍
func _enter_recover(dur: float) -> void:
	b_state = "recover"
	b_state_t = 0.0
	b_state_dur = dur
	b_glint_t = -1.0


func _decide_next_attack() -> void:
	b_chain = 0
	b_want_pattern = ""
	b_route.clear()
	var dist: float = absf(p_pos.x - b_pos.x)
	var move: String = b_brain.decide({
		"dist": dist,
		"on_platform": _floor_below(p_pos) < GROUND_Y - 1.0 and p_pos.y < GROUND_Y - 60.0,
		"pressure": b_pressure_hits,
		"phase": b_phase,
		"drones_out": not b_drones.is_empty(),
		"cornered": b_pos.x < 190.0 or b_pos.x > VIEW_W - 190.0,
	})
	_start_boss_attack(move)
	if move == "backstep":
		b_pressure_hits = 0


func _step_boss(dt: float) -> void:
	var lo: float = 90.0
	var hi: float = VIEW_W - 90.0
	b_pos.x = clampf(b_pos.x + b_vel.x * dt, lo, hi)
	b_vel.x = move_toward(b_vel.x, 0.0, 1150.0 * dt)
	# 連刀追擊時停在玩家面前，不會衝過頭疊在一起
	if b_state == "slash" and absf(p_pos.x - b_pos.x) < 92.0 and (p_pos.x - b_pos.x) * b_vel.x > 0.0:
		b_vel.x = 0.0
	if b_pos.y < b_floor_y:
		b_vel.y += T.GRAVITY_FALL * dt
		b_pos.y = minf(b_floor_y, b_pos.y + b_vel.y * dt)
	else:
		b_pos.y = b_floor_y
		b_vel.y = 0.0
	b_ghost_cd = maxf(0.0, b_ghost_cd - dt)
	b_pressure_t = maxf(0.0, b_pressure_t - dt)
	b_deflect_t = maxf(0.0, b_deflect_t - dt)
	if b_pressure_t <= 0.0:
		b_pressure_hits = 0
	b_brain.tick(dt)
	if b_glint_t >= 0.0:
		b_glint_t += dt
		if b_glint_t > T.GLINT_LEAD:
			b_glint_t = -1.0

	# Subtle Phase 2 Overclock ambient glitch sparks
	if b_phase >= 2 and not b_state in ["broken", "executed"] and randf() < dt * 10.0:
		_spawn_sparks(b_pos + Vector2(randf_range(-28, 28), randf_range(-95, -18)), 1, Color(0.45, 0.90, 1.0), 75.0)

	var ph: int = b_phase - 1
	b_state_t += dt
	match b_state:
		"idle", "dash":
			_face_player()
			b_ai_cd -= dt
			if absf(p_pos.x - b_pos.x) > T.IDLE_DIST:
				b_state = "dash"
				_boss_run(T.CHASE_SPEED[ph])
			else:
				b_state = "idle"
			if b_ai_cd <= 0.0 and p_state != "execute":
				_decide_next_attack()
		"approach":
			_face_player()
			if absf(p_pos.x - b_pos.x) <= T.SLASH_START_DIST and absf(p_pos.y - b_pos.y) < 130.0:
				_begin_slash()
			elif b_state_t >= b_state_dur:
				# 追不到就不空揮，改用躍斬
				_start_boss_attack("leap")
			else:
				_boss_run(T.APPROACH_SPEED[ph])
		"backstep":
			if b_ghost_cd <= 0.0:
				b_ghost_cd = 0.055
				_spawn_afterimage("sw_backstep_0", b_pos, b_facing, true, T.BOSS_SCALE, Color(0.68, 0.38, 1.0, 0.50), 0.20)
			if b_state_t >= b_state_dur:
				_derive("miss") # 拉開距離後接什麼，看派生表
		"slash":
			_step_boss_slash(ph)
		"leap":
			_step_boss_leap(ph)
		"sp1_beams":
			_step_boss_beams(ph)
		"sp2_blink":
			_step_boss_blink(ph)
		"wave":
			_step_boss_wave()
		"sp3_cubes":
			_step_boss_cubes(ph)
		"recover", "stagger":
			if b_state_t >= b_state_dur:
				_boss_to_idle(T.THINK_TIME[ph])
		"broken":
			if b_state_t >= b_state_dur:
				b_posture = 55.0
				_boss_to_idle(0.75)
		_:
			_step_extra(ph, dt)


func _boss_to_idle(think: float) -> void:
	b_state = "idle"
	b_state_t = 0.0
	b_floor_y = GROUND_Y
	b_ai_cd = think


func _boss_run(speed: float) -> void:
	b_vel.x = float(b_facing) * speed
	if b_ghost_cd <= 0.0:
		b_ghost_cd = 0.075
		_spawn_afterimage("sw_dash_0", b_pos, b_facing, true, T.BOSS_SCALE, Color(0.42, 0.85, 1.0, 0.45), 0.18)


# 一輪平砍：先排好每一刀的時間點，節奏會變，不能閉眼按
# 一輪平砍：一刀或三刀，型態和節奏寫在 boss_combos.gd
func _begin_slash(first_at: float = -1.0, pattern: String = "") -> void:
	b_pattern = Combos.pick_pattern(pattern if not pattern.is_empty() else b_want_pattern)
	b_want_pattern = ""
	b_state = "slash"
	b_attack_kind = "slash"
	b_state_t = 0.0
	b_attack_id += 1
	b_next = ""
	b_result = "miss"
	_log_route(b_pattern)
	_face_player()
	# 三刀的前搖會先後撤半步，和一刀的原地高舉明顯不同
	b_vel.x = 0.0 if b_pattern == "one" or first_at > 0.0 else -float(b_facing) * 230.0
	b_strikes = Combos.strike_times(b_pattern, b_phase, first_at)
	if first_at <= 0.0:
		var vary: float = randf() * T.SLASH_WINDUP_VARY
		for i in range(b_strikes.size()):
			b_strikes[i] += vary
	b_strike_i = 0
	b_glint_i = -1
	b_swing_i = -1
	b_state_dur = 99.0


# 決定下一招。回傳 "end" 代表收招。
func _pick_next(result: String) -> String:
	var from: String = b_pattern if b_attack_kind == "slash" else b_attack_kind
	if from == "wave":
		from = "wave%d" % b_wave_count # 放了幾道，會接不同的招
	var blocked: Array = b_brain.on_cooldown()
	if b_floor_y < GROUND_Y - 1.0:
		blocked.append_array(["one", "three", "backstep", "slide"]) # 在台子上不接地面招
	if _floor_below(p_pos) < GROUND_Y - 1.0:
		blocked.append_array(["one", "three", "sp1_beams", "wave", "slide"]) # 打不到台上的人
	_log_route(result)
	return Combos.pick(from, result, b_phase, b_chain, blocked)


func _derive(result: String) -> void:
	if b_next.is_empty():
		b_next = _pick_next(result)
	var next: String = b_next
	b_next = ""
	if next == "end":
		_log_route("end")
		var ph: int = b_phase - 1
		match b_attack_kind:
			"leap": _enter_recover(T.RECOVER_LEAP[ph])
			"wave": _enter_recover(T.RECOVER_WAVE[ph])
			_: _enter_recover(T.RECOVER_SLASH[ph])
		return
	b_chain += 1
	if next in ["one", "three"]:
		b_want_pattern = next
		_start_boss_attack("slash")
	else:
		b_brain.note_used(next)
		_start_boss_attack(next)


func _log_route(step: String) -> void:
	b_route.append(str(Combos.NAMES.get(step, step)))
	if b_route.size() > 14:
		b_route.pop_front()


# 離下一刀落下還有幾秒；沒有要出刀時回傳 INF
func _time_to_strike() -> float:
	match b_state:
		"slash":
			if b_strike_i < b_strikes.size():
				return b_strikes[b_strike_i] - b_state_t
		"leap":
			if not b_hit_done:
				return T.LEAP_CROUCH + T.LEAP_TIME[b_phase - 1] - b_state_t
		"sp2_blink":
			if not b_hit_done:
				return T.BLINK_AT + b_blink_delay - b_state_t
	return _time_to_strike_extra()


func _step_boss_slash(ph: int) -> void:
	# 平砍 (大世界光刃平A)：停步 → 金光 → 出刀，一輪 1～5 刀
	if b_strike_i >= b_strikes.size():
		if b_state_t < b_state_dur:
			return
		_derive(b_result)
		return
	var left: float = _time_to_strike()
	if b_glint_i < b_strike_i and left <= T.GLINT_LEAD:
		b_glint_i = b_strike_i
		_start_glint(GLINT_GOLD)
	var dist: float = absf(p_pos.x - b_pos.x)
	if left > 0.10:
		_face_player()
		if b_strike_i > 0 and dist > 130.0 and left < 0.40:
			b_vel.x = float(b_facing) * 330.0 # 第二刀起邊走邊追
	elif left > 0.0 and dist > 110.0:
		b_vel.x = float(b_facing) * 560.0 # 出刀前踏
	if left > 0.0:
		return
	if b_swing_i < b_strike_i:
		b_swing_i = b_strike_i
		_boss_blade_fx(b_strike_i % 2 == 1)
	var last: bool = b_strike_i == b_strikes.size() - 1
	var result: String = _blade_result(T.SLASH_REACH, T.SLASH_HEIGHT, -left)
	if result == "wait":
		return
	b_strike_i += 1
	b_state_dur = b_state_t + 0.20
	b_result = "miss"
	match result:
		"clash", "perfect":
			b_result = "clash"
			if last:
				b_next = _pick_next("clash")
			_do_clash(last and b_next == "end")
		"hit":
			_log_route("hit")
			_damage_player(b_pos.x)
			_enter_recover(T.RECOVER_AFTER_HIT) # 砍中就收手，不鞭屍


func _step_boss_leap(ph: int) -> void:
	# 躍斬：平砍的追擊版，補足機動力；落地那一刀一樣可以拚
	var air: float = T.LEAP_TIME[ph]
	if b_state_t < T.LEAP_CROUCH:
		_face_player()
		b_leap_from = b_pos
		return
	if b_leap_to == Vector2.INF:
		var ahead: float = p_pos.x + p_vel.x * 0.22
		b_leap_to = _landing_spot(ahead - signf(ahead - b_pos.x) * 105.0)
		b_facing = 1 if p_pos.x >= b_pos.x else -1
		_play_sfx("slash_light", -2.0, 0.80)
		_spawn_sparks(b_pos, 14, Color(0.55, 0.55, 1.0), 220.0)
	var u: float = clampf((b_state_t - T.LEAP_CROUCH) / air, 0.0, 1.0)
	b_floor_y = b_leap_to.y
	b_vel = Vector2.ZERO
	if u < 1.0:
		b_pos = b_leap_from.lerp(b_leap_to, u) - Vector2(0.0, 4.0 * T.LEAP_HEIGHT * u * (1.0 - u))
		if b_ghost_cd <= 0.0:
			b_ghost_cd = 0.06
			_spawn_afterimage(b_cur_sprite_key, b_pos, b_facing, true, T.BOSS_SCALE, Color(0.55, 0.45, 1.0, 0.45), 0.20)
	else:
		b_pos = b_leap_to
	var left: float = _time_to_strike()
	if left <= T.GLINT_LEAD and not b_telegraph_played:
		b_telegraph_played = true
		_face_player()
		_start_glint(GLINT_GOLD)
	if left <= 0.0 and not b_hit_done:
		if b_swing_i < 0:
			b_swing_i = 0
			_boss_blade_fx(true)
			arena_shake = maxf(arena_shake, 6.0)
			_spawn_sparks(b_pos, 16, Color(0.85, 0.82, 0.95), 260.0)
		var result: String = _blade_result(T.SLASH_REACH, T.SLASH_HEIGHT, -left)
		if result == "wait":
			return
		b_hit_done = true
		match result:
			"clash", "perfect":
				b_result = "clash"
				b_next = _pick_next("clash")
				_do_clash(b_next == "end")
			"hit":
				_log_route("hit")
				_damage_player(b_pos.x)
				_enter_recover(T.RECOVER_AFTER_HIT)
	if b_state == "leap" and b_hit_done and b_state_t >= b_state_dur:
		_derive(b_result)


# 找落腳點：玩家在台上就落在台上，並夾在台子或場地範圍內
func _landing_spot(want_x: float) -> Vector2:
	var y: float = _floor_below(p_pos)
	var lo: float = 100.0
	var hi: float = VIEW_W - 100.0
	for plat in PLATFORMS:
		if is_equal_approx(plat.position.y, y) and p_pos.x >= plat.position.x - 12.0 and p_pos.x <= plat.end.x + 12.0:
			lo = plat.position.x
			hi = plat.end.x
	return Vector2(clampf(want_x, lo, hi), y)


func _boss_blade_fx(alt: bool) -> void:
	_play_sfx("slash_light", -0.8, 1.10 if alt else 0.90)
	vfx_renderer.trigger_arena_slash(b_pos + Vector2(float(b_facing) * 62.0, -76.0), float(b_facing), Color(0.66, 0.42, 1.0) if alt else Color(0.35, 0.80, 1.0), 138.0, true)


# 銀狼的刀落下時的結果：clash / perfect / hit / dodge / miss，wait = 球棒差一點點就到，再等一下
func _blade_result(reach: float, height: float, late: float) -> String:
	var ahead: float = (p_pos.x - b_pos.x) * float(b_facing)
	if p_state == "execute" or ahead < -40.0 or ahead > reach or absf(p_pos.y - b_pos.y) > height:
		return "miss"
	var timing: String = _swing_timing(late)
	if timing != "":
		return timing
	if p_state == "roll" and p_invuln_timer > 0.0:
		_trigger_perfect_dodge()
		return "dodge"
	return "hit" if p_invuln_timer <= 0.0 else "miss"


# 這一棒和對方攻擊的時間差：perfect / clash / wait (再等一下就到) / 空字串 = 沒對上
func _swing_timing(late: float) -> String:
	if p_state == "attack":
		var on: float = float(p_atk["on"])
		if p_swing_fresh and p_state_t < on and on - p_state_t <= T.CLASH_LATE - late:
			return "wait"
		# 銀狼落刀後才打開的判定，以打開的那一刻計算
		var open_for: float = p_state_t - on
		if open_for >= 0.0 and open_for <= (T.CLASH_WINDOW if p_swing_fresh else T.CLASH_WINDOW_MASH):
			return "perfect" if p_swing_fresh and open_for <= T.CLASH_PERFECT else "clash"
	return ""


# 拚刀：雙方刀刃相撞。final = 拚贏這輪最後一刀，銀狼被彈開
func _do_clash(final: bool) -> void:
	engage_idle_timer = 0.0
	b_clash_streak += 1
	p_clash_t = 0.45
	p_last_swing_t = INF # 拚刀成功，下一棒重新算看準
	p_facing = 1 if b_pos.x >= p_pos.x else -1
	p_attack_hit_boss = true # 這一棒已經用在拚刀
	# 拚完立刻能出下一棒，才跟得上她的連刀；連拚時固定用兩種快棒交替
	p_state_t = maxf(p_state_t, float(p_atk["cancel"]))
	p_combo_step = 1 if p_combo_step == 1 else 0
	p_combo_reset_t = 0.8
	p_vel.x = 0.0
	p_recoil = -float(p_facing) * (T.CLASH_PUSH if not final else T.CLASH_PUSH * 0.6)
	b_vel.x = float(p_facing) * (T.CLASH_PUSH if not final else T.CLASH_FINAL_PUSH)
	p_invuln_timer = maxf(p_invuln_timer, 0.10)
	slash_arcs.clear()
	var heat: int = mini(b_clash_streak - 1, 4)
	hitstop_timer = (0.13 if final else 0.085)
	arena_shake = maxf(arena_shake, 12.0 if final else 7.0 + float(heat))
	var at := Vector2((p_pos.x + b_pos.x) * 0.5, minf(p_pos.y, b_pos.y) - 74.0)
	_play_sfx("zzz_light_parry", 0.6, 1.0 + 0.06 * float(heat))
	if final:
		_play_sfx("clash_metal", 0.5, 0.85)
	var gold := Color(1.0, 0.78, 0.25)
	var blade := Color(0.55, 0.48, 1.0)
	vfx_renderer.trigger_arena_clash(at, gold if p_facing > 0 else blade, blade if p_facing > 0 else gold)
	_spawn_sparks(at, 24 + heat * 5, Color(1.0, 0.88, 0.35), 380.0 + 40.0 * float(heat))
	_spawn_sparks(at, 16, Color(0.45, 0.94, 1.0), 320.0)
	if final:
		_enter_recover(T.RECOVER_CLASH_WIN)
		_add_boss_posture(T.POSTURE_CLASH_FINAL + T.POSTURE_CLASH_STEP * float(heat))
	else:
		_add_boss_posture(T.POSTURE_CLASH + T.POSTURE_CLASH_STEP * float(heat))


# 待機時被平砍，銀狼會同時出刀拚回來，接著換她搶攻
func _try_boss_deflect() -> bool:
	if not b_state in ["idle", "dash", "approach"] or p_attack_is_charged or b_pos.y != b_floor_y:
		return false
	if randf() > T.DEFLECT_CHANCE[b_phase - 1]:
		return false
	_face_player()
	b_chain = 0
	b_route.clear()
	_begin_slash(0.46)
	b_deflect_t = 0.16
	_boss_blade_fx(false)
	_do_clash(false)
	return true


# 動作影格跟著判定時間走，改數值時畫面會自動對上
func _boss_attack_frame() -> String:
	match b_state:
		"slash":
			if b_deflect_t > 0.0:
				return "sw_slash_1"
			var left: float = _time_to_strike()
			var since: float = b_state_t - b_strikes[b_strike_i - 1] if b_strike_i > 0 else INF
			if since < 0.15 or left == INF:
				return ("sw_slash_2" if b_strike_i % 2 == 0 else "sw_slash_1") if since < 0.15 else "sw_slash_rec"
			if left <= 0.03:
				return "sw_slash_1" if b_strike_i % 2 == 0 else "sw_slash_2"
			if b_strike_i == 0 and b_pattern != "one" and left > 0.14:
				return "sw_slash_rec" # 三刀：壓低身體、刀收在身後
			return "sw_slash_windup" # 一刀：高舉過頭
		"leap":
			if b_state_t < T.LEAP_CROUCH:
				return "sw_blink_0"
			var to_hit: float = _time_to_strike()
			if to_hit <= 0.03 or b_hit_done:
				return "sw_slash_2"
			return "sw_dash_0" if to_hit > T.GLINT_LEAD else "sw_slash_windup"
		"wave":
			if b_wave_hop and b_state_t < T.BEAM_HOP:
				return "sw_backstep_0"
			var just: float = T.WAVE_SWING_HOLD if b_wave_fired == 0 else b_state_t - b_wave_last_t
			if just < T.WAVE_SWING_HOLD:
				return "sw_slash_2" if b_wave_fired % 2 == 0 else "sw_slash_1"
			if b_wave_fired >= b_wave_count:
				return "sw_slash_rec"
			return "sw_slash_windup"
		"sp1_beams":
			if b_state_t < T.BEAM_HOP:
				return "sw_backstep_0"
			return "sw_cannon_aim" if not b_beams_spawned else "sw_cannon_fire"
		"sp2_blink":
			if b_state_t < T.BLINK_AT:
				return "sw_blink_0"
			if b_state_t < T.BLINK_AT + b_blink_delay * 0.55:
				return "sw_blink_1"
			return "sw_slash_windup" if not b_hit_done else "sw_slash_1"
		"sp3_cubes":
			return "sw_cannon_aim" if b_cubes_spawned == 0 else ("sw_cannon_fire" if b_state_t < b_next_cube_t - 0.45 or b_cubes_spawned >= 3 else "sw_cannon_aim")
		"recover":
			if b_state_dur == T.RECOVER_AFTER_HIT and b_state_t < 0.20:
				return "sw_slash_1" if b_swing_i % 2 == 0 else "sw_slash_2" # 砍中後停在揮刀姿勢
			return "sw_stagger_1" if b_result == "clash" and b_state_dur >= T.RECOVER_CLASH_WIN and b_state_t < 0.40 else ("sw_slash_rec" if b_attack_kind in ["slash", "leap", "sp2_blink"] else "sw_break_0")
	return _extra_frame()


# 前搖的身體動作：x = 前傾(+)/後仰(-) 角度，y = 蹲低程度 0～1，z = 左右抖動，w = 離地高度
func _boss_pose() -> Vector4:
	match b_state:
		"slash":
			var left: float = _time_to_strike()
			if left == INF or left <= 0.03 or b_deflect_t > 0.0:
				return Vector4(0.10, 0.0, 0.0, 0.0)
			if b_strike_i == 0 and b_pattern != "one" and left > 0.14:
				return Vector4(0.16, 0.45, 0.0, 0.0)
			var hold: float = clampf((b_state_t - (b_strikes[b_strike_i - 1] if b_strike_i > 0 else 0.0)) / 0.45, 0.0, 1.0)
			return Vector4(-0.20 * hold, 0.0, 0.0, 0.0) # 舉越久仰越後，慢刀看得出來
		"leap":
			if b_state_t < T.LEAP_CROUCH:
				return Vector4(0.06, clampf(b_state_t / T.LEAP_CROUCH, 0.0, 1.0), 0.0, 0.0)
			return Vector4(0.22 if _time_to_strike() > T.GLINT_LEAD else -0.12, 0.0, 0.0, 0.0)
		"wave":
			if b_wave_hop and b_state_t < T.BEAM_HOP:
				return Vector4(-0.10, 0.0, 0.0, sin(b_state_t / T.BEAM_HOP * PI) * 46.0)
			if b_wave_fired < b_wave_count:
				return Vector4(-0.14, 0.10, 1.6, 0.0) # 舉刀蓄力，身體微微震動
			return Vector4(0.12, 0.0, 0.0, 0.0)
		"sp1_beams":
			if b_state_t < T.BEAM_HOP:
				return Vector4(-0.10, 0.0, 0.0, sin(b_state_t / T.BEAM_HOP * PI) * 46.0)
		"sp2_blink":
			if b_state_t < T.BLINK_AT:
				return Vector4(0.0, 0.35, 7.0, 0.0) # 故障抖動 = 要閃現了
			if not b_hit_done:
				return Vector4(-0.22 * clampf((b_state_t - T.BLINK_AT) / b_blink_delay, 0.0, 1.0), 0.0, 0.0, 0.0)
		"sp3_cubes":
			if b_state_t < T.CUBE_FIRST + 0.12:
				return Vector4(-0.34, 0.15, 0.0, 0.0) # 仰身把炮口抬向天空
	return _extra_pose()


# 玩家攻擊影格同樣跟著判定時間
func _player_attack_frame() -> String:
	var on: float = float(p_atk["on"])
	var off: float = float(p_atk["off"])
	var heavy: bool = p_attack_is_charged or p_combo_step == 3
	if p_state_t < on - 0.01:
		return "stelle_charge_1" if heavy and p_state_t < on * 0.5 else "stelle_atk_windup"
	if p_state_t <= off + 0.09:
		return str(p_atk_sprite)
	return "stelle_roll_3" if heavy else ("stelle_jump" if not p_on_ground else "stelle_guard_1")


# ==============================================================================
# 特殊技能：劍氣波 — 強化武器後連續揮出 1～4 道劍氣
# ==============================================================================

func _begin_wave_count() -> void:
	var w: Array = Combos.WAVE_COUNT_WEIGHTS[b_phase - 1]
	var total: float = 0.0
	for x in w:
		total += float(x)
	var r: float = randf() * total
	b_wave_count = 4
	for i in range(w.size()):
		r -= float(w[i])
		if r < 0.0:
			b_wave_count = i + 1
			break
	b_wave_fired = 0
	b_wave_next_t = T.WAVE_CHARGE[b_phase - 1]
	b_state_dur = 99.0
	# 貼太近就先後跳拉開，劍氣才有距離讓人反應
	b_wave_hop = absf(p_pos.x - b_pos.x) < T.WAVE_MIN_DIST
	if b_wave_hop:
		b_wave_next_t += T.BEAM_HOP
		b_vel.x = -float(b_facing) * T.BACKSTEP_SPEED


func _step_boss_wave() -> void:
	var left: float = b_wave_next_t - b_state_t
	if b_wave_fired < b_wave_count:
		if left > 0.08:
			_face_player()
		# 強化武器：像素光點往刀身聚集
		if not (b_wave_hop and b_state_t < T.BEAM_HOP) and randf() < 0.75:
			var sword: Vector2 = _wave_sword_pos()
			var ofs := Vector2.from_angle(randf() * TAU) * randf_range(46.0, 96.0)
			particles.append({"pos": sword + ofs, "vel": -ofs * 4.2, "life": 0.0, "max_life": 0.22, "size": 6.0, "col": Color(0.72, 0.45, 1.0) if randf() < 0.5 else Color(0.35, 0.92, 1.0)})
		if b_glint_i < b_wave_fired and left <= T.GLINT_LEAD:
			b_glint_i = b_wave_fired
			_start_glint(GLINT_GOLD)
		if left <= 0.0:
			b_wave_fired += 1
			b_wave_last_t = b_state_t
			_fire_wave()
			var gaps: Array = Combos.WAVE_GAPS
			b_wave_next_t = b_state_t + float(gaps[randi() % gaps.size()])
			if b_wave_fired >= b_wave_count:
				b_state_dur = b_state_t + T.WAVE_END_LAG
		return
	if b_state_t >= b_state_dur:
		# 不等劍氣飛完就銜接下一招：人和劍氣一前一後夾擊
		_derive("miss")


func _wave_sword_pos() -> Vector2:
	return b_pos + Vector2(-float(b_facing) * 58.0, -106.0)


func _fire_wave() -> void:
	_play_sfx("counter_slice", -7.0, 1.25 + 0.08 * float(b_wave_fired))
	_play_sfx("slash_light", -1.0, 0.80)
	b_vel.x = -float(b_facing) * 90.0
	arena_shake = maxf(arena_shake, 3.5)
	active_waves.append({
		"pos": Vector2(b_pos.x + float(b_facing) * 104.0, b_pos.y - T.WAVE_HEIGHT * 0.5),
		"floor": b_pos.y,
		"dir": float(b_facing),
		"speed": T.WAVE_SPEED[b_phase - 1],
		"t": 0.0,
		"seed": randi() % 997,
		"late": -1.0, # 碰到玩家後過了多久 (等球棒差一點點的情況)
		"done": false,
	})
	_spawn_sparks(b_pos + Vector2(float(b_facing) * 70.0, -70.0), 12, Color(0.55, 0.60, 1.0), 260.0)


# 最近一道衝著玩家來的劍氣還要幾秒碰到；沒有就回傳 INF
func _time_to_wave() -> float:
	var best: float = INF
	for w in active_waves:
		if bool(w["done"]) or absf(p_pos.y - float(w["floor"])) > T.WAVE_HEIGHT * T.WAVE_JUMP:
			continue
		var gap: float = (p_pos.x - float(w["pos"].x)) * float(w["dir"]) - T.WAVE_CONTACT
		if gap > -30.0:
			best = minf(best, maxf(0.0, gap) / float(w["speed"]))
	return best


func _step_waves(dt: float) -> void:
	for i in range(active_waves.size() - 1, -1, -1):
		var w: Dictionary = active_waves[i]
		w["t"] += dt
		if float(w["late"]) < 0.0: # 等待判定的瞬間劍氣停在面前
			w["pos"] += Vector2(float(w["dir"]) * float(w["speed"]) * dt, 0.0)
		var pos: Vector2 = w["pos"]
		if pos.x < -180.0 or pos.x > VIEW_W + 180.0:
			active_waves.remove_at(i)
			continue
		if bool(w["done"]) or p_state == "execute":
			continue
		var gap: float = (p_pos.x - pos.x) * float(w["dir"]) - T.WAVE_CONTACT
		if gap > 0.0 or gap < -(T.WAVE_CONTACT + 60.0):
			continue
		# 跳得夠高或站在台上就從頭上過去
		if float(w["floor"]) - p_pos.y > T.WAVE_HEIGHT * T.WAVE_JUMP or p_pos.y - float(w["floor"]) > 40.0:
			continue
		w["late"] = maxf(0.0, float(w["late"])) + (dt if float(w["late"]) >= 0.0 else 0.0)
		var result: String = _swing_timing(float(w["late"]))
		if result == "wait":
			continue
		w["late"] = -1.0
		if result != "":
			active_waves.remove_at(i)
			_do_wave_clash(w)
		elif p_state == "roll" and p_invuln_timer > 0.0:
			w["done"] = true
			_trigger_perfect_dodge()
		elif p_invuln_timer > 0.0:
			w["done"] = true
		else:
			active_waves.remove_at(i)
			_damage_player(pos.x, "被劍氣波斬中! -1 血格")
		if active_waves.is_empty():
			return # 打滿軀幹時場上會被清空


# 一棒劈開劍氣
func _do_wave_clash(w: Dictionary) -> void:
	engage_idle_timer = 0.0
	p_clash_t = 0.45
	p_last_swing_t = INF
	p_facing = -1 if float(w["dir"]) > 0.0 else 1
	p_attack_hit_boss = true
	p_state_t = maxf(p_state_t, float(p_atk["cancel"]))
	p_combo_step = 1 if p_combo_step == 1 else 0
	p_combo_reset_t = 0.8
	p_vel.x = 0.0
	p_recoil = float(w["dir"]) * 130.0
	slash_arcs.clear()
	hitstop_timer = 0.06
	arena_shake = maxf(arena_shake, 6.0)
	var at := Vector2(p_pos.x + float(p_facing) * 46.0, p_pos.y - 64.0)
	_play_sfx("zzz_light_parry", -0.6, 1.18)
	# 碎成往兩側飛散的像素塊
	for i in range(54):
		particles.append({"pos": at + Vector2(0.0, randf_range(-96.0, 60.0)), "vel": Vector2(float(w["dir"]) * randf_range(60.0, 420.0), randf_range(-260.0, 160.0)), "life": 0.0, "max_life": randf_range(0.22, 0.46), "size": randf_range(7.0, 14.0), "col": [Color(0.62, 0.36, 1.0), Color(0.30, 0.90, 1.0), Color(0.92, 0.96, 1.0)][i % 3]})
	_spawn_sparks(at, 12, Color(1.0, 0.88, 0.35), 320.0)
	_add_boss_posture(T.POSTURE_WAVE)


# 像素劍氣：月牙形，前緣白、中段青、尾端紫，後面拖著剝落的方塊
func _draw_waves() -> void:
	const PX: float = 6.0
	for w in active_waves:
		var dir: float = float(w["dir"])
		var base: Vector2 = (w["pos"] / PX).round() * PX
		var rows: int = int(T.WAVE_HEIGHT / PX / 2.0)
		var grow: float = clampf(float(w["t"]) / 0.10, 0.35, 1.0)
		var frame: int = int(float(w["t"]) * 24.0)
		var sd: int = int(w["seed"])
		for gy in range(-rows, rows + 1):
			var k: float = float(gy) / (float(rows) * grow)
			if absf(k) > 1.0:
				continue
			var front: int = int(round(-k * k * 19.0)) # 0 = 最前緣，兩端往後彎
			var thick: int = maxi(2, int(round((1.0 - k * k) * 12.0)))
			for c in range(thick + 9):
				var col: Color
				if c <= thick / 7:
					col = Color(0.97, 0.99, 1.0)
				elif c <= thick * 2 / 5:
					col = Color(0.42, 0.94, 1.0)
				elif c <= thick * 3 / 4:
					col = Color(0.60, 0.40, 1.0)
				elif c < thick:
					col = Color(0.42, 0.22, 0.90)
				else:
					# 尾端剝落的像素，每格畫面閃動
					if hash(Vector4i(gy, c, frame / 2, sd)) % 100 > 56 - (c - thick) * 6:
						continue
					col = Color(0.50, 0.30, 1.0, 0.85 - 0.08 * float(c - thick))
				fx_2d_draw.draw_rect(Rect2(base + Vector2(dir * float(front - c) * PX - PX * 0.5, float(gy) * PX - PX * 0.5), Vector2(PX, PX)), col)
		# 貼地的光痕，看得出它走在哪個高度
		var fy: float = float(w["floor"])
		for j in range(18):
			if hash(Vector3i(j, frame, sd)) % 3 != 0:
				fx_2d_draw.draw_rect(Rect2(base.x - dir * float(j) * PX * 2.0 - PX, fy - PX, PX * 2.0, PX), Color(0.40, 0.85, 1.0, 0.9 - 0.045 * float(j)))


# 強化中的刀身光暈 (像素化)
func _draw_wave_charge() -> void:
	if b_state != "wave" or b_wave_fired >= b_wave_count or (b_wave_hop and b_state_t < T.BEAM_HOP):
		return
	if b_wave_fired > 0 and b_state_t - b_wave_last_t < T.WAVE_SWING_HOLD:
		return # 正在揮出，刀不在頭上
	const PX: float = 5.0
	var start: float = T.BEAM_HOP if b_wave_hop else 0.0
	var k: float = clampf((b_state_t - start) / T.WAVE_CHARGE[b_phase - 1], 0.0, 1.0)
	var sword: Vector2 = _wave_sword_pos()
	var axis := Vector2(-float(b_facing) * 0.64, -0.77)
	var flick: int = int(sim_time * 24.0)
	for i in range(-5, 7):
		var width: int = 1 + int(k * 2.6 * (1.0 - absf(float(i) - 1.5) / 8.0))
		for c in range(-width, width + 1):
			if absi(c) == width and hash(Vector3i(i, c, flick)) % 3 == 0:
				continue
			var at: Vector2 = ((sword + axis * float(i) * PX * 1.2) / PX).round() * PX + Vector2(float(c) * PX, 0.0)
			fx_2d_draw.draw_rect(Rect2(at - Vector2(PX, PX) * 0.5, Vector2(PX, PX)), Color(0.94, 0.98, 1.0, 0.9 * k) if c == 0 else (Color(0.40, 0.92, 1.0, 0.65 * k) if absi(c) < width else Color(0.60, 0.34, 1.0, 0.50 * k)))


func _step_boss_beams(ph: int) -> void:
	# 特攻1: 戰鬥進場一排光束 (無特寫；翻滾無敵或跳上台子躲開)
	if not b_telegraph_played and b_state_t >= T.BEAM_HOP:
		b_telegraph_played = true
		_start_glint(GLINT_BLUE)
	var waves: int = 1 if ph == 0 else 2
	if b_beam_waves < waves and b_state_t >= T.BEAM_HOP + T.BEAM_CAST[ph] + float(b_beam_waves) * 0.80:
		var reverse: bool = b_beam_waves == 1
		b_beam_waves += 1
		b_beams_spawned = true
		_play_sfx("panel_slam", -1.0, 1.25)
		for i in range(5):
			var bx: float = clampf(p_pos.x - 240.0 + float(i) * 120.0, 60.0, VIEW_W - 60.0)
			active_beams.append({
				"x": bx,
				"w": 54.0,
				"t": -float(4 - i if reverse else i) * T.BEAM_STAGGER,
				"warn_dur": T.BEAM_WARN,
				"fire_dur": T.BEAM_FIRE,
				"hit_done": false,
			})
	if b_state_t >= b_state_dur:
		_enter_recover(T.RECOVER_BEAMS[ph])


func _step_boss_blink(ph: int) -> void:
	# 特攻2: 戰鬥平A — 閃現繞背 > 揮舞光刃 (完美彈反觸發漫畫格特寫)
	var strike: float = T.BLINK_AT + b_blink_delay
	if b_state_t >= T.BLINK_AT and not b_blink_done:
		b_blink_done = true
		_spawn_afterimage("sw_blink_0", b_pos, b_facing, true, T.BOSS_SCALE, Color(0.58, 0.35, 1.0, 0.72), 0.28)
		_spawn_sparks(b_pos + Vector2(0, -71), 18, Color(0.65, 0.40, 1.0), 230.0)
		# 玩家在台上就跟著上台，台子不是安全區
		var want: float = p_pos.x - float(p_facing) * 118.0
		b_pos = _landing_spot(want)
		if absf(b_pos.x - p_pos.x) < 70.0:
			b_pos = _landing_spot(p_pos.x + float(p_facing) * 118.0) # 背後沒位置就改到正面
		b_floor_y = b_pos.y
		b_vel = Vector2.ZERO
		_face_player()
		_spawn_sparks(b_pos + Vector2(0, -71), 20, Color(0.35, 0.92, 1.0), 250.0)
		_play_sfx("zzz_telegraph_flash", 1.5)

	if b_blink_done and not b_hit_done:
		if b_state_t < strike - 0.12:
			_face_player()
		vfx_renderer.telegraph_active = true
		vfx_renderer.telegraph_pos = b_pos + Vector2(0, -86)
		vfx_renderer.telegraph_t = clampf((b_state_t - T.BLINK_AT) / b_blink_delay, 0.0, 1.0)

	if b_state_t >= strike and not b_hit_done:
		vfx_renderer.telegraph_active = false
		if b_swing_i < 0:
			b_swing_i = 0
			_boss_blade_fx(true)
		var result: String = _blade_result(T.SLASH_REACH, T.SLASH_HEIGHT, b_state_t - strike)
		if result == "wait":
			return
		b_hit_done = true
		match result:
			"perfect":
				_trigger_parry_closeup()
				return
			"clash":
				# 擋到了但不夠準：照樣拚刀，只是沒有特寫
				_do_clash(false)
				_enter_recover(T.RECOVER_BLINK[ph])
				return
			"hit":
				_damage_player(b_pos.x, "被繞背斬中! -1 血格")
	if b_state == "sp2_blink" and b_state_t >= b_state_dur:
		_enter_recover(T.RECOVER_BLINK[ph])


func _step_boss_cubes(ph: int) -> void:
	# 特攻3: E技能 — 光炮射向玩家頭上 -> 連續砸3個方塊 (第3個變色且巨型, 僅蓄力攻擊可擊回!)
	if not b_telegraph_played and b_state_t >= 0.06:
		b_telegraph_played = true
		_start_glint(GLINT_BLUE)
	if b_cubes_spawned < 3 and b_state_t >= b_next_cube_t:
		b_cubes_spawned += 1
		var is_giant: bool = (b_cubes_spawned == 3)
		if b_cubes_spawned == 1:
			_play_sfx("panel_slam", 0.0, 0.95)
			_spawn_sparks(b_pos + Vector2(float(b_facing) * 48.0, -98.0), 24, Color(0.35, 0.92, 1.0), 290.0)
		b_next_cube_t = b_state_t + (T.CUBE_GIANT_GAP if b_cubes_spawned == 2 else T.CUBE_GAP[ph])
		active_cubes.append({
			"pos": Vector2(clampf(p_pos.x, 120.0, VIEW_W - 120.0), 86.0),
			"vel": Vector2(0.0, 385.0 if is_giant else 470.0),
			"size": 108.0 if is_giant else 58.0,
			"is_giant": is_giant,
			"deflected": false,
			"hit_done": false,
			"spin": 0.0,
		})
		_play_sfx("slash_light", -1.5, 0.72 if is_giant else 1.25)
	if b_state_t >= b_state_dur:
		_enter_recover(T.RECOVER_CUBES[ph])


# ==============================================================================
# HAZARDS: SPECIAL 1 BEAMS & SPECIAL 3 FALLING CUBES + PERFECT DODGE BONUS
# ==============================================================================

func _trigger_perfect_dodge() -> void:
	if p_roll_perfect_done:
		return
	p_roll_perfect_done = true
	engage_idle_timer = 0.0
	_add_boss_posture(T.POSTURE_DODGE)
	hitstop_timer = 0.06
	_play_sfx("zzz_light_parry", -2.0, 1.25)
	_spawn_sparks(p_pos + Vector2(0, -44), 18, Color(0.35, 0.96, 1.0), 260.0)
	_spawn_float_text(p_pos + Vector2(0, -122), "極限閃避!", Color(0.40, 0.98, 1.0))


func _step_beams(dt: float) -> void:
	for i in range(active_beams.size() - 1, -1, -1):
		var bm: Dictionary = active_beams[i]
		bm["t"] += dt
		var t: float = float(bm["t"])
		var wd: float = float(bm["warn_dur"])
		var fd: float = float(bm["fire_dur"])
		if t >= wd and t <= wd + fd:
			if not bool(bm["hit_done"]):
				bm["hit_done"] = true
				_play_sfx("slash_light", -4.0, 1.45)
				arena_shake = maxf(arena_shake, 4.5)
			var bx: float = float(bm["x"])
			var bw: float = float(bm["w"])
			if absf(p_pos.x - bx) < bw * 0.5 + 20.0 and p_pos.y > T.BEAM_TOP:
				if p_state == "roll" and p_invuln_timer > 0.0:
					_trigger_perfect_dodge()
				else:
					_damage_player(bx, "被光束命中! (翻滾或跳台躲避)")
				if active_beams.is_empty():
					return # 閃避打滿軀幹時場上光束已清空
		if t > wd + fd + 0.15:
			active_beams.remove_at(i)


func _step_cubes(dt: float) -> void:
	for i in range(active_cubes.size() - 1, -1, -1):
		var cb: Dictionary = active_cubes[i]
		cb["pos"] += cb["vel"] * dt
		cb["spin"] += dt * (4.8 if bool(cb["deflected"]) else 2.4)
		var pos: Vector2 = cb["pos"]
		var sz: float = float(cb["size"])
		var is_giant: bool = bool(cb["is_giant"])

		if bool(cb["deflected"]):
			if pos.distance_to(b_pos + Vector2(0, -71)) < sz * 0.5 + 62.0:
				active_cubes.remove_at(i) # 先移除再結算：軀幹打滿會清空全部方塊
				_add_boss_posture(T.POSTURE_GIANT_CUBE if is_giant else T.POSTURE_CUBE)
				hitstop_timer = 0.10 if is_giant else 0.05
				arena_shake = 12.0 if is_giant else 5.5
				_play_sfx("counter_slice" if is_giant else "clash_metal", 0.6 if is_giant else -1.0)
				_spawn_sparks(b_pos + Vector2(0, -71), 34 if is_giant else 16, Color(1.0, 0.40, 0.35) if is_giant else Color(0.45, 0.90, 1.0), 360.0)
				if not b_state in ["broken", "executed"]:
					b_vel.x = (1.0 if b_pos.x >= p_pos.x else -1.0) * (340.0 if is_giant else 190.0)
				if active_cubes.is_empty():
					return
				continue
			if pos.x < -80.0 or pos.x > VIEW_W + 80.0 or pos.y < -80.0 or pos.y > VIEW_H + 80.0:
				active_cubes.remove_at(i)
				continue
		else:
			if not bool(cb["hit_done"]) and pos.distance_to(p_pos + Vector2(0, -54)) < sz * 0.5 + 24.0:
				if p_state == "roll" and p_invuln_timer > 0.0:
					_trigger_perfect_dodge()
				else:
					cb["hit_done"] = true
					_damage_player(pos.x, "被巨型變色方塊砸中!" if is_giant else "被數字方塊砸中!")
				if active_cubes.is_empty():
					return
			if pos.y + sz * 0.5 >= GROUND_Y:
				_spawn_sparks(Vector2(pos.x, GROUND_Y - 8.0), 20 if is_giant else 10, Color(1.0, 0.38, 0.45) if is_giant else Color(0.40, 0.85, 1.0), 240.0)
				arena_shake = maxf(arena_shake, 6.5 if is_giant else 2.5)
				active_cubes.remove_at(i)


# ==============================================================================
# UPGRADED AUTO-DEMO AI (High-Level MUGEN-Style Player Showcase!)
# ==============================================================================

func _step_demo_player_ai(dt: float) -> void:
	demo_ai_combo_cd = maxf(0.0, demo_ai_combo_cd - dt)
	if p_state in ["roll", "execute", "hurt"]:
		return

	# 1. Execute broken Silver Wolf immediately!
	if b_state == "broken":
		p_charging_btn = false
		p_charge_hold = 0.0
		if absf(b_pos.x - p_pos.x) > 125.0:
			p_vel.x = (1.0 if b_pos.x > p_pos.x else -1.0) * T.RUN_SPEED
			p_facing = 1 if p_vel.x > 0.0 else -1
			p_state = "run"
		else:
			_trigger_execution()
		return

	# 2. 拚刀：她的刀快落下時揮棒對上去
	var wave_left: float = _time_to_wave()
	var left: float = minf(wave_left, _time_to_strike())
	if left < 0.42 and (wave_left < 0.42 or absf(b_pos.x - p_pos.x) < T.SLASH_REACH + 40.0):
		p_combo_buf = false
		if p_state != "attack":
			p_vel.x = 0.0
			p_state = "idle" if p_on_ground else "jump"
		if left <= demo_ai_clash_lead:
			_try_player_attack(false)
		return

	# Chain buffered 3-hit bat combo smoothly when safe!
	if p_state == "attack":
		if not p_attack_is_charged and p_combo_step in [1, 2] and b_state in ["idle", "dash", "stagger", "recover"] and absf(b_pos.x - p_pos.x) < 165.0:
			p_combo_buf = true
		return

	# 4. Special 1 Beams -> Perfect Roll through wave OR hop onto nearest platform!
	for bm in active_beams:
		var t: float = float(bm["t"])
		var wd: float = float(bm["warn_dur"])
		var fd: float = float(bm["fire_dur"])
		var bx: float = float(bm["x"])
		if t >= wd - 0.14 and t <= wd + fd and absf(p_pos.x - bx) < 62.0 and p_pos.y > T.BEAM_TOP:
			if p_roll_cd <= 0.0:
				p_facing = -1 if p_pos.x > 260.0 else 1
				_try_player_roll()
				return
			else:
				p_vel.x = (-1.0 if p_pos.x <= bx else 1.0) * T.RUN_SPEED
				p_facing = 1 if p_vel.x > 0.0 else -1
				p_state = "run"
				return

	# 5. Special 3 Falling Cubes -> Normal swing for Cubes 1&2, Golden Charged Home-Run for Giant Cube 3!
	for cb in active_cubes:
		if bool(cb["deflected"]):
			continue
		var cpos: Vector2 = cb["pos"]
		var is_giant: bool = bool(cb["is_giant"])
		if is_giant:
			p_facing = 1 if b_pos.x >= p_pos.x else -1
			p_vel.x = 0.0
			if cpos.y >= p_pos.y - 165.0 and p_charge_hold >= CHARGE_THRESHOLD:
				p_charging_btn = false
				_start_player_attack(true)
				p_charge_hold = 0.0
			else:
				p_charging_btn = true
				p_charge_only = true
			return
		else:
			if cpos.y >= p_pos.y - 155.0 and absf(cpos.x - p_pos.x) < 105.0:
				p_charging_btn = false
				p_facing = 1 if b_pos.x >= p_pos.x else -1
				_start_player_attack(false, 1)
				return
			elif absf(cpos.x - p_pos.x) < 140.0:
				p_vel.x = 0.0
				p_state = "idle"
				return

	if p_charging_btn:
		p_charging_btn = false
		p_charge_hold = 0.0
		p_state = "idle"
	if b_state in ["approach", "slash", "leap", "wave", "slide", "djump", "drones", "ult", "sp1_beams", "sp2_blink", "sp3_cubes", "executed"]:
		p_vel.x = 0.0
		p_state = "idle"
		return

	# 6. Neutral Footsies & Proactive 3-Hit Bat Combos!
	var dx: float = b_pos.x - p_pos.x
	p_facing = 1 if dx >= 0.0 else -1
	if absf(dx) > 140.0:
		p_vel.x = float(p_facing) * T.RUN_SPEED * 0.9
		p_state = "run"
	else:
		p_vel.x = 0.0
		p_state = "idle"
		if demo_ai_combo_cd <= 0.0 and b_state in ["idle", "dash", "stagger", "recover"]:
			demo_ai_combo_cd = 0.70
			_start_player_attack(false, 1)


# ==============================================================================
# PARTICLES, ANCHORED SPRITE RENDERING & VISUAL SYNC
# ==============================================================================

func _spawn_sparks(pos: Vector2, count: int, col: Color, speed: float) -> void:
	for i in range(count):
		var ang: float = randf() * TAU
		var spd: float = randf_range(speed * 0.35, speed)
		particles.append({
			"pos": pos,
			"vel": Vector2.from_angle(ang) * spd,
			"life": 0.0,
			"max_life": randf_range(0.18, 0.40),
			"size": randf_range(3.0, 6.5),
			"col": col,
		})


func _spawn_float_text(pos: Vector2, txt: String, col: Color) -> void:
	floating_texts.append({"pos": pos, "text": txt, "col": col, "t": 0.0, "dur": 1.15})


func _step_particles(dt: float) -> void:
	for i in range(afterimages.size() - 1, -1, -1):
		afterimages[i]["t"] += dt
		if float(afterimages[i]["t"]) >= float(afterimages[i]["dur"]):
			afterimages.remove_at(i)
	for i in range(particles.size() - 1, -1, -1):
		var pt: Dictionary = particles[i]
		pt["life"] += dt
		pt["pos"] += pt["vel"] * dt
		pt["vel"] *= 0.92
		pt["vel"].y += 380.0 * dt
		if float(pt["life"]) >= float(pt["max_life"]):
			particles.remove_at(i)
	for i in range(slash_arcs.size() - 1, -1, -1):
		slash_arcs[i]["t"] += dt
		if float(slash_arcs[i]["t"]) >= float(slash_arcs[i]["dur"]):
			slash_arcs.remove_at(i)
	for i in range(floating_texts.size() - 1, -1, -1):
		floating_texts[i]["t"] += dt
		floating_texts[i]["pos"].y -= 36.0 * dt
		if float(floating_texts[i]["t"]) >= float(floating_texts[i]["dur"]):
			floating_texts.remove_at(i)
	vfx_renderer.step_fx(dt)


func _set_active_pill(pid: String) -> void:
	for p in PHASE_PILLS:
		var k: String = str(p["id"])
		var active: bool = (k == pid)
		var sb: StyleBoxFlat = hud_pill_panels[k].get_theme_stylebox("panel")
		sb.bg_color = Color(0.96, 0.75, 0.17, 1.0) if active else Color(0.14, 0.14, 0.24, 0.0)
		hud_pill_labels[k].add_theme_color_override("font_color", Color(0.08, 0.08, 0.12) if active else Color(0.48, 0.50, 0.64))


func _update_prompts_and_pills() -> void:
	if b_state == "broken":
		hud_prompt_lbl.text = "★ 銀狼軀幹擊破！靠近按 [J] 處決！ ★"
		hud_sub_prompt_lbl.text = "處決將削去 1 格銀狼血格並恢復開拓者 1 格血量"
		_set_active_pill("execute")
	elif b_state == "sp2_blink":
		hud_prompt_lbl.text = "紅光·繞背斬！抓準出刀瞬間揮棒 [J]"
		hud_sub_prompt_lbl.text = "抓準就進特寫反擊並恢復 1 格血；差一點只會擋下"
		_set_active_pill("guard")
	elif p_state == "roll":
		hud_prompt_lbl.text = ""
		hud_sub_prompt_lbl.text = ""
		_set_active_pill("roll")
	elif p_state == "charge" or (p_state == "attack" and p_attack_is_charged):
		hud_prompt_lbl.text = ""
		hud_sub_prompt_lbl.text = ""
		_set_active_pill("charge")
	elif p_clash_t > 0.0:
		hud_prompt_lbl.text = ""
		hud_sub_prompt_lbl.text = ""
		_set_active_pill("guard")
	elif p_state == "attack":
		hud_prompt_lbl.text = ""
		hud_sub_prompt_lbl.text = ""
		_set_active_pill("combo")
	else:
		hud_prompt_lbl.text = ""
		hud_sub_prompt_lbl.text = ""
		_set_active_pill("")


func _apply_anchored_sprite(spr: Sprite2D, key: String, pos: Vector2, facing: int, art_left: bool, sc: float, squash := Vector2.ONE) -> void:
	var tex: Texture2D = sprites.get(key, null)
	if tex == null:
		return
	spr.texture = tex
	var flip_x: float = (-1.0 if facing > 0 else 1.0) if art_left else float(facing)
	spr.scale = Vector2(sc * flip_x * squash.x, sc * squash.y)
	var ax: float = float(tex.get_width()) * 0.5
	var ay: float = float(tex.get_height())
	if sprite_anchors.has(key):
		var a: Dictionary = sprite_anchors[key]
		ax = float(a.get("ax", ax))
		ay = float(a.get("ay", ay))
	spr.offset = Vector2(-ax, -ay)
	spr.position = pos
	spr.rotation = 0.0


func _update_visuals() -> void:
	if arena_shake > 0.1:
		world_2d.position = Vector2(sin(sim_time * 95.0) * arena_shake, cos(sim_time * 120.0) * arena_shake * 0.6)
	else:
		world_2d.position = Vector2.ZERO

	# 1. Resolve Stelle MUGEN Multi-Frame Animation Key
	var p_key: String = "stelle_idle"
	var p_squash := Vector2.ONE
	var p_draw_pos: Vector2 = p_pos
	match p_state:
		"idle":
			p_key = "stelle_idle"
			var breath: float = sin(sim_time * 4.5) * 0.022
			p_squash = Vector2(1.0 - breath * 0.6, 1.0 + breath)
		"run":
			p_key = _eval_mugen_anim(STELLE_ANIMS["run"], p_state_t, true)
		"jump":
			p_key = "stelle_jump"
			if p_flip_t > 0.0:
				p_key = "stelle_roll_1" if p_flip_t > T.FLIP_TIME * 0.5 else "stelle_roll_2"
				p_draw_pos.y -= 34.0
		"roll":
			p_key = _eval_mugen_anim(STELLE_ANIMS["roll"], p_state_t, false)
			if p_key in ["stelle_roll_1", "stelle_roll_2"]:
				p_draw_pos.y -= 34.0
		"attack":
			p_key = _player_attack_frame()
		"charge":
			p_key = _eval_mugen_anim(STELLE_ANIMS["charge_hold"], p_charge_hold, true) if p_charge_hold >= CHARGE_THRESHOLD else "stelle_atk_windup"
		"hurt":
			p_key = "stelle_hurt_0"
			p_draw_pos.x += sin(sim_time * 90.0) * 3.5
		"execute":
			p_key = _eval_mugen_anim(STELLE_ANIMS["execute"], p_state_t, false)

	p_cur_sprite_key = p_key
	_apply_anchored_sprite(stelle_spr, p_key, p_draw_pos, p_facing, false, 1.12, p_squash)
	if p_state == "roll":
		stelle_spr.modulate = Color(0.75, 0.98, 1.0, 0.88)
	elif p_state == "charge" and p_charge_hold >= CHARGE_THRESHOLD:
		stelle_spr.modulate = Color(1.18, 1.08, 0.78, 1.0)
	elif p_state == "hurt":
		stelle_spr.modulate = Color(1.32, 0.56, 0.56, 1.0)
	elif p_invuln_timer > 0.0 and int(sim_time * 24.0) % 2 == 0:
		stelle_spr.modulate = Color(1.0, 1.0, 1.0, 0.58)
	else:
		stelle_spr.modulate = Color.WHITE

	# 2. Resolve Silver Wolf MUGEN Multi-Frame Animation Key (art naturally faces LEFT!)
	var b_key: String = "sw_idle_0"
	var b_squash := Vector2.ONE
	var b_draw_pos: Vector2 = b_pos
	match b_state:
		"idle":
			b_key = _eval_mugen_anim(SW_ANIMS["idle"], b_state_t, true)
		"dash":
			b_key = "sw_dash_0"
		"backstep":
			b_key = "sw_backstep_0"
			b_draw_pos.y -= sin(clampf(b_state_t / maxf(b_state_dur, 0.01), 0.0, 1.0) * PI) * 26.0
		"approach":
			b_key = "sw_dash_0"
		"slash", "leap", "wave", "sp1_beams", "sp2_blink", "sp3_cubes", "recover", "slide", "djump", "drones", "ult":
			b_key = _boss_attack_frame()
		"executed":
			b_key = "sw_hit_0" if b_vel.x == 0.0 and b_state_t < 0.30 else "sw_broken_1"
		"stagger":
			b_key = _eval_mugen_anim(SW_ANIMS["stagger"], b_state_t, false)
		"broken":
			b_key = _eval_mugen_anim(SW_ANIMS["broken"], b_state_t, false)

	b_cur_sprite_key = b_key
	var pose: Vector4 = _boss_pose()
	b_squash *= Vector2(1.0 + 0.08 * pose.y, 1.0 - 0.14 * pose.y)
	b_draw_pos += Vector2(sin(sim_time * 110.0) * pose.z, -pose.w)
	_apply_anchored_sprite(sw_spr, b_key, b_draw_pos, b_facing, true, T.BOSS_SCALE, b_squash)
	sw_spr.rotation = lerpf(b_rot, pose.x * float(b_facing), 0.45)
	b_rot = sw_spr.rotation
	_after_boss_sprite()
	if b_state == "sp2_blink" and b_state_t < 0.20:
		sw_spr.modulate = Color(0.55, 0.85, 1.25, 0.65)
	elif b_state == "recover" and b_state_t < b_state_dur:
		var tired: float = 0.5 + 0.5 * sin(b_state_t * 22.0)
		sw_spr.modulate = Color(1.0, 0.86, 0.62).lerp(Color.WHITE, tired)
	elif b_state == "wave" and b_wave_fired < b_wave_count:
		sw_spr.modulate = Color(0.92, 1.0, 1.25).lerp(Color(1.15, 0.92, 1.35), 0.5 + 0.5 * sin(sim_time * 30.0))
	elif b_state in ["broken", "executed"]:
		sw_spr.modulate = Color(1.0, 0.80, 0.80, 1.0)
	elif b_phase >= 2:
		sw_spr.modulate = Color(0.95, 0.98, 1.10, 1.0)
	else:
		sw_spr.modulate = Color.WHITE

	stage_draw.queue_redraw()
	fx_2d_draw.queue_redraw()
	hud_draw.queue_redraw()


func _after_boss_sprite() -> void:
	pass


func _compute_panel_quad(seq: int, slam_scale: float, jitter: Vector2) -> PackedVector2Array:
	var slant_dir: float = 1.0 if (seq % 2 == 0) else -1.0
	var cx: float = 640.0 + jitter.x
	var cy: float = 315.0 + jitter.y
	var base: Array[Vector2] = [
		Vector2(118.0, 56.0 + (18.0 if slant_dir < 0.0 else 0.0)),
		Vector2(1178.0, 74.0 - (18.0 if slant_dir < 0.0 else 0.0)),
		Vector2(1134.0, 578.0 - (16.0 if slant_dir < 0.0 else 0.0)),
		Vector2(76.0, 536.0 + (24.0 if slant_dir < 0.0 else 0.0)),
	]
	var out := PackedVector2Array()
	for pt in base:
		out.append((pt - Vector2(cx, cy)) * slam_scale + Vector2(cx, cy))
	return out


# ==============================================================================
# CUSTOM DRAWING: PENACONY FLOOR, PLATFORMS, MUGEN AFTERIMAGES, BEAMS, CUBES, HUD
# ==============================================================================

func _draw_stage() -> void:
	# 1. Penacony Luxury Art-Deco Floor Band
	stage_draw.draw_rect(Rect2(0.0, GROUND_Y, VIEW_W, ARENA_H - GROUND_Y), Color(0.08, 0.09, 0.18, 0.96))
	stage_draw.draw_rect(Rect2(0.0, GROUND_Y, VIEW_W, 5.0), Color(0.92, 0.75, 0.30, 1.0))
	stage_draw.draw_rect(Rect2(0.0, GROUND_Y + 5.0, VIEW_W, 3.0), Color(0.24, 0.84, 0.90, 0.85))
	var x: float = 0.0
	while x < VIEW_W + 64.0:
		var mid := Vector2(x + 32.0, GROUND_Y + 30.0)
		var dia := PackedVector2Array([mid + Vector2(0, -14), mid + Vector2(22, 0), mid + Vector2(0, 14), mid + Vector2(-22, 0)])
		stage_draw.draw_colored_polygon(dia, Color(0.14, 0.16, 0.30, 0.90))
		stage_draw.draw_polyline(PackedVector2Array([dia[0], dia[1], dia[2], dia[3], dia[0]]), Color(0.84, 0.68, 0.28, 0.65), 2.0)
		x += 64.0

	# 2. 2 Penacony Art-Deco Jumpable Platforms (台子)
	for plat in PLATFORMS:
		stage_draw.draw_rect(Rect2(plat.position + Vector2(6, 14), Vector2(plat.size.x - 12, 8)), Color(0.24, 0.82, 0.92, 0.25))
		stage_draw.draw_rect(plat, Color(0.13, 0.12, 0.26, 0.95))
		stage_draw.draw_rect(Rect2(plat.position, Vector2(plat.size.x, 4.0)), Color(0.95, 0.78, 0.30, 1.0))
		stage_draw.draw_rect(Rect2(plat.position + Vector2(0, plat.size.y - 3.0), Vector2(plat.size.x, 3.0)), Color(0.32, 0.86, 0.94, 0.90))
		var px: float = plat.position.x + 18.0
		while px < plat.end.x - 18.0:
			stage_draw.draw_line(Vector2(px, plat.position.y + 6.0), Vector2(px + 8.0, plat.position.y + 12.0), Color(0.90, 0.72, 0.28, 0.75), 2.0)
			px += 26.0

	# 3. Flat elliptical ground contact shadows cleanly planted beneath feet
	stage_draw.draw_set_transform(Vector2(p_pos.x, _floor_below(p_pos) + 2.0), 0.0, Vector2(1.0, 0.24))
	stage_draw.draw_circle(Vector2.ZERO, 34.0 if p_on_ground else 22.0, Color(0, 0, 0, 0.42))
	stage_draw.draw_set_transform(Vector2(b_pos.x, _floor_below(b_pos) + 2.0), 0.0, Vector2(1.0, 0.24))
	stage_draw.draw_circle(Vector2.ZERO, 46.0, Color(0, 0, 0, 0.45))
	stage_draw.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)

	# 4. Crisp MUGEN Pixel-Art Afterimage Ghost Trails!
	for g in afterimages:
		var key: String = str(g["key"])
		var tex: Texture2D = sprites.get(key, null)
		if tex == null:
			continue
		var a_frac: float = clampf(1.0 - float(g["t"]) / float(g["dur"]), 0.0, 1.0)
		var col: Color = g["col"]
		col.a *= a_frac
		var sc: float = float(g["sc"])
		var facing: int = int(g["facing"])
		var art_left: bool = bool(g["art_left"])
		var flip_x: float = (-1.0 if facing > 0 else 1.0) if art_left else float(facing)
		var ax: float = float(tex.get_width()) * 0.5
		var ay: float = float(tex.get_height())
		if sprite_anchors.has(key):
			ax = float(sprite_anchors[key].get("ax", ax))
			ay = float(sprite_anchors[key].get("ay", ay))
		stage_draw.draw_set_transform(g["pos"], 0.0, Vector2(sc * flip_x, sc))
		stage_draw.draw_texture(tex, Vector2(-ax, -ay), col)
	stage_draw.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)


func _draw_arena_fx() -> void:
	# 1. Special 1: Sweeping Row of Digital Laser Beams (一排光束)
	for bm in active_beams:
		var bx: float = float(bm["x"])
		var bw: float = float(bm["w"])
		var t: float = float(bm["t"])
		var wd: float = float(bm["warn_dur"])
		var fd: float = float(bm["fire_dur"])
		if t < 0.0:
			continue
		var top: float = T.BEAM_TOP - 2.0 # 實心部分 = 會受傷的範圍，台子在上方是安全的
		if t < wd:
			var wprog: float = t / wd
			fx_2d_draw.draw_rect(Rect2(bx - bw * 0.5, top, bw, GROUND_Y - top), Color(0.95, 0.18, 0.42, 0.10 + 0.20 * wprog))
			fx_2d_draw.draw_line(Vector2(bx, 65.0), Vector2(bx, top), Color(0.55, 0.35, 1.0, 0.10 + 0.12 * wprog), 2.0)
			fx_2d_draw.draw_line(Vector2(bx, top), Vector2(bx, GROUND_Y), Color(0.35, 0.92, 1.0, 0.75), 2.0 + wprog * 3.0)
			fx_2d_draw.draw_rect(Rect2(bx - bw * 0.5 * wprog, GROUND_Y - 10.0, bw * wprog, 10.0), Color(1.0, 0.30, 0.48, 0.95))
		elif t <= wd + fd + 0.12:
			var a: float = clampf(1.0 - maxf(0.0, t - wd - fd * 0.6) / (fd * 0.4 + 0.12), 0.0, 1.0)
			fx_2d_draw.draw_rect(Rect2(bx - bw * 0.30, 55.0, bw * 0.6, top - 55.0), Color(0.45, 0.35, 1.0, a * 0.14))
			fx_2d_draw.draw_rect(Rect2(bx - bw * 0.65, top, bw * 1.3, GROUND_Y - top), Color(0.45, 0.25, 1.0, a * 0.55))
			fx_2d_draw.draw_rect(Rect2(bx - bw * 0.45, top - 6.0, bw * 0.9, GROUND_Y - top + 6.0), Color(0.28, 0.92, 1.0, a * 0.92))
			fx_2d_draw.draw_rect(Rect2(bx - bw * 0.20, top - 12.0, bw * 0.40, GROUND_Y - top + 12.0), Color(1.0, 1.0, 1.0, a))

	# 1b. Special 3 Upward Light Cannon Shot (光炮射向玩家頭上!)
	if b_state == "sp3_cubes" and absf(b_state_t - T.CUBE_FIRST + 0.06) < 0.18:
		var ca: float = clampf(1.0 - absf(b_state_t - T.CUBE_FIRST + 0.06) / 0.18, 0.0, 1.0)
		var gun_p: Vector2 = b_pos + Vector2(float(b_facing) * 45.0, -98.0)
		var sky_p: Vector2 = Vector2(clampf(p_pos.x, 120.0, VIEW_W - 120.0), 60.0)
		fx_2d_draw.draw_line(gun_p, sky_p, Color(0.45, 0.28, 1.0, ca * 0.55), 22.0)
		fx_2d_draw.draw_line(gun_p, sky_p, Color(0.32, 0.94, 1.0, ca * 0.92), 10.0)
		fx_2d_draw.draw_line(gun_p, sky_p, Color(1.0, 1.0, 1.0, ca), 4.0)

	# 2. Special 3: 3 Falling Digital Cubes (Cube 3 is GIANT & Crimson-Gold!)
	for cb in active_cubes:
		var pos: Vector2 = cb["pos"]
		var sz: float = float(cb["size"])
		var is_giant: bool = bool(cb["is_giant"])
		var deflected: bool = bool(cb["deflected"])
		var half: float = sz * 0.5
		var body_col: Color = Color(1.0, 0.24, 0.42, 0.92) if is_giant else Color(0.32, 0.78, 1.0, 0.88)
		var rim_col: Color = Color(1.0, 0.88, 0.26, 1.0) if is_giant else Color(0.76, 0.46, 1.0, 1.0)
		if deflected:
			body_col = Color(1.0, 0.85, 0.25, 0.96)
			rim_col = Color.WHITE
		if not deflected:
			fx_2d_draw.draw_line(Vector2(pos.x, pos.y + half), Vector2(pos.x, GROUND_Y), Color(rim_col.r, rim_col.g, rim_col.b, 0.45), 3.5 if is_giant else 2.0)
		var rot: float = float(cb["spin"])
		var pts := PackedVector2Array()
		for corner in [Vector2(-half, -half), Vector2(half, -half), Vector2(half, half), Vector2(-half, half)]:
			pts.append(pos + corner.rotated(rot))
		fx_2d_draw.draw_colored_polygon(pts, body_col)
		var border := PackedVector2Array([pts[0], pts[1], pts[2], pts[3], pts[0]])
		fx_2d_draw.draw_polyline(border, rim_col, 5.5 if is_giant else 3.0)
		fx_2d_draw.draw_line(pos + Vector2(-half * 0.45, 0).rotated(rot), pos + Vector2(half * 0.45, 0).rotated(rot), Color.WHITE, 3.0 if is_giant else 2.0)
		fx_2d_draw.draw_line(pos + Vector2(0, -half * 0.45).rotated(rot), pos + Vector2(0, half * 0.45).rotated(rot), Color.WHITE, 3.0 if is_giant else 2.0)

	# 3. Stelle Charge Ring & Roll Cooldown Indicator
	if p_charging_btn and p_charge_hold > 0.08:
		var prog: float = clampf(p_charge_hold / CHARGE_THRESHOLD, 0.0, 1.0)
		var rc: Color = Color(1.0, 0.88, 0.25) if prog >= 1.0 else Color(0.42, 0.88, 1.0)
		fx_2d_draw.draw_arc(p_pos + Vector2(0, -64), 38.0 + (5.0 if prog >= 1.0 else 0.0), -PI * 0.5, -PI * 0.5 + TAU * prog, 24, rc, 4.5)
	if p_roll_cd > 0.0:
		var cd_frac: float = clampf(p_roll_cd / ROLL_COOLDOWN, 0.0, 1.0)
		fx_2d_draw.draw_rect(Rect2(p_pos.x - 24.0, p_pos.y + 8.0, 48.0, 4.0), Color(0.12, 0.14, 0.22, 0.8))
		fx_2d_draw.draw_rect(Rect2(p_pos.x - 24.0, p_pos.y + 8.0, 48.0 * (1.0 - cd_frac), 4.0), Color(0.45, 0.90, 1.0, 0.9))

	# 4. Execution Marker over Posture-Broken Silver Wolf
	if b_state == "broken":
		var pulse: float = 1.0 + sin(sim_time * 14.0) * 0.16
		var ec := b_pos + Vector2(0, -81)
		var r: float = 22.0 * pulse
		var dpts := PackedVector2Array([ec + Vector2(0, -r), ec + Vector2(r, 0), ec + Vector2(0, r), ec + Vector2(-r, 0)])
		fx_2d_draw.draw_colored_polygon(dpts, Color(1.0, 0.22, 0.28, 0.82))
		fx_2d_draw.draw_circle(ec, 8.0, Color(1.0, 0.92, 0.45, 1.0))

	# 5. Slash Arcs
	_draw_waves()
	_draw_wave_charge()
	_draw_extra()
	_draw_boss_glint()
	for sa in slash_arcs:
		if float(sa["t"]) < 0.0:
			continue
		if sa.has("follow"):
			sa["pos"] = p_pos + sa["ofs"]
		var a: float = clampf(1.0 - float(sa["t"]) / float(sa["dur"]), 0.0, 1.0)
		var c: Color = sa["col"]
		c.a = a
		var dir: float = float(sa["dir"])
		var start_a: float = -1.25 if dir > 0.0 else (PI - 1.25)
		fx_2d_draw.draw_arc(sa["pos"], float(sa["r"]), start_a, start_a + 2.3, 18, c, 12.0 if bool(sa["charged"]) else 7.0)

	# 6. Particles & Floating Combat Callouts
	for pt in particles:
		var a: float = clampf(1.0 - float(pt["life"]) / float(pt["max_life"]), 0.0, 1.0)
		var c: Color = pt["col"]
		c.a = a
		var s: float = float(pt["size"]) * a
		fx_2d_draw.draw_rect(Rect2(pt["pos"] - Vector2(s, s) * 0.5, Vector2(s, s)), c)

	var font := ThemeDB.fallback_font
	for ft in floating_texts:
		var a: float = clampf(1.0 - float(ft["t"]) / float(ft["dur"]), 0.0, 1.0)
		var c: Color = ft["col"]
		c.a = a
		fx_2d_draw.draw_string(font, ft["pos"] - Vector2(85, 0), str(ft["text"]), HORIZONTAL_ALIGNMENT_CENTER, 200, 15, c)


func _draw_combat_hud() -> void:
	var font := ThemeDB.fallback_font
	# --- Top-Left: Player 3-Cell HP (開拓者 3格血量, NOT a bar!) ---
	hud_draw.draw_string(font, Vector2(24.0, 24.0), "開拓者 (女)·球棒", HORIZONTAL_ALIGNMENT_LEFT, -1, 14, Color(1.0, 0.88, 0.48))
	for i in range(P_MAX_HP):
		var cx: float = 42.0 + float(i) * 44.0
		var cy: float = 44.0
		var filled: bool = i < p_hp
		var hex := PackedVector2Array([
			Vector2(cx - 14, cy), Vector2(cx - 7, cy - 11), Vector2(cx + 7, cy - 11),
			Vector2(cx + 14, cy), Vector2(cx + 7, cy + 11), Vector2(cx - 7, cy + 11),
		])
		hud_draw.draw_colored_polygon(hex, Color(0.98, 0.78, 0.22, 1.0) if filled else Color(0.14, 0.14, 0.24, 0.85))
		hud_draw.draw_polyline(PackedVector2Array([hex[0], hex[1], hex[2], hex[3], hex[4], hex[5], hex[0]]), Color(1.0, 0.96, 0.72) if filled else Color(0.45, 0.46, 0.62), 2.0)

	# --- Top-Right: Boss Silver Wolf 2 Nodes + Sekiro Posture Bar (2格 + 軀幹條) ---
	var boss_title: String = "銀狼 (原版·超頻 P2)" if b_phase >= 2 else "銀狼 (原版 BOSS)"
	hud_draw.draw_string(font, Vector2(1018.0, 24.0), boss_title, HORIZONTAL_ALIGNMENT_RIGHT, 238, 14, Color(0.70, 0.62, 1.0) if b_phase >= 2 else Color(0.55, 0.88, 1.0))
	for i in range(B_MAX_NODES):
		var nx: float = 1244.0 - float(i) * 28.0
		var ny: float = 42.0
		var alive: bool = (B_MAX_NODES - 1 - i) < b_nodes
		var dia := PackedVector2Array([Vector2(nx, ny - 10), Vector2(nx + 10, ny), Vector2(nx, ny + 10), Vector2(nx - 10, ny)])
		hud_draw.draw_colored_polygon(dia, Color(0.96, 0.24, 0.44, 1.0) if alive else Color(0.18, 0.14, 0.24, 0.80))
		hud_draw.draw_polyline(PackedVector2Array([dia[0], dia[1], dia[2], dia[3], dia[0]]), Color(1.0, 0.72, 0.82) if alive else Color(0.42, 0.38, 0.54), 2.0)

	var bar_rect := Rect2(1020.0, 56.0, 236.0, 12.0)
	hud_draw.draw_rect(bar_rect, Color(0.10, 0.09, 0.18, 0.90))
	var fill_col := Color(1.0, 0.30, 0.34) if b_posture >= 99.0 else (Color(0.48, 0.82, 1.0) if b_posture_recovering else Color(0.98, 0.72, 0.18))
	hud_draw.draw_rect(Rect2(1020.0, 56.0, 236.0 * clampf(b_posture / 100.0, 0.0, 1.0), 12.0), fill_col)
	hud_draw.draw_rect(bar_rect, Color(0.86, 0.72, 0.34, 0.85), false, 1.5)
	var p_label: String = "軀幹值 %d%%" % int(round(b_posture))
	if b_posture_recovering:
		p_label += " (消極恢復中)"
	hud_draw.draw_string(font, Vector2(1020.0, 82.0), p_label, HORIZONTAL_ALIGNMENT_RIGHT, 236, 11, fill_col)
	if show_route:
		hud_draw.draw_string(font, Vector2(24.0, 84.0), "派生 " + " → ".join(b_route), HORIZONTAL_ALIGNMENT_LEFT, 980, 13, Color(0.80, 0.95, 1.0))


# 出招提示光
func _draw_boss_glint() -> void:
	if b_glint_t < 0.0:
		return
	var k: float = b_glint_t / T.GLINT_LEAD
	var r: float = sin(clampf(k, 0.0, 1.0) * PI)
	var c: Color = [Color(1.0, 0.80, 0.22), Color(1.0, 0.16, 0.26), Color(0.25, 0.62, 1.0)][b_glint_kind]
	var at: Vector2 = b_pos + Vector2(-float(b_facing) * 33.0, -131.0) if b_glint_kind != GLINT_BLUE else b_pos + Vector2(float(b_facing) * 55.0, -106.0)
	for ring in [[58.0, 9.0, Color(c, 0.45)], [44.0, 6.0, c], [26.0, 3.5, Color.WHITE]]:
		var pts := PackedVector2Array()
		for i in range(8):
			var rad: float = (float(ring[0]) if i % 2 == 0 else float(ring[1])) * (0.25 + r)
			pts.append(at + Vector2.from_angle(float(i) * PI / 4.0 + k * 0.5) * rad)
		fx_2d_draw.draw_colored_polygon(pts, ring[2])



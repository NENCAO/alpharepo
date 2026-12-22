extends "res://scripts/hsr_boss_battle.gd"

# 第二關：Boss 銀狼
# 基本戰鬥在 hsr_boss_battle.gd，這裡放後來加的招式：
#   開場就會：滑鏟 slide、二段跳斬 djump
#   第二階段：浮游炮 drones、終結技 ult

const T_DRONE_CHAIN: int = 2
const LEVEL_1_SCENE: String = "res://level_1.tscn"

var lv_tex: Dictionary = {}
var active_shots: Array = []

# 二段跳斬
var dj_a := Vector2.ZERO
var dj_b := Vector2.ZERO
var dj_c := Vector2.ZERO
var dj_land := Vector2.INF
var dj_ringed: bool = false

# 滑鏟
var sl_done: float = 0.0 # 已滑行距離
var sl_late: float = -1.0

# 浮游炮
var drone_next_t: float = 0.0
var drone_turn: int = 0

# 終結技
var ult_stage: String = "" # cast / closeup / drop
var ult_x: float = 640.0
var ult_t: float = 0.0
var ult_cu: bool = false
var ult_press_t: float = -1.0 # 重壓落下的計時，-1 = 沒有
var ult_hit_done: bool = false
var ult_vp: SubViewport
var ult_draw: Node2D


func _load_assets() -> void:
	super()
	for nm in ["drone0", "drone1", "shot", "press"]:
		lv_tex[nm] = _load_tex_pck_safe("res://assets/level/%s.png" % nm)


func _build_scene() -> void:
	super()
	# 終結技特寫自己的畫布，最後貼進同一個漫畫格
	ult_vp = SubViewport.new()
	ult_vp.size = Vector2i(1024, 576)
	ult_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
	ult_vp.canvas_item_default_texture_filter = Viewport.DEFAULT_CANVAS_ITEM_TEXTURE_FILTER_NEAREST
	add_child(ult_vp)
	ult_draw = Node2D.new()
	ult_draw.draw.connect(_draw_ult_closeup)
	ult_vp.add_child(ult_draw)
	var tb := HBoxContainer.new()
	tb.position = Vector2(290.0, ARENA_H + 13.0)
	tb.add_theme_constant_override("separation", 5)
	hud_layer.add_child(tb)
	for b in [["F7滑鏟", "slide"], ["F8二段跳斬", "djump"], ["F9浮游炮", "drones"], ["F10終結技", "ult"]]:
		var kind: String = b[1]
		tb.add_child(_make_btn(b[0], func() -> void: _force_boss_move(kind)))


func _input(event: InputEvent) -> void:
	if event is InputEventKey and event.pressed and not event.echo and verify_out_dir.is_empty():
		match event.keycode:
			KEY_F7: _force_boss_move("slide")
			KEY_F8: _force_boss_move("djump")
			KEY_F9: _force_boss_move("drones")
			KEY_F10: _force_boss_move("ult")
			KEY_F11:
				get_tree().change_scene_to_file(LEVEL_1_SCENE)
				return
	super(event)


func _set_auto_demo(on: bool) -> void:
	super(on)
	if not on:
		hud_controls_lbl.text += "　[F11]回第一關"
		hud_controls_lbl.add_theme_font_size_override("font_size", 10)


func _clear_extra() -> void:
	active_shots.clear()
	if closeup_active:
		return # 彈反特寫不會打掉浮游炮
	b_drones.clear()
	ult_stage = ""
	ult_press_t = -1.0
	if ult_cu:
		ult_cu = false
		_hide_closeup()
	if panel_mat != null and closeup_rig != null:
		panel_mat.set_shader_parameter("panel_tex", closeup_rig.get_texture())


func _input_locked() -> bool:
	return ult_cu


func _add_boss_posture(amount: float) -> void:
	if b_state == "ult" and ult_stage != "recover":
		return # 施放終結技時有全像護盾
	super(amount)


# ==============================================================================
# 招式分派
# ==============================================================================

func _start_extra(kind: String) -> void:
	var ph: int = b_phase - 1
	b_swing_i = -1
	b_vel.x = 0.0
	match kind:
		"slide":
			b_state_dur = 99.0
			b_vel.x = -float(b_facing) * 150.0 # 先往後縮一下
			sl_done = 0.0
			sl_late = -1.0
		"djump":
			b_state_dur = _djump_strike_t() + 0.18
			dj_land = Vector2.INF
			dj_ringed = false
		"drones":
			b_state_dur = T.DRONE_SUMMON + 0.10
		"ult":
			b_state_dur = 99.0
			ult_stage = "cast"
			ult_t = 0.0
			ult_vp.render_target_update_mode = SubViewport.UPDATE_ALWAYS
			ult_press_t = -1.0
			ult_x = clampf(p_pos.x, T.ULT_WIDTH * 0.5, VIEW_W - T.ULT_WIDTH * 0.5)
			_play_sfx("sf6_di_brush", -4.0, 0.8)


func _step_extra(ph: int, dt: float) -> void:
	match b_state:
		"slide":
			_step_boss_slide(ph, dt)
		"djump":
			_step_boss_djump()
		"drones":
			_step_boss_summon()
		"ult":
			_step_boss_ult(dt)


func _time_to_strike_extra() -> float:
	match b_state:
		"slide":
			if not b_hit_done:
				var gap: float = (p_pos.x - b_pos.x) * float(b_facing) - T.SLIDE_CONTACT
				if gap < -30.0 or gap > T.SLIDE_DIST - sl_done or b_pos.y - p_pos.y > T.SLIDE_HEIGHT:
					return INF
				return maxf(0.0, T.SLIDE_CROUCH[b_phase - 1] - b_state_t) + maxf(0.0, gap) / T.SLIDE_SPEED[b_phase - 1]
		"djump":
			if not b_hit_done:
				return _djump_strike_t() - b_state_t
	return INF


# ==============================================================================
# 滑鏟：壓低身體衝過去，可拚刀、可跳過
# ==============================================================================

func _step_boss_slide(ph: int, dt: float) -> void:
	var crouch: float = T.SLIDE_CROUCH[ph]
	if b_state_t < crouch:
		_face_player()
		if not b_telegraph_played and b_state_t >= crouch - T.GLINT_LEAD:
			b_telegraph_played = true
			_start_glint(GLINT_GOLD)
		return
	if b_swing_i < 0:
		b_swing_i = 0
		_play_sfx("slash_light", 0.0, 0.72)
		_spawn_sparks(b_pos, 16, Color(0.45, 0.90, 1.0), 260.0)
	if b_next != "": # 已經拚過刀，等一下就接下一招
		if b_state_t >= b_state_dur:
			_derive(b_result)
		return
	if sl_done < T.SLIDE_DIST:
		b_vel.x = 0.0
		if sl_late < 0.0:
			var stepx: float = T.SLIDE_SPEED[ph] * dt
			sl_done += stepx
			b_pos.x = clampf(b_pos.x + float(b_facing) * stepx, 90.0, VIEW_W - 90.0)
		if randf() < 0.8:
			particles.append({"pos": b_pos + Vector2(-float(b_facing) * 20.0, -4.0), "vel": Vector2(-float(b_facing) * randf_range(60.0, 260.0), randf_range(-150.0, -20.0)), "life": 0.0, "max_life": 0.26, "size": 7.0, "col": Color(0.50, 0.40, 1.0) if randf() < 0.5 else Color(0.35, 0.92, 1.0)})
		if b_ghost_cd <= 0.0:
			b_ghost_cd = 0.045
			_spawn_afterimage("sw_slide_1", b_pos, b_facing, true, T.BOSS_SCALE, Color(0.50, 0.45, 1.0, 0.45), 0.18)
		if not b_hit_done:
			_check_slide_contact(dt)
		return
	if b_state_t >= crouch + T.SLIDE_DIST / T.SLIDE_SPEED[ph] + 0.14:
		_derive(b_result)


func _check_slide_contact(dt: float) -> void:
	var gap: float = absf(p_pos.x - b_pos.x)
	if gap > T.SLIDE_CONTACT or b_pos.y - p_pos.y > T.SLIDE_HEIGHT or p_pos.y - b_pos.y > 30.0 or p_state == "execute":
		sl_late = -1.0
		return
	sl_late = maxf(0.0, sl_late) + (dt if sl_late >= 0.0 else 0.0)
	var r: String = _swing_timing(sl_late)
	if r == "wait":
		return
	sl_late = -1.0
	b_hit_done = true
	if r != "":
		b_result = "clash"
		b_next = _pick_next("clash")
		_do_clash(b_next == "end")
		if b_state == "slide":
			b_state_dur = b_state_t + 0.16
	elif p_state == "roll" and p_invuln_timer > 0.0:
		_trigger_perfect_dodge()
	elif p_invuln_timer <= 0.0:
		_log_route("hit")
		_damage_player(b_pos.x, "被滑鏟鏟倒! -1 血格")
		_enter_recover(T.RECOVER_AFTER_HIT)


# ==============================================================================
# 二段跳斬：起跳 → 空中再跳一次 → 俯衝落斬
# ==============================================================================

func _djump_strike_t() -> float:
	return T.DJUMP_CROUCH + T.DJUMP_UP1 + T.DJUMP_UP2 + T.DJUMP_DIVE


func _step_boss_djump() -> void:
	var t1: float = T.DJUMP_CROUCH
	var t2: float = t1 + T.DJUMP_UP1
	var t3: float = t2 + T.DJUMP_UP2
	var t4: float = t3 + T.DJUMP_DIVE
	b_vel = Vector2.ZERO
	if b_state_t < t1:
		_face_player()
		dj_a = b_pos
		return
	if dj_land == Vector2.INF and b_swing_i < 0:
		b_swing_i = 0
		_face_player()
		# 第一跳先往旁邊帶，第二跳才改變方向追人
		dj_b = Vector2(clampf(dj_a.x + float(b_facing) * 70.0, 100.0, VIEW_W - 100.0), GROUND_Y - T.DJUMP_H1)
		_play_sfx("slash_light", -3.0, 0.85)
		_spawn_sparks(b_pos, 12, Color(0.55, 0.55, 1.0), 200.0)
	if b_state_t < t2:
		var u: float = (b_state_t - t1) / T.DJUMP_UP1
		b_pos = Vector2(lerpf(dj_a.x, dj_b.x, u), lerpf(dj_a.y, dj_b.y, sin(u * PI * 0.5)))
		b_floor_y = b_pos.y
		return
	if not dj_ringed:
		dj_ringed = true
		_spawn_jump_ring(b_pos, Color(0.60, 0.40, 1.0))
		_play_sfx("slash_light", -1.0, 1.45)
		arena_shake = maxf(arena_shake, 3.0)
		dj_c = Vector2(clampf(p_pos.x + p_vel.x * 0.25 - signf(p_pos.x - dj_b.x) * 60.0, 110.0, VIEW_W - 110.0), GROUND_Y - T.DJUMP_H2)
	if b_state_t < t3:
		var u: float = (b_state_t - t2) / T.DJUMP_UP2
		b_pos = Vector2(lerpf(dj_b.x, dj_c.x, smoothstep(0.0, 1.0, u)), lerpf(dj_b.y, dj_c.y, sin(u * PI * 0.5)))
		b_floor_y = b_pos.y
	else:
		if dj_land == Vector2.INF:
			var side: float = signf(p_pos.x - b_pos.x) if absf(p_pos.x - b_pos.x) > 1.0 else float(b_facing)
			dj_land = _landing_spot(p_pos.x - side * 95.0)
			b_facing = 1 if p_pos.x >= dj_land.x else -1
		var u: float = clampf((b_state_t - t3) / T.DJUMP_DIVE, 0.0, 1.0)
		b_pos = dj_c.lerp(dj_land, u * u)
		b_floor_y = dj_land.y if u >= 1.0 else b_pos.y
		if b_ghost_cd <= 0.0:
			b_ghost_cd = 0.035
			_spawn_afterimage("sw_slash_2", b_pos, b_facing, true, T.BOSS_SCALE, Color(0.60, 0.40, 1.0, 0.45), 0.18)
	if not b_telegraph_played and b_state_t >= t4 - T.GLINT_LEAD:
		b_telegraph_played = true
		_start_glint(GLINT_GOLD)
	if b_state_t < t4:
		return
	if not b_hit_done:
		if b_swing_i < 1:
			b_swing_i = 1
			_boss_blade_fx(true)
			arena_shake = maxf(arena_shake, 9.0)
			_spawn_sparks(b_pos, 22, Color(0.80, 0.80, 1.0), 320.0)
		var r: String = _blade_result(T.SLASH_REACH, T.SLASH_HEIGHT, b_state_t - t4)
		if r == "wait":
			return
		b_hit_done = true
		if r in ["clash", "perfect"]:
			b_result = "clash"
			b_next = _pick_next("clash")
			_do_clash(b_next == "end")
		elif r == "hit":
			_log_route("hit")
			_damage_player(b_pos.x)
			_enter_recover(T.RECOVER_AFTER_HIT)
	if b_state == "djump" and b_state_t >= b_state_dur:
		_derive(b_result)


# ==============================================================================
# 浮游炮：飄在銀狼身後，她照樣出招，炮在旁邊輪流射擊
# ==============================================================================

func _step_boss_summon() -> void:
	_face_player()
	if not b_telegraph_played:
		b_telegraph_played = true
		_start_glint(GLINT_BLUE)
		_play_sfx("panel_slam", -3.0, 1.6)
	var want: int = mini(T.DRONE_COUNT, int(b_state_t / (T.DRONE_SUMMON / float(T.DRONE_COUNT))) + 1)
	while b_drones.size() < want and b_swing_i < T.DRONE_COUNT - 1:
		b_swing_i += 1
		var at: Vector2 = _drone_home(b_swing_i)
		b_drones.append({"slot": b_swing_i, "pos": at, "t": 0.0, "life": T.DRONE_LIFE, "charge": -1.0, "aim": Vector2.LEFT, "face": -1.0})
		for i in range(14):
			particles.append({"pos": at + Vector2(randf_range(-30, 30), randf_range(-20, 20)), "vel": Vector2(randf_range(-60, 60), randf_range(-90, 10)), "life": 0.0, "max_life": 0.35, "size": 8.0, "col": Color(0.45, 0.90, 1.0) if i % 2 else Color(0.65, 0.45, 1.0)})
		_play_sfx("slash_light", -5.0, 1.6)
	if b_state_t >= b_state_dur:
		drone_next_t = 0.35
		drone_turn = 0
		b_chain = maxi(b_chain, T_DRONE_CHAIN) # 召喚後只再接一兩招，馬上亮出終結技
		_derive("miss")


func _drone_home(slot: int) -> Vector2:
	var back: float = -float(b_facing)
	var p := Vector2(b_pos.x + back * (62.0 + 46.0 * float(slot)), minf(b_pos.y, GROUND_Y) - 150.0 - 44.0 * float(slot % 2) - 14.0 * float(slot))
	return Vector2(clampf(p.x, 50.0, VIEW_W - 50.0), maxf(p.y, 120.0) + sin(sim_time * 3.2 + float(slot) * 1.7) * 8.0)


func _step_drones(dt: float) -> void:
	for i in range(b_drones.size() - 1, -1, -1):
		var d: Dictionary = b_drones[i]
		d["t"] += dt
		d["life"] -= dt
		d["pos"] = d["pos"].lerp(_drone_home(int(d["slot"])), 1.0 - exp(-5.5 * dt))
		if float(d["life"]) <= 0.0 and float(d["charge"]) < 0.0:
			_spawn_sparks(d["pos"], 12, Color(0.55, 0.45, 1.0), 160.0)
			b_drones.remove_at(i)
			continue
		if float(d["charge"]) >= 0.0:
			d["charge"] += dt
			if float(d["charge"]) < T.DRONE_CHARGE - T.DRONE_LOCK:
				d["aim"] = (p_pos + Vector2(0, -58) - d["pos"]).normalized()
				d["face"] = signf(d["aim"].x) if d["aim"].x != 0.0 else -1.0
			if float(d["charge"]) >= T.DRONE_CHARGE:
				d["charge"] = -1.0
				active_shots.append({"pos": d["pos"] + d["aim"] * 40.0, "vel": d["aim"] * T.SHOT_SPEED, "t": 0.0, "late": -1.0, "back": false})
				_play_sfx("slash_light", -5.0, 1.8)
				_spawn_sparks(d["pos"] + d["aim"] * 40.0, 8, Color(0.45, 0.92, 1.0), 180.0)
	# 她喘氣或被震開時浮游炮停火：反擊的機會是完整的
	if b_drones.is_empty() or b_state in ["broken", "executed", "ult", "drones", "recover", "stagger"]:
		return
	drone_next_t -= dt
	# 她的刀快落下時先不開火，避免兩邊同時要應付、沒有解
	if drone_next_t <= 0.0 and _time_to_strike() > 0.45 and p_state != "hurt":
		drone_turn += 1
		b_drones[drone_turn % b_drones.size()]["charge"] = 0.0
		drone_next_t = T.DRONE_GAP if drone_turn % b_drones.size() != 0 else T.DRONE_REST


func _step_shots(dt: float) -> void:
	for i in range(active_shots.size() - 1, -1, -1):
		var s: Dictionary = active_shots[i]
		s["t"] += dt
		if float(s["late"]) < 0.0:
			s["pos"] += s["vel"] * dt
		var pos: Vector2 = s["pos"]
		if pos.x < -60.0 or pos.x > VIEW_W + 60.0 or pos.y < -80.0 or pos.y > GROUND_Y:
			if pos.y > GROUND_Y:
				_spawn_sparks(Vector2(pos.x, GROUND_Y), 8, Color(0.50, 0.70, 1.0), 170.0)
			active_shots.remove_at(i)
			continue
		if bool(s["back"]):
			for d in b_drones: # 追著當初瞄準的那台飛
				if int(d["slot"]) == int(s["slot"]):
					s["vel"] = (d["pos"] - pos).normalized() * T.SHOT_SPEED * 1.5
			if _shot_hits_back(pos, int(s["slot"])):
				if i < active_shots.size():
					active_shots.remove_at(i)
				if active_shots.is_empty():
					return
			continue
		if pos.distance_to(p_pos + Vector2(0, -56)) > T.SHOT_CONTACT or p_state == "execute":
			continue
		s["late"] = maxf(0.0, float(s["late"])) + (dt if float(s["late"]) >= 0.0 else 0.0)
		var r: String = _swing_timing(float(s["late"]))
		if r == "wait":
			continue
		s["late"] = -1.0
		if r != "":
			_bat_back_shot(s)
		elif p_state == "roll" and p_invuln_timer > 0.0:
			active_shots.remove_at(i)
			_trigger_perfect_dodge()
		elif p_invuln_timer > 0.0:
			active_shots.remove_at(i)
		else:
			active_shots.remove_at(i)
			_damage_player(pos.x, "被浮游炮擊中! -1 血格")
		if active_shots.is_empty():
			return


# 把炮彈打回去：優先飛向最近的浮游炮
func _bat_back_shot(s: Dictionary) -> void:
	var target: Vector2 = b_pos + Vector2(0, -80)
	s["back"] = true
	s["slot"] = -1
	var best: float = INF
	for d in b_drones:
		var q: float = s["pos"].distance_to(d["pos"])
		if q < best:
			best = q
			s["slot"] = int(d["slot"])
			target = d["pos"]
	s["vel"] = (target - s["pos"]).normalized() * T.SHOT_SPEED * 1.5
	p_clash_t = 0.45
	p_last_swing_t = INF
	p_attack_hit_boss = true
	p_state_t = maxf(p_state_t, float(p_atk["cancel"]))
	p_combo_step = 1 if p_combo_step == 1 else 0
	p_combo_reset_t = 0.8
	p_facing = 1 if target.x >= p_pos.x else -1
	engage_idle_timer = 0.0
	hitstop_timer = 0.05
	arena_shake = maxf(arena_shake, 5.0)
	_play_sfx("zzz_light_parry", -1.0, 1.25)
	_spawn_sparks(s["pos"], 18, Color(1.0, 0.88, 0.35), 320.0)
	_add_boss_posture(T.POSTURE_SHOT)


func _shot_hits_back(pos: Vector2, slot: int) -> bool:
	for i in range(b_drones.size()):
		if pos.distance_to(b_drones[i]["pos"]) < 44.0:
			_spawn_sparks(b_drones[i]["pos"], 34, Color(0.55, 0.80, 1.0), 380.0)
			_play_sfx("clash_metal", -1.0, 1.35)
			b_drones.remove_at(i)
			arena_shake = maxf(arena_shake, 6.0)
			_add_boss_posture(T.POSTURE_DRONE_KILL)
			return true
	if slot >= 0 and b_drones.any(func(d: Dictionary) -> bool: return int(d["slot"]) == slot):
		return false # 還有目標，從銀狼身邊飛過去
	if pos.distance_to(b_pos + Vector2(0, -80)) < 70.0:
		_spawn_sparks(pos, 16, Color(1.0, 0.80, 0.30), 280.0)
		_play_sfx("clash_metal", -3.0, 1.2)
		_add_boss_posture(T.POSTURE_DRONE_KILL)
		return true
	return false


func _time_to_wave() -> float:
	var best: float = super()
	for s in active_shots:
		if not bool(s["back"]):
			var d: float = s["pos"].distance_to(p_pos + Vector2(0, -56)) - T.SHOT_CONTACT
			if s["vel"].dot(p_pos + Vector2(0, -56) - s["pos"]) > 0.0:
				best = minf(best, maxf(0.0, d) / T.SHOT_SPEED)
	return best


func _face_incoming() -> void:
	super()
	for s in active_shots:
		if not bool(s["back"]) and s["pos"].distance_to(p_pos) < 320.0:
			p_facing = 1 if s["pos"].x >= p_pos.x else -1


func _step_hazards_extra(dt: float) -> void:
	_step_drones(dt)
	_step_shots(dt)
	_step_ult_press(dt)


# ==============================================================================
# 終結技：浮空操作全像面板 → 漫畫格特寫 → 手指按下 → 0.1 秒後巨大重壓落下
# ==============================================================================

func _step_boss_ult(dt: float) -> void:
	ult_t += dt
	match ult_stage:
		"cast":
			_face_player()
			b_floor_y = GROUND_Y - 78.0 * smoothstep(0.0, 0.35, ult_t)
			b_pos.y = b_floor_y
			if ult_t < T.ULT_LOCK:
				ult_x = clampf(p_pos.x, T.ULT_WIDTH * 0.5, VIEW_W - T.ULT_WIDTH * 0.5)
			elif not b_telegraph_played:
				b_telegraph_played = true
				_start_glint(GLINT_BLUE)
			if ult_t >= T.ULT_CAST:
				ult_stage = "closeup"
				ult_t = 0.0
				ult_cu = true
				ult_draw.queue_redraw()
				closeup_seq += 1
				active_shots.clear()
				active_waves.clear()
				p_charging_btn = false
				panel_mat.set_shader_parameter("panel_tex", ult_vp.get_texture())
				_play_sfx("panel_slam", 1.0, 0.9)
		"drop":
			b_pos.y = b_floor_y
			if ult_press_t < 0.0 or ult_press_t > T.ULT_DELAY + T.ULT_FALL + 0.15:
				ult_stage = "recover"
				_enter_recover(T.RECOVER_ULT) # 大招後的大破綻
				b_floor_y = GROUND_Y


func _extra_closeup(dt: float) -> bool:
	if not ult_cu:
		return false
	ult_t += dt
	_step_particles(dt * 0.15)
	var t: float = ult_t
	var fade: float = 1.0 - smoothstep(T.ULT_CLOSEUP - 0.10, T.ULT_CLOSEUP, t)
	var slam: float = 1.0 + 0.16 * (1.0 - smoothstep(0.0, 0.12, t))
	var press: float = t - ULT_PRESS_AT
	var jit := Vector2.ZERO
	if press > 0.0 and press < 0.30:
		jit = Vector2(sin(t * 170.0), cos(t * 210.0)) * 12.0 * (1.0 - press / 0.30)
	if press >= 0.0 and press - dt < 0.0:
		_play_sfx("zzz_parry_clang", 1.5, 0.75)
		_play_sfx("panel_slam", 2.0, 0.6)
	hud_prompt_lbl.text = ""
	hud_sub_prompt_lbl.text = ""
	var quad: PackedVector2Array = _compute_panel_quad(closeup_seq, slam, jit)
	dim_rect.visible = true
	dim_rect.color.a = 0.72 * fade
	panel_rect.visible = true
	var names: Array = ["quad_tl", "quad_tr", "quad_br", "quad_bl"]
	for i in range(4):
		panel_mat.set_shader_parameter(names[i], Vector2(quad[i].x / VIEW_W, quad[i].y / VIEW_H))
	panel_mat.set_shader_parameter("panel_alpha", fade)
	panel_mat.set_shader_parameter("impact_flash", clampf(1.0 - absf(press) * 7.0, 0.0, 0.8))
	panel_mat.set_shader_parameter("focal_uv", Vector2(0.5, 0.78))
	panel_mat.set_shader_parameter("chroma_strength", 0.9 if press > 0.0 and press < 0.18 else 0.0)
	for q in ["radial_blur", "horiz_smear", "sf6_ink_mix", "slice_progress"]:
		panel_mat.set_shader_parameter(q, 0.0)
	vfx_renderer.panel_visible = true
	vfx_renderer.panel_alpha = fade
	vfx_renderer.panel_quad = quad
	vfx_renderer.phase_name = "closeup"
	vfx_renderer.phase_t = clampf(t / T.ULT_CLOSEUP, 0.0, 1.0)
	vfx_renderer.impact_intensity = 0.0
	vfx_renderer.slice_progress = 0.0
	vfx_renderer.counter_beam_alpha = 0.0
	vfx_renderer.step_fx(dt)
	ult_draw.queue_redraw()
	if t >= T.ULT_CLOSEUP:
		ult_cu = false
		ult_vp.render_target_update_mode = SubViewport.UPDATE_DISABLED
		_hide_closeup()
		panel_mat.set_shader_parameter("panel_tex", closeup_rig.get_texture())
		ult_stage = "drop"
		ult_t = 0.0
		ult_press_t = 0.0
		ult_hit_done = false
	return true


func _step_ult_press(dt: float) -> void:
	if ult_press_t < 0.0:
		return
	var before: float = ult_press_t
	ult_press_t += dt
	var land: float = T.ULT_DELAY + T.ULT_FALL
	if before < T.ULT_DELAY and ult_press_t >= T.ULT_DELAY:
		_play_sfx("sf6_di_brush", 1.0, 0.7)
	if ult_press_t >= land and not ult_hit_done:
		ult_hit_done = true
		arena_shake = 26.0
		hitstop_timer = 0.10
		_play_sfx("counter_slice", 2.0, 0.65)
		_play_sfx("clash_metal", 2.0, 0.55)
		for i in range(90):
			var side: float = -1.0 if i % 2 else 1.0
			particles.append({"pos": Vector2(ult_x + side * randf_range(T.ULT_WIDTH * 0.30, T.ULT_WIDTH * 0.52), GROUND_Y - randf_range(0.0, 40.0)), "vel": Vector2(side * randf_range(60.0, 620.0), randf_range(-620.0, -80.0)), "life": 0.0, "max_life": randf_range(0.30, 0.70), "size": randf_range(8.0, 18.0), "col": [Color(0.60, 0.40, 1.0), Color(0.35, 0.92, 1.0), Color.WHITE][i % 3]})
		# 整個寬度、任何高度都會中，只有離開範圍或翻滾無敵能躲
		if absf(p_pos.x - ult_x) < T.ULT_WIDTH * 0.5 + 10.0:
			if p_state == "roll" and p_invuln_timer > 0.0:
				_trigger_perfect_dodge()
			else:
				_damage_player(ult_x, "被終結技重壓! -1 血格")
	if ult_press_t > land + T.ULT_LINGER:
		ult_press_t = -1.0


# 一鍵演示：終結技先跑、來不及就翻滾
func _step_demo_player_ai(dt: float) -> void:
	if ult_press_t >= 0.0 and not ult_hit_done:
		if absf(p_pos.x - ult_x) < T.ULT_WIDTH * 0.5 + 20.0 and ult_press_t > 0.02:
			_try_player_roll()
		return
	if b_state == "ult" and ult_stage == "cast" and not p_state in ["attack", "roll", "hurt"]:
		var dir: float = 1.0 if p_pos.x >= ult_x else -1.0
		p_vel.x = dir * T.RUN_SPEED
		p_state = "run"
		return
	super(dt)


# ==============================================================================
# 畫面
# ==============================================================================

func _extra_frame() -> String:
	match b_state:
		"slide":
			var crouch: float = T.SLIDE_CROUCH[b_phase - 1]
			if b_state_t < crouch:
				return "sw_blink_0" if b_state_t < crouch - 0.08 else "sw_slide_0"
			return "sw_slide_1" if sl_done < T.SLIDE_DIST and b_next == "" else "sw_slash_rec"
		"djump":
			if b_state_t < T.DJUMP_CROUCH:
				return "sw_blink_0"
			if b_state_t < T.DJUMP_CROUCH + T.DJUMP_UP1:
				return "sw_backstep_0"
			if b_state_t < T.DJUMP_CROUCH + T.DJUMP_UP1 + T.DJUMP_UP2:
				return "sw_dash_0"
			return "sw_slash_2"
		"drones":
			return "sw_idle_0" if int(b_state_t * 9.0) % 2 == 0 else "sw_idle_1"
		"ult":
			return "sw_idle_0" if int(b_state_t * 12.0) % 2 == 0 else "sw_idle_1"
	return super()


func _extra_pose() -> Vector4:
	match b_state:
		"slide":
			if b_state_t < T.SLIDE_CROUCH[b_phase - 1]:
				return Vector4(-0.12, clampf(b_state_t / 0.2, 0.0, 1.0), 0.0, 0.0)
		"djump":
			if b_state_t < T.DJUMP_CROUCH:
				return Vector4(0.06, clampf(b_state_t / T.DJUMP_CROUCH, 0.0, 1.0), 0.0, 0.0)
	return super()


# 二段跳時整個人翻一圈
func _after_boss_sprite() -> void:
	if b_state != "djump":
		return
	var t2: float = T.DJUMP_CROUCH + T.DJUMP_UP1
	var u: float = (b_state_t - t2) / T.DJUMP_UP2
	if u > 0.0 and u < 1.0:
		var a: float = float(b_facing) * TAU * smoothstep(0.0, 1.0, u)
		var c := Vector2(0.0, -82.0)
		sw_spr.rotation = a
		sw_spr.position = b_pos + c - c.rotated(a)
		b_rot = 0.0


func _draw_extra() -> void:
	for d in b_drones:
		var tex: Texture2D = lv_tex["drone1"] if float(d["charge"]) >= 0.0 and int(sim_time * 24.0) % 2 == 0 else lv_tex["drone0"]
		var pop: float = minf(1.0, float(d["t"]) / 0.15)
		# 圖面朝左；朝右時水平翻轉
		fx_2d_draw.draw_set_transform(d["pos"], 0.0, Vector2(1.7 * (1.0 if float(d["face"]) < 0.0 else -1.0), 1.7) * pop)
		fx_2d_draw.draw_texture(tex, Vector2(-23.0, -15.0))
		fx_2d_draw.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
		if float(d["charge"]) >= 0.0:
			var k: float = clampf(float(d["charge"]) / T.DRONE_CHARGE, 0.0, 1.0)
			var muzzle: Vector2 = d["pos"] + d["aim"] * 40.0
			var s: float = 6.0 + 18.0 * k
			fx_2d_draw.draw_rect(Rect2(muzzle - Vector2(s, s) * 0.5, Vector2(s, s)), Color(0.45, 0.92, 1.0, 0.45))
			fx_2d_draw.draw_rect(Rect2(muzzle - Vector2(s, s) * 0.25, Vector2(s, s) * 0.5), Color.WHITE)
			for j in range(4, 34):
				if (j + int(sim_time * 20.0)) % 3 == 0:
					fx_2d_draw.draw_rect(Rect2(muzzle + d["aim"] * float(j) * 18.0 - Vector2(2, 2), Vector2(4, 4)), Color(0.45, 0.85, 1.0, 0.50 * k))
	for s in active_shots:
		fx_2d_draw.draw_set_transform(s["pos"], s["vel"].angle() + PI, Vector2(2.0, 2.0))
		fx_2d_draw.draw_texture(lv_tex["shot"], Vector2(-8.0, -7.0), Color(1.0, 0.85, 0.45) if bool(s["back"]) else Color.WHITE)
	fx_2d_draw.draw_set_transform(Vector2.ZERO, 0.0, Vector2.ONE)
	_draw_ult_world()


func _draw_ult_world() -> void:
	var half: float = T.ULT_WIDTH * 0.5
	var blue := Color(0.35, 0.80, 1.0)
	if b_state == "ult" and ult_stage == "cast":
		# 她身邊展開的全像面板
		for i in range(5):
			var k: float = clampf((ult_t - 0.10 * float(i)) / 0.15, 0.0, 1.0)
			if k <= 0.0:
				continue
			var at: Vector2 = b_pos + Vector2(float(b_facing) * (70.0 - 56.0 * float(i)), -110.0 - 38.0 * float((i * 2) % 3))
			var sz := Vector2(64.0, 42.0) * k
			fx_2d_draw.draw_rect(Rect2(at - sz * 0.5, sz), Color(0.20, 0.30, 0.75, 0.55))
			fx_2d_draw.draw_rect(Rect2(at - sz * 0.5, sz), Color(0.45, 0.92, 1.0, 0.9), false, 2.0)
			for r in range(4):
				var wd: float = (12.0 + float(hash(Vector3i(i, r, int(sim_time * 10.0))) % 34)) * k
				fx_2d_draw.draw_rect(Rect2(at + Vector2(-26.0, -14.0 + 8.0 * float(r)) * k, Vector2(wd, 3.0)), Color(0.75, 0.60, 1.0, 0.9))
	# 落點的影子：天上有東西要壓下來，越來越濃
	if (b_state == "ult" and ult_stage in ["cast", "closeup"]) or (ult_press_t >= 0.0 and ult_press_t < T.ULT_DELAY + T.ULT_FALL):
		var k: float = clampf(ult_t / T.ULT_CAST, 0.0, 1.0) if ult_stage == "cast" else 1.0
		fx_2d_draw.draw_rect(Rect2(ult_x - half, GROUND_Y - 3.0, half * 2.0, 14.0), Color(0.02, 0.01, 0.08, 0.75 * k))
		for j in range(46):
			var h: int = hash(Vector2i(j, 77))
			var x: float = ult_x - half + float(h % int(half * 2.0))
			var y: float = fmod(float((h >> 9) % 700) + sim_time * (500.0 + float((h >> 5) % 400)), GROUND_Y - 60.0) + 60.0
			fx_2d_draw.draw_rect(Rect2(snappedf(x, 6.0), snappedf(y, 6.0), 6.0, 6.0 + 18.0 * k), Color(blue if j % 3 else Color(0.65, 0.45, 1.0), 0.50 * k))
	if ult_press_t >= T.ULT_DELAY:
		var u: float = clampf((ult_press_t - T.ULT_DELAY) / T.ULT_FALL, 0.0, 1.0)
		var out: float = clampf((ult_press_t - T.ULT_DELAY - T.ULT_FALL - 0.25) / (T.ULT_LINGER - 0.25), 0.0, 1.0)
		var top: float = lerpf(-660.0, GROUND_Y + 6.0 - 660.0, u * u)
		for j in range(4):
			if u < 1.0:
				fx_2d_draw.draw_rect(Rect2(ult_x - half + float(j) * half * 0.5 + 40.0, -40.0, 26.0, maxf(0.0, top + 500.0)), Color(0.45, 0.85, 1.0, 0.30))
		fx_2d_draw.draw_texture_rect(lv_tex["press"], Rect2(ult_x - half, top, half * 2.0, 660.0), false, Color(1.0, 1.0, 1.0, 1.0 - out))
		if u >= 1.0 and ult_press_t < T.ULT_DELAY + T.ULT_FALL + 0.10:
			fx_2d_draw.draw_rect(Rect2(0.0, 0.0, VIEW_W, GROUND_Y), Color(0.85, 0.92, 1.0, 0.55 * (1.0 - (ult_press_t - T.ULT_DELAY - T.ULT_FALL) / 0.10)))


# ---- 終結技特寫：1024x576，像素放大 ----
const ULT_PRESS_AT: float = 1.62
const ULT_HAND_AT: float = 1.12

func _draw_ult_closeup() -> void:
	var c: Node2D = ult_draw
	var t: float = ult_t
	var press: float = t - ULT_PRESS_AT
	var cy := Color(0.35, 0.92, 1.0)
	var pu := Color(0.60, 0.42, 1.0)
	# 背景：數位空間的格線與流動方塊
	c.draw_rect(Rect2(0, 0, 1024, 576), Color(0.07, 0.05, 0.17))
	for i in range(13):
		var y: float = fmod(float(i) * 48.0 + t * 70.0, 624.0) - 24.0
		c.draw_rect(Rect2(0, snappedf(y, 4.0), 1024, 4), Color(0.22, 0.16, 0.46, 0.8))
	for i in range(19):
		c.draw_rect(Rect2(float(i) * 58.0, 0, 4, 576), Color(0.18, 0.14, 0.40, 0.8))
	for j in range(70):
		var h: int = hash(Vector2i(j, 5))
		var sp: float = 180.0 + float((h >> 6) % 500)
		var x: float = fposmod(float(h % 1100) - t * sp, 1100.0) - 40.0
		var z: float = 8.0 * float(1 + (h >> 4) % 3)
		c.draw_rect(Rect2(snappedf(x, 4.0), snappedf(float((h >> 11) % 576), 4.0), z, z), Color(cy if j % 3 else pu, 0.35))

	if t < ULT_HAND_AT:
		# 一、二幕：半身像在一整圈全像面板前快速操作
		var inx: float = 1.0 - pow(1.0 - clampf(t / 0.22, 0.0, 1.0), 3.0)
		var bob: float = sin(t * 26.0) * 4.0
		var zoom: float = 3.5 + 0.35 * t
		var src := Rect2(118, 0, 180, 152)
		var tex: Texture2D = sprites.get("sw_cu_0", null)
		if tex != null:
			var sz: Vector2 = src.size * zoom
			var at := Vector2(lerpf(1100.0, 560.0 - sz.x * 0.34, inx), 590.0 - sz.y + bob)
			c.draw_texture_rect_region(tex, Rect2(at, sz), src)
		_draw_ult_screens(c, t, cy, pu)
		_draw_ult_keyboard(c, t, cy, pu)
	else:
		# 三幕：手指舉起、停頓、往下按
		var u: float = (t - ULT_HAND_AT) / (ULT_PRESS_AT - ULT_HAND_AT)
		var key_y: float = 470.0 + (26.0 if press >= 0.0 else 0.0)
		_draw_ult_key(c, key_y, press, cy, pu)
		var tip: float
		if u < 0.62:
			tip = lerpf(60.0, 250.0, smoothstep(0.0, 0.45, u)) # 先懸在上方
		else:
			tip = lerpf(250.0, key_y - 4.0, pow((u - 0.62) / 0.38, 3.0)) if press < 0.0 else key_y - 4.0
		var hand: Texture2D = sprites.get("ult_hand", null)
		if hand != null:
			var s: float = 4.4
			# 圖中指尖約在 (38, 108)
			c.draw_texture_rect(hand, Rect2(512.0 - 38.0 * s, tip - 108.0 * s, 100.0 * s, 115.0 * s), false)
		if press >= 0.0:
			for r in range(3):
				var rad: float = (press - 0.05 * float(r)) * 1500.0
				if rad > 0.0:
					for k in range(40):
						var a: float = TAU * float(k) / 40.0
						var q := Vector2(512.0 + cos(a) * rad, key_y + sin(a) * rad * 0.42)
						c.draw_rect(Rect2(q.snapped(Vector2(8, 8)), Vector2(12, 12)), Color(cy if r % 2 else Color.WHITE, clampf(1.0 - press * 2.4, 0.0, 1.0)))
			c.draw_rect(Rect2(0, 0, 1024, 576), Color(0.92, 0.95, 1.0, clampf(0.85 - press * 5.0, 0.0, 0.85)))


func _draw_ult_screens(c: Node2D, t: float, cy: Color, pu: Color) -> void:
	var spots: Array[Vector2] = [Vector2(120, 110), Vector2(880, 120), Vector2(90, 280), Vector2(920, 300), Vector2(250, 70), Vector2(740, 64)]
	for i in range(spots.size()):
		var k: float = clampf((t - 0.14 - 0.06 * float(i)) / 0.10, 0.0, 1.0)
		if k <= 0.0:
			continue
		var sz := Vector2(176.0, 120.0) * Vector2(1.0, k)
		var r := Rect2(spots[i] - sz * 0.5, sz)
		c.draw_rect(r, Color(0.12, 0.16, 0.42, 0.88))
		c.draw_rect(Rect2(r.position, Vector2(sz.x, 14.0 * k)), Color(pu, 0.95))
		c.draw_rect(r, cy, false, 4.0)
		if k < 1.0:
			continue
		if i == 2:
			# 鎖定目標：開拓者的小圖被打上框線
			var st: Texture2D = sprites.get("stelle_idle", null)
			if st != null:
				c.draw_texture_rect(st, Rect2(r.position + Vector2(52, 20), Vector2(84, 95)), false, Color(0.55, 0.75, 1.0))
			if t > 0.55 and int(t * 14.0) % 2 == 0:
				c.draw_rect(Rect2(r.position + Vector2(44, 20), Vector2(96, 94)), Color(1.0, 0.25, 0.40), false, 6.0)
		else:
			for q in range(6):
				var w: float = 20.0 + float(hash(Vector3i(i, q, int(t * 12.0))) % 130)
				c.draw_rect(Rect2(r.position + Vector2(12, 26 + 15 * q), Vector2(w, 7)), Color(cy if (q + i) % 3 else Color.WHITE, 0.85))


func _draw_ult_keyboard(c: Node2D, t: float, cy: Color, pu: Color) -> void:
	var k: float = clampf((t - 0.10) / 0.14, 0.0, 1.0)
	var y0: float = lerpf(600.0, 446.0, k)
	c.draw_colored_polygon(PackedVector2Array([Vector2(230, y0), Vector2(800, y0), Vector2(900, 590), Vector2(130, 590)]), Color(0.14, 0.12, 0.42, 0.90))
	c.draw_polyline(PackedVector2Array([Vector2(130, 590), Vector2(230, y0), Vector2(800, y0), Vector2(900, 590)]), cy, 5.0)
	for r in range(3):
		for i in range(12):
			var f: float = float(r) / 3.0
			var x: float = lerpf(lerpf(250, 180, f), lerpf(760, 830, f), float(i) / 11.0)
			var hit: bool = hash(Vector3i(i, r, int(t * 16.0))) % 5 == 0
			c.draw_rect(Rect2(x, y0 + 16.0 + float(r) * 40.0 + (6.0 if hit else 0.0), 30, 24), Color.WHITE if hit else Color(pu, 0.85))


func _draw_ult_key(c: Node2D, y: float, press: float, cy: Color, pu: Color) -> void:
	var glow: float = 0.5 + 0.5 * sin(ult_t * 24.0)
	var lit: Color = Color.WHITE if press >= 0.0 else cy.lerp(Color.WHITE, glow * 0.4)
	c.draw_colored_polygon(PackedVector2Array([Vector2(342, y), Vector2(682, y), Vector2(730, y + 54), Vector2(294, y + 54)]), Color(pu.lerp(lit, 0.35)))
	c.draw_colored_polygon(PackedVector2Array([Vector2(372, y + 8), Vector2(652, y + 8), Vector2(686, y + 44), Vector2(338, y + 44)]), Color(0.30, 0.20, 0.72) if press < 0.0 else Color(0.75, 0.92, 1.0))
	c.draw_rect(Rect2(294, y + 54, 436, 80), Color(0.17, 0.11, 0.45))
	c.draw_rect(Rect2(294, y + 54, 436, 8), lit)
	for i in range(8):
		var h: float = 30.0 + 120.0 * absf(sin(ult_t * 9.0 + float(i)))
		c.draw_rect(Rect2(60.0 + float(i % 4) * 46.0 + (680.0 if i >= 4 else 0.0), 576.0 - h, 30.0, h), Color(cy if i % 2 else pu, 0.45))

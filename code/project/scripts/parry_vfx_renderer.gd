extends Node2D
## Screen-space effects for a 1280 x 720 canvas. The director supplies phase clocks
## and calls step_fx() once per simulation step, including while scrubbing a shot.

var variant_mode: int = 0
var panel_visible: bool = false
var panel_alpha: float = 0.0
var panel_quad: PackedVector2Array = PackedVector2Array() # TL, TR, BR, BL in pixels
var phase_name: String = "neutral"
var phase_t: float = 0.0
var impact_intensity: float = 0.0
var clash_pos: Vector2 = Vector2(640, 320)
var slice_progress: float = 0.0
var slice_p0: Vector2 = Vector2(0, 300)
var slice_p1: Vector2 = Vector2(1280, 420)
var telegraph_active: bool = false
var telegraph_pos: Vector2 = Vector2(820, 380)
var telegraph_t: float = 0.0
var counter_beam_alpha: float = 0.0
var counter_beam_p0: Vector2 = Vector2(0, 320)
var counter_beam_p1: Vector2 = Vector2(1280, 410)
var arena_effects: Array = []

const SCREEN := Vector2(1280, 720)
const SLICE_SEP := 0.14 # Same UV distance as comic_panel_slice.gdshader.
const INK := Color("080716")
const NAVY := Color("181137")
const CRIMSON := Color("ee193d")
const ORANGE := Color("ff8913")
const ALERT := Color("ff5a4e") # 繞背斬專用紅光
const GOLD := Color("ffbf34")
const CYAN := Color("24d7ff")
const ICE := Color("aaf7ff")
const PAPER := Color("fffdf2")
const PINK := Color("ff39c6")
const VIOLET := Color("8535ff")

enum Region { SCREEN_SPACE, INSIDE, FRAME, OUTSIDE }

var _region := Region.SCREEN_SPACE
var _opacity := 1.0
var _inward := PackedVector2Array()
var _split := false
var _cut_normal := Vector2.ZERO
var _translation := Vector2.ZERO
var _rng := RandomNumberGenerator.new()

# All strokes consist of convex pieces. Batch their triangles in painter's order
# so the dry-brush hairs and sparks don't each need a separate draw command.
var _vertices := PackedVector2Array()
var _colors := PackedColorArray()
var _indices := PackedInt32Array()


func set_variant(mode: int) -> void:
	variant_mode = clampi(mode, 0, 2)
	queue_redraw()


func trigger_arena_slash(pos: Vector2, dir: float, color: Color, radius: float = 95.0, is_heavy: bool = false) -> void:
	arena_effects.append({"kind": "slash", "pos": pos, "dir": dir, "color": color,
		"radius": maxf(radius, 1.0), "heavy": is_heavy, "age": 0.0, "life": 0.24 if is_heavy else 0.16})
	queue_redraw()


func trigger_arena_guard(pos: Vector2, dir: float, color: Color) -> void:
	arena_effects.append({"kind": "guard", "pos": pos, "dir": dir, "color": color,
		"age": 0.0, "life": 0.23})
	queue_redraw()


func trigger_arena_clash(pos: Vector2, left_color: Color, right_color: Color) -> void:
	arena_effects.append({"kind": "clash", "pos": pos, "left": left_color, "right": right_color,
		"age": 0.0, "life": 0.32})
	queue_redraw()


func trigger_arena_counter_burst(pos: Vector2, p0: Vector2, p1: Vector2) -> void:
	arena_effects.append({"kind": "counter", "pos": pos, "p0": p0, "p1": p1,
		"age": 0.0, "life": 0.4})
	queue_redraw()


func step_fx(dt: float) -> void:
	for i in range(arena_effects.size() - 1, -1, -1):
		var fx: Dictionary = arena_effects[i]
		fx.age += maxf(dt, 0.0)
		if fx.age >= fx.life:
			arena_effects.remove_at(i)
	queue_redraw()


func _draw() -> void:
	_vertices.clear()
	_colors.clear()
	_indices.clear()
	_region = Region.SCREEN_SPACE
	_opacity = 1.0
	for fx in arena_effects:
		_draw_arena(fx)
	if telegraph_active:
		_draw_telegraph(clampf(telegraph_t, 0.0, 1.0))
	if panel_visible and panel_alpha > 0.0 and panel_quad.size() == 4 and _prepare_panel():
		_draw_panel(clampf(phase_t, 0.0, 1.0), clampf(impact_intensity, 0.0, 1.0))
	_region = Region.SCREEN_SPACE
	_opacity = 1.0
	if counter_beam_alpha > 0.0:
		_draw_beam(counter_beam_p0, counter_beam_p1, clash_pos, clampf(counter_beam_alpha, 0.0, 1.0))
	if not _indices.is_empty():
		RenderingServer.canvas_item_add_triangle_array(get_canvas_item(), _indices, _vertices, _colors)


func _prepare_panel() -> bool:
	_inward.clear()
	for i in 4:
		var edge := panel_quad[(i + 1) % 4] - panel_quad[i]
		var next := panel_quad[(i + 2) % 4] - panel_quad[(i + 1) % 4]
		if edge.cross(next) <= 0.001:
			return false
		_inward.append(Vector2(-edge.y, edge.x).normalized())
	_prepare_slice()
	return true


func _prepare_slice() -> void:
	# The shader translates its lookup in UV. Translate geometry the opposite way.
	var cut := (slice_p1 - slice_p0) / SCREEN
	_split = slice_progress > 0.001 and cut.length_squared() > 0.00000001
	if _split:
		var tangent := cut.normalized()
		var normal := Vector2(-tangent.y, tangent.x)
		_cut_normal = (normal / SCREEN).normalized()
		var separation := SLICE_SEP
		# The showcase can override the shader default without a second API knob.
		var surface := get_node_or_null("../ComicPanelSurface") as ColorRect
		if surface != null and surface.material is ShaderMaterial:
			var value: Variant = surface.material.get_shader_parameter(&"slice_sep")
			if value is float or value is int:
				separation = float(value)
		_translation = (tangent + normal) * separation * slice_progress * SCREEN


# Sutherland-Hodgman clipping against one inward-facing half-plane.
func _clip(poly: PackedVector2Array, origin: Vector2, normal: Vector2) -> PackedVector2Array:
	var out := PackedVector2Array()
	var prev := poly[-1]
	var d0 := (prev - origin).dot(normal)
	for point in poly:
		var d1 := (point - origin).dot(normal)
		if (d0 < 0.0) != (d1 < 0.0):
			out.append(prev.lerp(point, d0 / (d0 - d1)))
		if d1 >= 0.0:
			out.append(point)
		prev = point
		d0 = d1
	return out


func _emit(poly: PackedVector2Array, color: Color, offset: Vector2 = Vector2.ZERO) -> void:
	var base := _vertices.size()
	for p in poly:
		_vertices.append(p + offset)
		_colors.append(color)
	for i in range(2, poly.size()):
		_indices.append(base)
		_indices.append(base + i - 1)
		_indices.append(base + i)


func _piece(poly: PackedVector2Array, color: Color) -> void:
	if not _split or _region == Region.SCREEN_SPACE:
		_emit(poly, color)
		return
	for side in [-1.0, 1.0]:
		var half := _clip(poly, slice_p0, _cut_normal * side)
		if half.size() >= 3:
			_emit(half, color, _translation * side)


func _paint_poly(poly: PackedVector2Array, color: Color) -> void:
	color.a *= _opacity
	if color.a < 0.002:
		return
	if _region == Region.INSIDE or _region == Region.OUTSIDE:
		# For the wrap, emit each rejected strip once and carry the remainder
		# forward. This subtracts the whole trapezoid, including its corners.
		for i in 4:
			var origin := panel_quad[i]
			var normal := _inward[i]
			var outside := 0
			for p in poly:
				if (p - origin).dot(normal) < 0.0:
					outside += 1
			if outside == 0:
				continue
			if outside == poly.size():
				if _region == Region.OUTSIDE:
					_piece(poly, color)
				return
			if _region == Region.OUTSIDE:
				_piece(_clip(poly, origin, -normal), color)
			poly = _clip(poly, origin, normal)
			if poly.size() < 3:
				return
		if _region == Region.OUTSIDE:
			return
	_piece(poly, color)


func _quad(a: Vector2, b: Vector2, c: Vector2, d: Vector2, color: Color) -> void:
	_paint_poly(PackedVector2Array([a, b, c, d]), color)


func _stroke(a: Vector2, b: Vector2, width: float, color: Color, end_width: float = -1.0) -> void:
	var n := (b - a).normalized().orthogonal() * 0.5
	var root := n * width
	var tip := n * (width if end_width < 0.0 else end_width)
	_quad(a - root, a + root, b + tip, b - tip, color)


func _shard(a: Vector2, b: Vector2, width: float, color: Color, bias: float = 0.36) -> void:
	var n := (b - a).normalized().orthogonal() * width * 0.5
	var mid := a.lerp(b, bias)
	_quad(a, mid - n, b, mid + n, color)


func _star(pos: Vector2, spikes: int, radius: float, inner: float, rotation_angle: float, color: Color) -> void:
	var valley := Vector2.from_angle(rotation_angle - PI / spikes) * inner
	for i in spikes:
		var angle := rotation_angle + i * TAU / spikes
		var tip := Vector2.from_angle(angle) * radius * (1.0 if i % 2 == 0 else 0.58)
		var next := Vector2.from_angle(angle + PI / spikes) * inner
		_quad(pos, pos + valley, pos + tip, pos + next, color)
		valley = next


func _arc(center: Vector2, radii: Vector2, start: float, sweep: float, width: float, color: Color, tapered: bool = false) -> void:
	var steps := maxi(8, ceili(absf(sweep) * 12.0))
	var prev := Vector2.from_angle(start)
	var w0 := 0.0 if tapered else width * 0.5
	for i in range(1, steps + 1):
		var t := float(i) / steps
		var unit := Vector2.from_angle(start + sweep * t)
		var w1 := width * 0.5 * (sin(PI * t) if tapered else 1.0)
		var a := center + prev * radii
		var b := center + unit * radii
		_quad(a - prev * w0, a + prev * w0, b + unit * w1, b - unit * w1, color)
		w0 = w1
		prev = unit


func _sparks(pos: Vector2, count: int, travel: float, t: float, primary: Color, secondary: Color) -> void:
	for i in count:
		var axis := Vector2.from_angle(TAU * (i + _rng.randf()) / count)
		var speed := _rng.randf_range(0.32, 1.0)
		var head := pos + axis * travel * (0.14 + 0.86 * t) * speed
		head.y += travel * 0.18 * t * t
		var tail := head - axis * (6.0 + speed * 46.0 * (1.0 - t))
		var color := primary if i % 3 else secondary
		_shard(tail, head, _rng.randf_range(2.0, 5.0), color, 0.72)
		if i % 3 == 0:
			var pixel := head.round() + axis * 7.0
			_stroke(pixel, pixel + Vector2(4, 0), 4, secondary)


func _crescent(pos: Vector2, facing: float, radius: float, color: Color, t: float, heavy: bool) -> void:
	var start := -1.95 + 1.28 * t
	var size := radius * (0.78 + 0.34 * t)
	var sweep := 2.45 + 0.45 * sin(t * PI)
	if facing < 0.0:
		start = PI - start
		sweep = -sweep
	var width := radius * (0.32 if heavy else 0.2)
	var radii := Vector2(size, size * 1.1)
	var core := color.lerp(Color.WHITE, 0.74)
	_arc(pos, radii * 0.98, start, sweep, width * 1.8, Color(color, 0.25), true)
	_arc(pos, radii, start, sweep, width, color, true)
	_arc(pos, radii * 1.045, start + sweep * 0.12, sweep * 0.86, width * 0.32, core, true)
	_arc(pos, radii * 0.84, start - sweep * 0.08, sweep * 0.83, 4, color, true)
	for i in 10:
		var angle := start + sweep * _rng.randf_range(0.08, 1.0)
		var tip := pos + Vector2.from_angle(angle) * radii * (1.1 + _rng.randf() * 0.25)
		var tail := tip + Vector2.from_angle(angle).orthogonal() * signf(sweep) * (9.0 + 24.0 * _rng.randf())
		_shard(tip, tail, 3, color if i % 2 else core)


func _draw_arena(fx: Dictionary) -> void:
	var t: float = fx.age / fx.life
	var pos: Vector2 = fx.pos
	_opacity = 1.0 - smoothstep(0.32, 1.0, t)
	_rng.seed = 719
	match fx.kind:
		"slash":
			_crescent(pos, fx.dir, fx.radius, fx.color, t, fx.heavy)
		"guard":
			var facing := -1.0 if fx.dir < 0.0 else 1.0
			var center := pos - Vector2(22 * facing, 0)
			var size := Vector2(28, 70) * (0.85 + 0.4 * t)
			var start := (PI if facing < 0.0 else 0.0) - 1.68
			_arc(center, size, start, 3.36, 36, Color(fx.color, 0.36), true)
			_arc(center, size, start, 3.36, 9, fx.color, true)
			_arc(center, size * 1.08, start, 3.36, 4, Color.WHITE, true)
			_star(pos, 4, 54.0 * (1.0 - t), 7, 0.28, PAPER)
			_sparks(pos, 17, 132, t, GOLD, ICE)
		"clash":
			_crescent(pos - Vector2(78, -16), 1, 107, fx.left, t, true)
			_crescent(pos + Vector2(78, -16), -1, 107, fx.right, t, true)
			var size := 130.0 * (1.0 - 0.74 * t)
			_star(pos, 8, size, size * 0.17, 0.3, GOLD)
			_star(pos, 8, size * 0.81, size * 0.14, 0.3, Color.WHITE)
			_sparks(pos, 32, 245, t, GOLD, ICE)
		"counter":
			# Hand off from the panel cut to the arena burst without a second
			# full-width slash across the still-visible viewport.
			if panel_visible:
				_opacity *= 1.0 - panel_alpha
			if counter_beam_alpha <= 0.0:
				_draw_beam(fx.p0, fx.p1, pos, 1.0 - t)
			_arc(pos, Vector2(185, 130) * (0.18 + t), 0, TAU, 6.0 * (1.0 - t), ICE)
			_sparks(pos, 31, 340, t, CYAN, GOLD)
	_opacity = 1.0


func _draw_telegraph(t: float) -> void:
	var pulse := sin(PI * t)
	var power := smoothstep(0.0, 0.13, t) * (1.0 - smoothstep(0.57, 1.0, t))
	# Overlapping elliptical bands darken the edges while leaving the arena clear.
	for i in 12:
		var f := i / 11.0
		_arc(SCREEN * 0.5, Vector2(756, 449) * (0.65 + f * 0.6), 0, TAU,
			104.0, Color(CRIMSON, (0.013 + f * f * 0.19) * pulse))
	_opacity = power
	var pos := telegraph_pos
	var reach := 1600.0 * smoothstep(0.0, 0.16, t)
	for tilt in [-0.42, 0.42]:
		var axis := Vector2.from_angle(tilt)
		var a := pos - axis * reach
		var b := pos + axis * reach
		_stroke(a, b, 20, Color(CRIMSON, 0.12))
		_stroke(a, b, 10, CRIMSON)
		_stroke(a, b, 6, ALERT)
		_stroke(a, b, 3, PAPER)
		_shard(pos - axis * 244, pos + axis * 244, 13, PAPER, 0.5)
	_star(pos, 12, 176.0 * power, 37.0 * power, -0.12, Color(ALERT, 0.22))
	_star(pos, 8, 101.0 * power, 31.0 * power, 0.17, ALERT)
	_shard(pos - Vector2(0, 63), pos + Vector2(0, 63), 84, Color.WHITE, 0.5)
	_star(pos, 4, 113.0 * power, 13.0 * power, -0.23, PAPER)
	_rng.seed = 555
	_sparks(pos, 16, 195.0, t, ALERT, PAPER)
	_opacity = 1.0


func _draw_beam(p0: Vector2, p1: Vector2, focus: Vector2, power: float) -> void:
	var axis := (p1 - p0).normalized()
	if axis == Vector2.ZERO:
		return
	var n := axis.orthogonal()
	var center := p0 + axis * (focus - p0).dot(axis)
	var a := center - axis * 1700.0
	var b := center + axis * 1700.0
	var width := 4.0 + 12.0 * power
	_stroke(a, b, width * 3.5, Color(CYAN, power * 0.10))
	_stroke(a, b, width * 1.6, Color(CYAN, power * 0.48))
	_stroke(a, b, width, Color(CYAN, power))
	_stroke(a, b, width * 0.55, Color(Color.WHITE, power))
	_shard(center - axis * 460 - n * width * 0.5, center + axis * 380 - n * width * 0.5,
		4.0, Color(GOLD, power))
	_rng.seed = 165
	for i in 12:
		var origin := center + n * _rng.randf_range(10, 42) * (-1 if i % 2 else 1)
		origin += axis * _rng.randf_range(-880, 760)
		_shard(origin, origin + axis * _rng.randf_range(80, 380), 2, Color(ICE, power * 0.72))
	_star(center, 8, 93.0 * power, 17.0 * power, axis.angle() + 0.28, Color(GOLD, power))
	_star(center, 4, 122.0 * power, 14.0 * power, axis.angle(), Color(Color.WHITE, power))


func _draw_panel(t: float, impact: float) -> void:
	_opacity = clampf(panel_alpha, 0.0, 1.0)
	_region = Region.INSIDE
	_rng.seed = 4807
	if phase_name == "closeup":
		_dash_lines(t)
	elif phase_name == "parry":
		if impact > 0.05:
			if variant_mode == 1:
				_ink_impact(t, impact)
			else:
				_zzz_impact(t, impact)
		if variant_mode != 1:
			_recoil(t)
	_region = Region.FRAME
	_rng.seed = 841
	var warm := ORANGE if phase_name in ["parry", "counter"] else CRIMSON
	if variant_mode == 0:
		_bezel()
	else:
		_ink_frame(CYAN if variant_mode == 2 else warm)
		if variant_mode == 2:
			_region = Region.OUTSIDE
			_wrap(t, impact, warm)


func _on_panel(u: float, v: float) -> Vector2:
	return panel_quad[0].lerp(panel_quad[1], u).lerp(panel_quad[3].lerp(panel_quad[2], u), v)


func _dash_lines(t: float) -> void:
	var entry := 1.0 - smoothstep(0.35, 1.0, t)
	for i in 38:
		var h := _rng.randf_range(0.03, 0.98)
		var end := _on_panel(_rng.randf_range(0.12, 0.69) - 0.19 * t, h)
		var length_px := _rng.randf_range(85, 510) * (0.6 + 0.4 * entry)
		var color := ICE if i % 4 else GOLD
		var width := _rng.randf_range(1.0, 4.0)
		_shard(end - Vector2(length_px, 0), end, width, Color(color, 0.63 * entry), 0.76)


func _recoil(t: float) -> void:
	var amount := smoothstep(0.44, 0.64, t) * (1.0 - smoothstep(0.73, 0.96, t))
	if amount <= 0.0:
		return
	_rng.seed = 4361
	for i in 82:
		var p := _on_panel(_rng.randf(), _rng.randf())
		var dx := _rng.randf_range(95, 475) * signf(p.x - clash_pos.x)
		var width := _rng.randf_range(0.8, 4.0)
		_shard(p, p + Vector2(dx, 0), width, Color(PAPER if i % 3 else NAVY, 0.32 * amount))


func _zzz_impact(t: float, impact: float) -> void:
	var pos := clash_pos
	var expansion := 1.0 - pow(1.0 - t, 3.0)
	var size := 0.28 + 0.72 * impact
	var burst := impact * lerpf(1.0, impact * impact, smoothstep(0.18, 0.56, t))
	var palette := [VIOLET, PINK, Color("ee91ff"), Color("5a1fd0"), CYAN]
	# Perimeter ZZZ speed-wedges frame the clash while keeping Kyo & Cistyra razor-clear in the center.
	for i in 36:
		var angle := (i + _rng.randf()) * TAU / 36.0 + 0.045 * expansion
		var axis := Vector2.from_angle(angle)
		var far := _rng.randf_range(390, 960) * (0.88 + 0.30 * expansion)
		var span := _rng.randf_range(8, 38) * size
		var start := pos + axis * (148.0 + 95.0 * expansion)
		var end := pos + axis * far
		var color: Color = palette[i % palette.size()]
		var opacity := burst * (0.24 if axis.y > 0.20 else 0.52)
		_shard(start, end, span, Color(color, opacity), 0.78)
	# Crisp manga speedlines radiating around the outer perimeter.
	for i in 84:
		var axis := Vector2.from_angle(TAU * (i + _rng.randf()) / 84.0)
		var near := _rng.randf_range(138, 440) + 85.0 * expansion
		var far := near + _rng.randf_range(150, 740)
		var thick := _rng.randf_range(1.0, 4.2)
		var shade := NAVY if i % 3 == 0 else Color.WHITE
		_stroke(pos + axis * near, pos + axis * far, 0.0, Color(shade, burst * 0.85), thick)
		if i % 5 == 0:
			var shift := axis.orthogonal() * 5.0
			_stroke(pos + axis * near + shift, pos + axis * far + shift, 1.4, Color(ICE, burst * 0.72))
	# Clean expanding metallic shockwave rings.
	var radius := 58.0 + 490.0 * expansion
	_arc(pos, Vector2(radius, radius * 0.82), 0, TAU, 5.0 * size, Color(ICE, impact * 0.92))
	_arc(pos, Vector2(radius + 11, radius * 0.82 + 9), 0, TAU, 2.0, Color(GOLD, impact * 0.85))
	_arc(pos, Vector2(radius, radius) * 0.69, -0.85 + t, 4.64, 5.5, Color(Color.WHITE, impact * 0.88), true)
	# Tight, razor-sharp Sekiro/ZZZ metallic clash star + golden-white spark needles (never obscures fighters!).
	for i in 18:
		var axis := Vector2.from_angle((i + _rng.randf() * 0.6) * TAU / 18.0)
		var tip := pos + axis * _rng.randf_range(70, 215) * size
		var w := _rng.randf_range(2.2, 8.5) * size
		_shard(pos, tip, w + 3.0, Color(GOLD if i % 2 == 0 else PINK, burst * 0.85), 0.22)
		_shard(pos, tip, w, Color(Color.WHITE, burst * 0.95), 0.22)
	_star(pos, 8, 96.0 * size, 16.0 * size, 0.12, Color(GOLD, impact))
	_star(pos, 4, 138.0 * size, 12.0 * size, -0.18, Color(Color.WHITE, impact))
	_sparks(pos, 72, 610, expansion, Color(GOLD, impact), Color(ORANGE, impact))


func _ink_impact(t: float, impact: float) -> void:
	var pos := clash_pos
	var saved := _opacity
	_opacity *= impact
	# Ink gathers at the edges, leaving the center of the shot legible.
	for edge in 4:
		var a := panel_quad[edge]
		var b := panel_quad[(edge + 1) % 4]
		for j in 5:
			var f := 0.085 * (j + 1)
			_quad(a, b, b.lerp(pos, f), a.lerp(pos, f), Color(INK, 0.22))
	for i in 48:
		var axis := Vector2.from_angle(TAU * (i + _rng.randf()) / 48.0)
		var start := pos + axis * _rng.randf_range(45, 275)
		var end := pos + axis * _rng.randf_range(470, 910)
		var shade := Color("f65a0d") if i % 3 == 0 else Color("040309")
		var width := _rng.randf_range(12, 65)
		_stroke(start, end, 0, Color(shade, 0.8), width)
		var offset := axis.orthogonal() * width * 0.42
		_shard(start + offset, end + offset, 3, ORANGE if i % 3 == 0 else INK)
	# Accelerating low sweep, high backswing and an opposing cold blade.
	var travel := smoothstep(0.0, 0.64, t)
	var low := _curve(_on_panel(-0.09, 0.51 - 0.19 * travel), _on_panel(0.19, 1.03),
		_on_panel(1.12, 1.12 - 0.11 * travel), _on_panel(0.86, 0.62 - 0.39 * travel))
	_ribbon(low, 79.0 + 19.0 * impact, ORANGE)
	var high := _curve(_on_panel(0.11 + 0.42 * travel, -0.09), pos - Vector2(35, 55),
		_on_panel(0.77, 0.24), _on_panel(0.96, 0.91))
	_ribbon(high, 39.0, ORANGE)
	var cold := _curve(_on_panel(0.25 - 0.16 * travel, 0.30 + 0.14 * travel),
		_on_panel(0.22, 0.53), _on_panel(0.39, 0.75), _on_panel(0.58 + 0.12 * travel, 0.84))
	_ribbon(cold, 32, CYAN)
	var size := 0.22 + 0.78 * impact
	_star(pos, 12, 194 * size, 42 * size, -0.21, INK)
	_star(pos, 12, 161 * size, 32 * size, -0.21, ORANGE)
	_star(pos, 8, 149 * size, 28 * size, -0.21, GOLD)
	_star(pos, 8, 135 * size, 23 * size, -0.21, Color.WHITE)
	_sparks(pos, 23, 382, 0.23 + 0.77 * travel, GOLD, PAPER)
	_opacity = saved


# Offsetting both adjacent lines to their intersection keeps a constant bezel
# thickness even when the four edges have very different slopes.
func _offset_quad(distance: float) -> PackedVector2Array:
	var corners := PackedVector2Array()
	for i in 4:
		var a := _inward[i - 1]
		var b := _inward[i]
		corners.append(panel_quad[i] - (a + b) * distance / maxf(0.001, 1.0 + a.dot(b)))
	return corners


func _band(outer: PackedVector2Array, inner: PackedVector2Array, color: Color) -> void:
	for i in 4:
		var j := (i + 1) % 4
		_quad(outer[i], outer[j], inner[j], inner[i], color)


func _depth(outer: PackedVector2Array, side: Color, bottom: Color) -> void:
	var shadow := Vector2(27, 43)
	var extrusion := Vector2(12, 19)
	for i in [1, 2]:
		var a := outer[i]
		var b := outer[i + 1]
		_quad(a, b, b + shadow, a + shadow, Color(INK, 0.74))
		_quad(a, b, b + extrusion, a + extrusion, side if i == 1 else bottom)


func _bezel() -> void:
	var outside := _offset_quad(12.0)
	_depth(outside, Color("777597"), Color("454263"))
	_band(_offset_quad(14.0), outside, INK)
	_band(outside, panel_quad, PAPER)
	_band(panel_quad, _offset_quad(-6.0), Color("040309"))


func _ink_frame(color: Color) -> void:
	var shade := color.darkened(0.54)
	var light := color.lerp(PAPER, 0.43)
	var flight := 1.0 - pow(1.0 - clampf(phase_t, 0.0, 1.0), 3.0)
	_depth(_offset_quad(8.0), shade.darkened(0.39), INK)
	_band(_offset_quad(8.0), _offset_quad(-10.0), INK)
	for edge in 4:
		var a := panel_quad[edge]
		var b := panel_quad[(edge + 1) % 4]
		var axis := (b - a).normalized()
		var n := -_inward[edge]
		var count := ceili(a.distance_to(b) / 21.0)
		var start := a - axis * 13.0
		var end := b + axis * 15.0
		var left := start + n * 11.0
		var right := start - n * 6.0
		for j in range(1, count + 1):
			var p := start.lerp(end, float(j) / count)
			var upper := p + n * _rng.randf_range(6, 17)
			var lower := p - n * _rng.randf_range(3, 9)
			_quad(left + n * 4, upper + n * 4, lower - n * 3, right - n * 3, shade)
			_quad(left, upper, lower, right, color)
			left = upper
			right = lower
		_stroke(a + n * 3.0, b + n * 1.5, 3.5, light, 1.0)
		for j in 21:
			var root := a.lerp(b, _rng.randf()) + n * _rng.randf_range(-5, 13)
			var tip := root + axis * _rng.randf_range(21, 143) + n * _rng.randf_range(-5, 18)
			var ink := shade if j % 4 == 0 else color
			_shard(root, tip, _rng.randf_range(1.0, 6.0), ink, 0.13)
		# Distinct long, dry bristles and chunky deposits at each turn.
		for j in 12:
			var root := b - axis * _rng.randf_range(0, 70) + n * _rng.randf_range(4, 14)
			var tip := b + axis * _rng.randf_range(9, 94) + n * _rng.randf_range(-13, 32)
			_stroke(root, tip, _rng.randf_range(1.5, 6.0), color if j % 3 else light, 0)
		for j in 22:
			var p := a.lerp(b, _rng.randf()) + n * _rng.randf_range(10, 28)
			p += flight * (n * (5 + j % 5 * 7) + axis * (j % 7 - 3) * 13)
			_drop(p, axis, _rng.randf_range(1.2, 5.5), color if j % 4 else light)


func _drop(pos: Vector2, axis: Vector2, radius: float, color: Color) -> void:
	var n := axis.orthogonal()
	var r := radius * axis
	var w := radius * n
	_paint_poly(PackedVector2Array([pos - r * 1.1, pos - r * 0.6 - w, pos + r * 0.7 - w * 0.75,
		pos + r * 1.6, pos + r * 0.38 + w * 0.93, pos - r * 0.72 + w * 0.71]), color)
	if radius > 4.0:
		_shard(pos + r * 0.4, pos + 4.9 * r + w * 0.6, radius * 0.53, color)


func _curve(a: Vector2, b: Vector2, c: Vector2, d: Vector2, steps: int = 36) -> PackedVector2Array:
	var path := PackedVector2Array()
	for i in range(steps + 1):
		path.append(a.bezier_interpolate(b, c, d, float(i) / steps))
	return path


# The brush is a stack of unequal continuous strips with a fibrous dry edge.
# Use one shared cross-section per sample to avoid seams around tight bends.
func _ribbon(path: PackedVector2Array, width: float, color: Color) -> void:
	var normals := PackedVector2Array()
	var widths := PackedFloat32Array()
	var last := path.size() - 1
	var shade := color.darkened(0.47)
	var light := color.lerp(PAPER, 0.41)
	for i in path.size():
		var tangent := path[mini(last, i + 1)] - path[maxi(0, i - 1)]
		normals.append(tangent.normalized().orthogonal())
		var t := float(i) / last
		var belly := pow(maxf(0.0, sin(t * PI)), 0.72) * (0.67 + 0.56 * t)
		widths.append(width * belly * _rng.randf_range(0.94, 1.06))
	var strands := [
		[-0.56, 0.54, shade], [-0.45, 0.47, color], [-0.31, -0.21, light],
		[0.25, 0.30, light], [0.48, 0.57, color], [-0.69, -0.63, color],
		[0.72, 0.75, color], [-0.77, -0.75, shade]
	]
	for j in strands.size():
		var strand: Array = strands[j]
		var begin := 0 if j < 3 else _rng.randi_range(0, 7)
		var finish := last if j < 3 else last - _rng.randi_range(0, 8)
		var left := path[begin] + normals[begin] * widths[begin] * float(strand[0])
		var right := left
		for i in range(begin + 1, finish + 1):
			var wobble := 0.0 if j < 2 else 0.072 * sin(i * 0.34 + j - phase_t * 4.0)
			var a := path[i] + normals[i] * widths[i] * (float(strand[0]) + wobble)
			var b := path[i] + normals[i] * widths[i] * (float(strand[1]) + wobble)
			if i == finish:
				b = a
			_quad(left, right, b, a, strand[2])
			left = a
			right = b
	for i in 40:
		var k := _rng.randi_range(1, last - 1)
		var axis := (path[k + 1] - path[k - 1]).normalized()
		var side := 1.0 if i % 2 else -1.0
		var offset := widths[k] * 0.51 + _rng.randf_range(0.0, width * 0.83)
		var p := path[k] + normals[k] * side * offset
		p += axis * (i % 5 + 1) * 21.0 * phase_t
		if i % 3 == 0:
			_shard(p, p - axis * _rng.randf_range(15, 101), _rng.randf_range(1, 5), color)
		else:
			_drop(p, axis, _rng.randf_range(1.4, 7.4), color if i % 4 else light)
	# Chipped edges and short, exposed bristle tracks inside the paint.
	for i in 28:
		var k := _rng.randi_range(2, last - 3)
		var side := 1.0 if i % 2 else -1.0
		var edge := side * _rng.randf_range(0.25, 0.54)
		var start := path[k] + normals[k] * widths[k] * edge
		var end := path[k + 2] + normals[k + 2] * widths[k + 2] * (edge + side * 0.07)
		_shard(start, end, _rng.randf_range(0.8, 3.8), shade if i % 3 else light, 0.18)


func _wrap(t: float, impact: float, color: Color) -> void:
	var hot := phase_name != "closeup"
	var growth := (0.5 + 0.5 * impact) if hot else 0.0
	var sweep := sin(t * PI)
	var bl := panel_quad[3]
	var br := panel_quad[2]
	var down := -_inward[2]
	var left := -_inward[3]
	var right := -_inward[1]
	var span := br - bl
	# Hug the lower corners before climbing the right edge. Keeping the belly
	# near the bezel leaves room for the HUD under the panel.
	var entry := bl + 12.0 * down - left * 3.0
	var exit := br + right * 27.0 + down * 3.0
	var depth := 68.0 + 6.0 * sweep - 13.0 * growth
	var path := _curve(_on_panel(0, 0.37 + 0.24 * t), bl + left * 74.0 - down * 151.0,
		bl + left * 71.0 - down * 20.0, entry, 14)
	var belly := _curve(entry, entry + span * 0.18 + down * depth,
		exit - span * 0.17 + down * depth, exit)
	var rise := _curve(exit, exit + right * 80.0 - down * 38.0,
		_on_panel(1.095, 0.52 - 0.23 * sweep), _on_panel(1.0, 0.23 - 0.25 * growth), 22)
	path.append_array(belly.slice(1))
	path.append_array(rise.slice(1))
	if hot:
		var return_path := _curve(path[-6], _on_panel(1.08, -0.20), _on_panel(0.42, -0.23), _on_panel(0.16 + 0.39 * t, 0.02))
		_ribbon(return_path, 31.0 + 13.0 * impact, color.darkened(0.29))
	_ribbon(path, 32.0 + growth * 44.0, color)


extends RefCounted

# 銀狼的決策引擎：只負責「下一招用什麼」，怎麼演由主程式的狀態執行。
# 主程式每次決策前把現況寫進 bb (黑板)：
#   dist 與玩家距離 / on_platform 玩家是否在台上 / pressure 近期被打次數 / phase 階段 / cornered 是否貼牆

const COOLDOWNS: Dictionary = {"backstep": 6.0, "slash": 0.0, "leap": 3.0, "slide": 3.5, "djump": 5.0, "drones": 18.0, "ult": 24.0, "wave": 6.0, "sp1_beams": 9.0, "sp2_blink": 5.0, "sp3_cubes": 12.0}
# 特寫是核心玩法，最多隔這麼多招就一定會出繞背斬
const MAX_MOVES_WITHOUT_BLINK: int = 4
# 開場固定順序，讓玩家依序認識每一招
const OPENING: Array[String] = ["slash", "slide", "sp2_blink", "djump", "wave", "slash", "sp3_cubes", "leap", "sp1_beams"]
# 進入第二階段後固定先亮出新招
const OPENING_P2: Array[String] = ["drones", "ult"]

var rng := RandomNumberGenerator.new()
var _cd: Dictionary = {}
var _last: String = ""
var _since_blink: int = 0
var _opening_idx: int = 0
var _opening: Array[String] = OPENING


func _init() -> void:
	rng.randomize()


func reset() -> void:
	_cd.clear()
	_last = ""
	_since_blink = 0
	_opening_idx = 0
	_opening = OPENING


func enter_phase2() -> void:
	_opening = OPENING_P2
	_opening_idx = 0


func tick(dt: float) -> void:
	for k in _cd.keys():
		_cd[k] = maxf(0.0, float(_cd[k]) - dt)


func decide(bb: Dictionary) -> String:
	var move: String = _choose(bb)
	_cd[move] = COOLDOWNS[move]
	if move == "backstep":
		return move
	_last = move
	_since_blink = 0 if move == "sp2_blink" else _since_blink + 1
	return move


func _choose(bb: Dictionary) -> String:
	if int(bb["pressure"]) >= 5 and float(_cd.get("backstep", 0.0)) <= 0.0 and float(bb["dist"]) < 170.0 and not bool(bb["on_platform"]):
		# 被連續壓制就拉開；貼牆時改用繞背脫身
		return "sp2_blink" if bool(bb["cornered"]) else "backstep"
	if _opening_idx < _opening.size():
		var op: String = _opening[_opening_idx]
		if not (op in ["slash", "slide"] and bool(bb["on_platform"])):
			_opening_idx += 1
			return op
	if _since_blink >= MAX_MOVES_WITHOUT_BLINK:
		return "sp2_blink"

	var w: Dictionary = {"slash": 6.0, "leap": 1.5, "slide": 2.2, "djump": 1.8, "wave": 2.0, "sp1_beams": 1.2, "sp2_blink": 2.5, "sp3_cubes": 1.2}
	if bool(bb["on_platform"]):
		# 光束和平砍打不到台上，改用躍斬追上去，或用方塊與繞背逼下來
		w = {"slash": 0.0, "leap": 3.0, "djump": 4.0, "sp1_beams": 0.0, "sp2_blink": 2.5, "sp3_cubes": 2.0}
	elif float(bb["dist"]) > 320.0:
		w = {"slash": 3.5, "leap": 2.5, "slide": 3.0, "djump": 2.5, "wave": 4.0, "sp1_beams": 1.8, "sp2_blink": 2.0, "sp3_cubes": 1.8}
	if int(bb["phase"]) >= 2:
		w["ult"] = 3.0
		w["drones"] = 0.0 if bool(bb["drones_out"]) else 3.5
	var total: float = 0.0
	for k in w.keys():
		if float(_cd.get(k, 0.0)) > 0.0 or (k == _last and k != "slash"):
			w[k] = 0.0
		elif k == _last:
			w[k] = float(w[k]) * 0.7
		total += float(w[k])
	if total <= 0.0:
		return "leap" if bool(bb["on_platform"]) else "slash"
	var r: float = rng.randf() * total
	for k in w.keys():
		r -= float(w[k])
		if r < 0.0:
			return str(k)
	return "slash"


# 給派生表用：還在冷卻的特殊招
func on_cooldown() -> Array:
	var out: Array = []
	for k in ["wave", "sp1_beams", "sp2_blink", "sp3_cubes"]:
		if float(_cd.get(k, 0.0)) > 0.0:
			out.append(k)
	return out


func note_used(move: String) -> void:
	if COOLDOWNS.has(move):
		_cd[move] = COOLDOWNS[move]
	if move == "sp2_blink":
		_since_blink = 0

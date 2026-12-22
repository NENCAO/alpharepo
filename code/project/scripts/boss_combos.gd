extends RefCounted

# ==============================================================================
# 銀狼的派生表 — 想改「砍完接什麼」或加新招，從這裡開始
# ==============================================================================
#
# 一次進攻 = 起手招 → 看結果 → 派生下一招 → … → 收招露出破綻
#
# 結果有三種：
#   clash  玩家拚刀成功
#   miss   落空或被翻滾躲掉
#   hit    砍中玩家
#
# 數字是權重，越大越常出現；第二階段另外寫在 DERIVE_P2，沒寫的沿用 DERIVE。
# "end" = 收招。如果是拚刀後收招，代表玩家拚贏，銀狼會被彈開、露出大破綻。
#
# 加新招的步驟：
#   1. 主程式 _start_boss_attack 與 _step_boss 加上這招怎麼演
#   2. 演完呼叫 _derive("clash" / "miss" / "hit")
#   3. 在下面的表加上「誰可以接到它」和「它之後接什麼」

# 平砍的刀數與節奏：at 起手時間 [一階, 二階]，gaps 之後每刀的間隔
const SLASH_PATTERNS: Dictionary = {
	"one": {"at": [0.46, 0.40], "gaps": []}, # 高舉過頭 → 單刀
	"three": {"at": [0.50, 0.44], "gaps": [0.42, 0.42]}, # 壓低收刀 → 穩定三連
	"three_slow": {"at": [0.50, 0.44], "gaps": [0.36, 0.74]}, # 壓低收刀 → 快、快、故意慢半拍
}

# 劍氣波放 1 / 2 / 3 / 4 道的權重 [一階, 二階]
const WAVE_COUNT_WEIGHTS: Array = [[3.0, 4.0, 2.0, 1.0], [2.0, 3.0, 3.0, 2.5]]
# 每道之間的間隔，隨機混用；0.62 是故意慢半拍
const WAVE_GAPS: Array[float] = [0.40, 0.40, 0.48, 0.62]

const DERIVE: Dictionary = {
	"one": {
		"clash": {"three": 4.0, "one": 1.5, "slide": 1.5, "backstep": 1.5, "sp2_blink": 1.5, "end": 2.0},
		"miss": {"three": 3.0, "slide": 2.0, "leap": 1.5, "end": 3.0},
		"hit": {"end": 1.0},
	},
	"three": {
		"clash": {"end": 5.0, "backstep": 2.0, "djump": 1.5, "wave": 1.5, "sp2_blink": 2.0},
		"miss": {"slide": 2.0, "leap": 2.0, "sp2_blink": 1.5, "end": 4.0},
		"hit": {"end": 1.0},
	},
	"leap": {
		"clash": {"one": 3.0, "three": 2.0, "slide": 1.5, "end": 4.0},
		"miss": {"one": 2.5, "slide": 2.0, "end": 4.0},
		"hit": {"end": 1.0},
	},
	# 滑鏟：會從身邊鏟過去，常常回身再砍
	"slide": {
		"clash": {"one": 3.0, "djump": 2.0, "three": 1.5, "end": 3.0},
		"miss": {"one": 3.5, "three": 2.0, "djump": 1.5, "end": 2.5},
		"hit": {"end": 1.0},
	},
	"djump": {
		"clash": {"slide": 2.5, "one": 2.0, "end": 4.0},
		"miss": {"slide": 3.0, "one": 1.5, "end": 3.0},
		"hit": {"end": 1.0},
	},
	# 召喚浮游炮後馬上貼上來，和炮擊一起夾攻
	"drones": {"miss": {"slide": 3.0, "djump": 2.0, "leap": 2.0, "wave": 1.5}},
	# 劍氣波：道數越少，越快貼上來；放滿四道就比較常收招喘氣
	"wave1": {"miss": {"slide": 3.0, "leap": 2.0, "three": 2.0, "one": 2.5, "end": 1.0}},
	"wave2": {"miss": {"djump": 2.5, "leap": 1.5, "sp2_blink": 2.5, "one": 1.5, "end": 2.0}},
	"wave3": {"miss": {"sp2_blink": 3.0, "leap": 2.0, "end": 3.0}},
	"wave4": {"miss": {"sp2_blink": 2.0, "end": 5.0}},
	# 後跳 = 預告下一招不是普通平砍
	"backstep": {
		"miss": {"wave": 4.0, "slide": 2.5, "djump": 2.0, "leap": 1.5, "sp1_beams": 2.0, "sp3_cubes": 2.0, "sp2_blink": 1.0},
	},
}

const DERIVE_P2: Dictionary = {
	"one": {
		"clash": {"three": 5.0, "one": 1.5, "slide": 2.0, "backstep": 2.0, "sp2_blink": 2.5, "djump": 1.5, "end": 1.0},
		"miss": {"three": 4.0, "slide": 3.0, "leap": 2.0, "wave": 2.0, "sp2_blink": 2.0, "end": 1.5},
		"hit": {"end": 1.0},
	},
	"three": {
		"clash": {"end": 4.0, "backstep": 2.5, "djump": 2.5, "wave": 2.5, "sp2_blink": 3.0, "one": 1.0},
		"miss": {"slide": 3.0, "leap": 2.0, "sp2_blink": 2.5, "end": 2.5},
		"hit": {"end": 1.0},
	},
}

# 一次進攻最多派生幾次 [一階, 二階]，到上限就強制收招
const MAX_CHAIN: Array[int] = [2, 4]

# 除錯顯示用的名稱
const NAMES: Dictionary = {
	"one": "一刀", "three": "三刀", "three_slow": "三刀·慢", "leap": "躍斬", "backstep": "後跳",
	"sp2_blink": "繞背斬", "sp1_beams": "光束", "sp3_cubes": "方塊", "slide": "滑鏟", "djump": "二段跳斬", "drones": "浮游炮", "ult": "終結技",
	"wave": "劍氣波", "wave1": "劍氣×1", "wave2": "劍氣×2", "wave3": "劍氣×3", "wave4": "劍氣×4", "end": "收招",
	"clash": "拚刀", "miss": "落空", "hit": "命中",
}


# blocked：還在冷卻、這次不能用的招
static func pick(from: String, result: String, phase: int, chain: int, blocked: Array) -> String:
	if chain >= MAX_CHAIN[phase - 1]:
		return "end"
	var key: String = "three" if from == "three_slow" else from
	var table: Dictionary = DERIVE_P2[key] if phase >= 2 and DERIVE_P2.has(key) else DERIVE.get(key, {})
	var w: Dictionary = table.get(result, {})
	var total: float = 0.0
	for k in w.keys():
		if not k in blocked:
			total += float(w[k])
	if total <= 0.0:
		return "end"
	var r: float = randf() * total
	for k in w.keys():
		if k in blocked:
			continue
		r -= float(w[k])
		if r < 0.0:
			return str(k)
	return "end"


static func pick_pattern(wanted: String = "") -> String:
	var p: String = wanted
	if p.is_empty():
		p = "one" if randf() < 0.45 else "three"
	if p == "three" and randf() < 0.45:
		p = "three_slow"
	return p


static func strike_times(pattern: String, phase: int, first_at: float = -1.0) -> Array[float]:
	var d: Dictionary = SLASH_PATTERNS[pattern]
	var at: float = first_at if first_at > 0.0 else float(d["at"][phase - 1])
	var out: Array[float] = [at]
	for g in d["gaps"]:
		at += float(g)
		out.append(at)
	return out

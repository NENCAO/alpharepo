extends RefCounted

# 戰鬥數值總表 — 想調手感改這裡就好，不用翻主程式。時間單位是秒，距離是像素。

# --- 移動與跳躍 ---
const RUN_SPEED: float = 470.0
const CHARGE_MOVE_SPEED: float = 230.0
const ATTACK_MOVE_SPEED: float = 270.0 # 揮棒時仍可移動
const GRAVITY_UP: float = 2100.0
const GRAVITY_FALL: float = 2850.0 # 下落加重，跳躍不飄
const MAX_FALL_SPEED: float = 1150.0
const JUMP_SPEED: float = 1045.0 # 最高約 250px，台子高 156px
const JUMP_CUT: float = 0.45 # 提早放開跳躍鍵 = 小跳
const DOUBLE_JUMP_SPEED: float = 930.0 # 二段跳再上升約 200px
const FLIP_TIME: float = 0.34
const WALL_JUMP_X: float = 560.0
const WALL_JUMP_Y: float = 960.0
const WALL_JUMP_SAME: float = 360.0
const WALL_JUMP_LOCK: float = 0.15
const WALL_SLIDE_SPEED: float = 170.0
const COYOTE_TIME: float = 0.10 # 剛離開平台邊緣仍可起跳
const INPUT_BUFFER: float = 0.18 # 提早按的鍵會記住

# --- 玩家攻擊 ---
# dur 總長 / on-off 判定開啟區間 / cancel 可接下一招 / reach 棒長 / lunge 前踏
# posture 軀幹傷害 / stop 頓幀 / recoil 玩家後座 / push 銀狼後退
const ATTACKS: Dictionary = {
	"atk1": {"dur": 0.40, "on": 0.05, "off": 0.15, "cancel": 0.31, "reach": 138.0, "lunge": 300.0, "posture": 1.0, "stop": 0.05, "shake": 3.0, "recoil": 150.0, "push": 110.0},
	"atk2": {"dur": 0.43, "on": 0.05, "off": 0.15, "cancel": 0.34, "reach": 142.0, "lunge": 330.0, "posture": 1.0, "stop": 0.055, "shake": 3.5, "recoil": 160.0, "push": 130.0},
	"atk3": {"dur": 0.58, "on": 0.12, "off": 0.23, "cancel": 0.48, "reach": 162.0, "lunge": 480.0, "posture": 2.5, "stop": 0.095, "shake": 7.5, "recoil": 330.0, "push": 270.0},
	"air": {"dur": 0.36, "on": 0.05, "off": 0.17, "cancel": 0.30, "reach": 138.0, "lunge": 0.0, "posture": 1.0, "stop": 0.05, "shake": 3.5, "recoil": 170.0, "push": 90.0},
	"charged": {"dur": 0.52, "on": 0.08, "off": 0.21, "cancel": 0.44, "reach": 182.0, "lunge": 540.0, "posture": 7.0, "stop": 0.12, "shake": 11.0, "recoil": 300.0, "push": 320.0},
}
const COMBO_KEEP: float = 0.40 # 停手多久內仍接續連段
const CHARGE_TIME: float = 0.45
const CHARGE_POSE_TIME: float = 0.18
const AIR_HIT_BOUNCE: float = 340.0

# --- 拚刀：攻擊就是招架 ---
# 銀狼的刀落下時，玩家的球棒判定剛打開不超過 CLASH_WINDOW 秒 → 拚刀。
# 太早揮 = 單純打中她、但也會被砍；太晚揮 = 被砍。
# 換算成按鍵：約在她出刀前 0.13 秒內按下。
const CLASH_WINDOW: float = 0.09
const CLASH_PERFECT: float = 0.05 # 繞背斬要更準 (出刀前約 0.10 秒內) 才進特寫
const CLASH_WINDOW_MASH: float = 0.02 # 她蓄勢後還連續亂揮，窗口縮成這樣
const CLASH_FRESH_GAP: float = 0.37 # 她蓄勢後的第二棒，要隔這麼久才不算亂揮
const CLASH_LATE: float = 0.07 # 球棒已經揮出、只差一點點，仍算同時
const CLASH_AUTO_FACE: float = 260.0 # 這個距離內沒按方向，揮棒會自動面向銀狼
const CLASH_PUSH: float = 190.0
const CLASH_FINAL_PUSH: float = 330.0

# --- 翻滾與受傷 ---
const ROLL_TIME: float = 0.28
const ROLL_INVULN: float = 0.27
const ROLL_GAP: float = 0.50 # 設計文件：翻滾之間空 0.5 秒
const ROLL_SPEED: float = 800.0
const HURT_TIME: float = 0.34
const HURT_INVULN: float = 0.95

# --- 軀幹值 (滿 100 可處決) ---
# 設計文件：主要靠拚刀與特寫累積，直接打只是輔助。
const POSTURE_CLASH: float = 3.5 # 每次拚刀
const POSTURE_CLASH_STEP: float = 0.5 # 同一輪連續拚刀，每次再多加
const POSTURE_CLASH_FINAL: float = 5.0 # 拚贏最後一刀
const POSTURE_CLOSEUP: float = 14.0
const POSTURE_FOLLOWUP: float = 16.0
const POSTURE_DODGE: float = 4.0
const POSTURE_CUBE: float = 5.0
const POSTURE_GIANT_CUBE: float = 18.0
const PUNISH_MULT: float = 2.0 # 破綻中被打，軀幹傷害加倍
const PASSIVE_DELAY: float = 4.5
const PASSIVE_RECOVER: float = 11.0

# --- 銀狼 (索引 0 = 第一階段，1 = 第二階段) ---
const BOSS_SCALE: float = 1.45 # 體型；判定與特效會跟著縮放
const BOSS_BODY: float = 26.0 # 身體半寬，算進玩家的攻擊距離
const SLASH_REACH: float = 215.0
const SLASH_HEIGHT: float = 120.0
const SLASH_START_DIST: float = 190.0 # 這個距離內就敢出刀
const SLASH_WINDUP_VARY: float = 0.12 # 起手長短隨機多 0～這麼多秒
# 一刀/三刀的節奏與派生邏輯在 boss_combos.gd
const GLINT_LEAD: float = 0.26 # 出刀前多久閃光
const DEFLECT_CHANCE: Array[float] = [0.40, 0.55] # 待機被砍時，同時出刀拚回來的機率
const IDLE_DIST: float = 165.0
const CHASE_SPEED: Array[float] = [360.0, 440.0]
const APPROACH_SPEED: Array[float] = [640.0, 740.0]
const BACKSTEP_SPEED: float = 760.0
# 躍斬：蹲下 → 躍起 → 落地出刀
const LEAP_CROUCH: float = 0.24
const LEAP_TIME: Array[float] = [0.56, 0.48]
const LEAP_HEIGHT: float = 190.0
const BLINK_AT: float = 0.22
const BLINK_DELAYS: Array = [[0.50], [0.50, 0.50, 0.72]] # 現身到出刀；第二階段有時故意慢半拍
const BEAM_HOP: float = 0.24 # 先後跳再架炮
const BEAM_CAST: Array[float] = [0.40, 0.32]
const BEAM_WARN: float = 0.54
const BEAM_FIRE: float = 0.22
const BEAM_STAGGER: float = 0.11
const BEAM_TOP: float = 492.0 # 光束高度，站台子上不會被打到
const CUBE_FIRST: float = 0.42
const CUBE_GAP: Array[float] = [0.74, 0.60]
const CUBE_GIANT_GAP: float = 0.95
# 出招後的破綻時間
const RECOVER_SLASH: Array[float] = [0.42, 0.34]
const RECOVER_LEAP: Array[float] = [0.60, 0.50]
const RECOVER_AFTER_HIT: float = 0.85 # 砍中玩家後停手，讓人喘口氣
const RECOVER_CLASH_WIN: float = 0.95 # 拚贏最後一刀的大破綻
const RECOVER_BLINK: Array[float] = [0.70, 0.60]
const RECOVER_BEAMS: Array[float] = [0.75, 0.65]
const RECOVER_CUBES: Array[float] = [1.10, 0.95]
const THINK_TIME: Array[float] = [0.28, 0.15]
const BROKEN_TIME: float = 5.2

# --- 劍氣波 (道數、間隔、派生在 boss_combos.gd) ---
const WAVE_CHARGE: Array[float] = [0.62, 0.50] # 強化武器的前搖
const WAVE_SPEED: Array[float] = [640.0, 740.0]
const WAVE_HEIGHT: float = 188.0
const WAVE_JUMP: float = 0.80 # 腳高過劍氣高度的這個比例就能越過 (台子上剛好安全)
const WAVE_CONTACT: float = 26.0 # 離玩家這麼近時判定
const WAVE_MIN_DIST: float = 230.0 # 比這近會先後跳
const WAVE_SWING_HOLD: float = 0.16
const WAVE_END_LAG: float = 0.26 # 最後一道放完到銜接下一招
const RECOVER_WAVE: Array[float] = [0.80, 0.65]
const POSTURE_WAVE: float = 2.5 # 每劈開一道

# --- 滑鏟 (開場就會用) ---
const SLIDE_CROUCH: Array[float] = [0.34, 0.28]
const SLIDE_SPEED: Array[float] = [1180.0, 1320.0]
const SLIDE_DIST: float = 560.0
const SLIDE_HEIGHT: float = 62.0 # 跳起來就能越過
const SLIDE_CONTACT: float = 74.0
# --- 二段跳斬 (開場就會用)：起跳 → 空中再跳一次 → 俯衝落斬 ---
const DJUMP_CROUCH: float = 0.24
const DJUMP_UP1: float = 0.30
const DJUMP_UP2: float = 0.34
const DJUMP_DIVE: float = 0.20
const DJUMP_H1: float = 150.0
const DJUMP_H2: float = 310.0
# --- 浮游炮 (第二階段) ---
const DRONE_COUNT: int = 4
const DRONE_LIFE: float = 13.0
const DRONE_SUMMON: float = 0.80
const DRONE_CHARGE: float = 0.55
const DRONE_LOCK: float = 0.16 # 發射前這麼久鎖定方向
const DRONE_GAP: float = 0.72 # 每台輪流開火的間隔
const DRONE_REST: float = 1.80 # 一輪打完的休息
const SHOT_SPEED: float = 800.0
const SHOT_CONTACT: float = 40.0
const POSTURE_SHOT: float = 2.0
const POSTURE_DRONE_KILL: float = 5.0
# --- 終結技 (第二階段)：只能迴避 ---
const ULT_CAST: float = 1.20
const ULT_LOCK: float = 0.35 # 施放後多久鎖定落點
const ULT_CLOSEUP: float = 2.05
const ULT_DELAY: float = 0.10 # 特寫結束到重壓落下
const ULT_FALL: float = 0.13
const ULT_WIDTH: float = 720.0 # 畫面寬 1280，超過一半
const ULT_LINGER: float = 0.55
const RECOVER_ULT: float = 1.70
const PHASE2_POSTURE: float = 0.90 # 第二階段比較耐打，軀幹累積打折

// 戰鬥與操作手感數值總表 — 對標原 Godot 專案 combat_tuning.gd
// 時間單位：秒；距離單位：1280x720 世界像素。
const Tuning = (() => {
  return {
    // --- 移動與跳躍 (1.A：保留 Web 關卡跳高上限，移植非對稱重力 + 瞬時起停 + 比例小跳) ---
    RUN_SPEED: 440,            // 原 Godot 470，Web 滑塊預設 440 (可調至 470+)
    CHARGE_MOVE_SPEED: 230,    // 蓄力移動速度
    ATTACK_MOVE_SPEED: 270,    // 揮棒時仍可移動，不釘原地
    GROUND_ACCEL: 5600,        // 地面極速起停（近瞬時響應，不再黏滯）
    AIR_ACCEL: 3800,           // 空中靈敏變向
    ATK_ACCEL_UP: 3200,        // 揮棒期間加速
    ATK_DECEL: 1450,           // 揮棒慣性衰減
    RECOIL_DECEL: 1700,        // 命中後座力衰減

    GRAVITY_UP: 2110,          // 上升重力（維持單跳最高 ~177px 不破關）
    GRAVITY_FALL: 2860,        // 下落加重 ~1.35x（對標 Godot 2850/2100，跳躍不飄）
    MAX_FALL_SPEED: 1180,      // 最大下落速度
    JUMP_SPEED: 865,           // 單跳初速（保留 Web 平台幾何）
    DOUBLE_JUMP_SPEED: 840,    // 二段跳初速
    JUMP_CUT: 0.45,            // 提早放開跳躍鍵 → 比例削速小跳
    JUMP_TAP_MULT: 0.72,       // 預輸入起跳時已放開鍵 → 小跳倍率
    FLIP_TIME: 0.34,           // 二段跳 360° 空中翻滾時長
    COYOTE_TIME: 0.10,         // 土狼時間
    INPUT_BUFFER: 0.18,        // 統一輸入緩衝（對標 Godot INPUT_BUFFER）
    CORNER_NUDGE: 14,          // 頭頂擦邊擠出寬容

    // --- 翻滾與受身 ---
    ROLL_TIME: 0.28,           // 翻滾時長（對標 Godot）
    ROLL_INVULN: 0.27,         // 無敵時間
    ROLL_GAP: 0.50,            // 翻滾結束後的冷卻間隔
    ROLL_SPEED: 800,           // 翻滾初速（線性衰減，衝刺感強）
    ROLL_DECEL: 820,           // 翻滾線性減速
    HURT_TIME: 0.34,           // 受擊硬直
    HURT_INVULN: 0.95,         // 受擊無敵（Boss 戰略短於探索）
    HURT_INVULN_ARENA: 0.78,
    PERFECT_DODGE_INVULN: 0.25,
    POSTURE_DODGE: 4.5,        // 極限閃避獎勵軀幹壓制

    // --- 玩家攻擊 5 招數據表 (對標 combat_tuning.gd ATTACKS) ---
    // dur 總長 / on-off 判定區間 / cancel 可接下招 / reach 棒長 / lunge 前踏
    // posture 軀幹壓制 / dmg 傷害 / stop 頓幀 / shake 震屏 / recoil 玩家後座 / push 銀狼後退
    ATTACKS: {
      atk1:    { dur: 0.40, on: 0.05, off: 0.15, cancel: 0.29, reach: 138, lunge: 300, posture: 7,  dmg: 2, stop: 0.050, shake: 3.0,  recoil: 150, push: 110 },
      atk2:    { dur: 0.43, on: 0.05, off: 0.15, cancel: 0.32, reach: 142, lunge: 330, posture: 8,  dmg: 2, stop: 0.055, shake: 3.5,  recoil: 160, push: 130 },
      atk3:    { dur: 0.56, on: 0.12, off: 0.23, cancel: 0.46, reach: 162, lunge: 480, posture: 12, dmg: 4, stop: 0.095, shake: 7.5,  recoil: 320, push: 260 },
      air:     { dur: 0.36, on: 0.05, off: 0.17, cancel: 0.28, reach: 138, lunge: 0,   posture: 8,  dmg: 2, stop: 0.050, shake: 3.5,  recoil: 160, push: 90  },
      charged: { dur: 0.52, on: 0.08, off: 0.21, cancel: 0.44, reach: 182, lunge: 540, posture: 19, dmg: 6, stop: 0.120, shake: 11.0, recoil: 290, push: 320 },
    },
    COMBO_KEEP: 0.42,          // 停手後連段保留時間
    CHARGE_TIME: 0.45,         // 蓄力滿時間
    CHARGE_POSE_TIME: 0.18,    // 進入蓄力姿勢時間
    AIR_HIT_BOUNCE: 340,       // 空中揮棒命中向上彈跳
    FAST_CLASH_LEAD: 0.45,     // Boss 快出刀時第 3 段自動切換快棒 atk1

    // --- 純 Godot 拚刀：攻擊即招架 (2.A) ---
    CLASH_WINDOW: 0.09,        // 揮棒判定打開後可拚刀的窗口（測試台滑塊可即時覆蓋）
    CLASH_PERFECT: 0.05,       // 精準拚刀窗口（紅光進特寫）
    CLASH_WINDOW_MASH: 0.025,  // 亂揮懲罰縮窗
    CLASH_FRESH_GAP: 0.36,     // 同一輪內隔這麼久揮棒才算「看準」而非亂揮
    CLASH_LATE: 0.07,          // 球棒剛起手差一點點時稍等一下再判（wait 機制）
    CLASH_AUTO_FACE: 260,      // 距離內沒按方向自動面向銀狼
    CLASH_PUSH: 190,           // 拚刀雙方彈開力道
    CLASH_FINAL_PUSH: 330,     // 拚贏最後一刀彈開力道
    CLASH_INVULN: 0.12,        // 拚刀成功短暫無敵防連傷

    // --- 軀幹壓制獎勵 ---
    POSTURE_CLASH: 14,
    POSTURE_CLASH_STEP: 3,     // 同一輪連拚每多一刀額外加成
    POSTURE_CLASH_PERFECT: 23,
    POSTURE_CLASH_HEAVY: 29,
    PUNISH_MULT: 1.45,         // 破綻中追打額外壓制

    // --- 視覺回饋 (Juice) ---
    SHAKE_DECAY: 32,           // 震屏衰減速度（px/s）
    GHOST_INTERVAL: 0.045,     // 殘影採樣間隔
    GHOST_LIFE: 0.21,          // 殘影存活時長
  }
})()

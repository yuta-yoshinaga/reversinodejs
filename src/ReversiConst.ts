/** マスの状態と設定の値を表す定数 */
const ReversiConst = {
  /** コマ無し */
  REVERSI_STS_NONE: 0,
  /** 黒 */
  REVERSI_STS_BLACK: 1,
  /** 白 */
  REVERSI_STS_WHITE: 2,
  /** ステータス最小値 */
  REVERSI_STS_MIN: 0,
  /** ステータス最大値 */
  REVERSI_STS_MAX: 2,
  /** 縦横マス数 */
  REVERSI_MASU_CNT: 8,

  /** 一人対戦 */
  DEF_MODE_ONE: 0,
  /** 二人対戦 */
  DEF_MODE_TWO: 1,

  /** CPU 弱い */
  DEF_TYPE_EASY: 0,
  /** CPU 普通 */
  DEF_TYPE_NOR: 1,
  /** CPU 強い */
  DEF_TYPE_HARD: 2,
  /** CPU やや強い */
  DEF_TYPE_FAIR: 3,

  /** コマ色 黒 */
  DEF_COLOR_BLACK: 0,
  /** コマ色 白 */
  DEF_COLOR_WHITE: 1,

  /** アシスト OFF */
  DEF_ASSIST_OFF: 0,
  /** アシスト ON */
  DEF_ASSIST_ON: 1,

  /** ゲームスピード 早い */
  DEF_GAME_SPD_FAST: 0,
  /** ゲームスピード 普通 */
  DEF_GAME_SPD_MID: 1,
  /** ゲームスピード 遅い */
  DEF_GAME_SPD_SLOW: 2,

  /** ゲームスピード 早い */
  DEF_GAME_SPD_FAST_VAL: 0,
  /** ゲームスピード 普通 */
  DEF_GAME_SPD_MID_VAL: 50,
  /** ゲームスピード 遅い */
  DEF_GAME_SPD_SLOW_VAL: 100,

  /** ゲームスピード 早い */
  DEF_GAME_SPD_FAST_VAL2: 0,
  /** ゲームスピード 普通 */
  DEF_GAME_SPD_MID_VAL2: 500,
  /** ゲームスピード 遅い */
  DEF_GAME_SPD_SLOW_VAL2: 1000,

  /** ゲームスピード 早い 終了時のアニメーションの最長時間(msec) */
  DEF_GAME_SPD_FAST_END: 1000,
  /** ゲームスピード 普通 終了時のアニメーションの最長時間(msec) */
  DEF_GAME_SPD_MID_END: 3000,
  /** ゲームスピード 遅い 終了時のアニメーションの最長時間(msec) */
  DEF_GAME_SPD_SLOW_END: 6000,

  /** 終了アニメーション OFF */
  DEF_END_ANIM_OFF: 0,
  /** 終了アニメーション ON */
  DEF_END_ANIM_ON: 1,

  /** マス縦横6 */
  DEF_MASU_CNT_6: 0,
  /** マス縦横8 */
  DEF_MASU_CNT_8: 1,
  /** マス縦横10 */
  DEF_MASU_CNT_10: 2,
  /** マス縦横12 */
  DEF_MASU_CNT_12: 3,
  /** マス縦横14 */
  DEF_MASU_CNT_14: 4,
  /** マス縦横16 */
  DEF_MASU_CNT_16: 5,

  /** マス縦横6 */
  DEF_MASU_CNT_6_VAL: 6,
  /** マス縦横8 */
  DEF_MASU_CNT_8_VAL: 8,
  /** マス縦横10 */
  DEF_MASU_CNT_10_VAL: 10,
  /** マス縦横12 */
  DEF_MASU_CNT_12_VAL: 12,
  /** マス縦横14 */
  DEF_MASU_CNT_14_VAL: 14,
  /** マス縦横16 */
  DEF_MASU_CNT_16_VAL: 16,
  /** マス縦横最大 */
  DEF_MASU_CNT_MAX_VAL: 16,
};

export = ReversiConst;

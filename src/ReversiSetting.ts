/*
 * ReversiSetting.ts
 * リバーシ設定クラス実装ファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2020 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

import ReversiConst = require("./ReversiConst");

/** 対局と画面の設定 */
class ReversiSetting {
  /** 対戦の種類（DEF_MODE_*） */
  public mMode: number = ReversiConst.DEF_MODE_ONE;
  /** CPU の強さ（DEF_TYPE_*） */
  public mType: number = ReversiConst.DEF_TYPE_HARD;
  /** CPU 対戦での人の色（REVERSI_STS_*） */
  public mPlayer: number = ReversiConst.REVERSI_STS_BLACK;
  /** 置ける場所の表示（DEF_ASSIST_*） */
  public mAssist: number = ReversiConst.DEF_ASSIST_ON;
  /** ゲームの速さ（DEF_GAME_SPD_*） */
  public mGameSpd: number = ReversiConst.DEF_GAME_SPD_MID;
  /** 終了時のアニメーション（DEF_END_ANIM_*） */
  public mEndAnim: number = ReversiConst.DEF_END_ANIM_ON;
  /** 設定画面でのマス数の選択肢（DEF_MASU_CNT_*） */
  public mMasuCntMenu: number = ReversiConst.DEF_MASU_CNT_8;
  /** 縦横のマス数 */
  public mMasuCnt: number = ReversiConst.DEF_MASU_CNT_8_VAL;

  /** CPU が打つまでの待ち時間（ミリ秒） */
  public mPlayCpuInterVal: number = ReversiConst.DEF_GAME_SPD_MID_VAL2;
  /** 石を 1 つ描くごとの待ち時間（ミリ秒） */
  public mPlayDrawInterVal: number = ReversiConst.DEF_GAME_SPD_MID_VAL;
  /** 終了時のアニメーションで、石を並べるごとの待ち時間（ミリ秒） */
  public mEndDrawInterVal: number = 100;
  /** 終了時のアニメーションの前後の待ち時間（ミリ秒） */
  public mEndInterVal: number = 500;
  /** テーマ名 */
  public mTheme: string = "Cerulean";
  /** プレイヤー1の色 */
  public mPlayerColor1: string = "#000000";
  /** プレイヤー2の色 */
  public mPlayerColor2: string = "#FFFFFF";
  /** 背景の色 */
  public mBackGroundColor: string = "#00FF00";
  /** 枠線の色 */
  public mBorderColor: string = "#000000";

  /** 初期設定を作る */
  public constructor() {}
}

export = ReversiSetting;

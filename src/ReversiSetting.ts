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

  /**
   * JSON 文字列から設定を作る。
   *
   * | 項目 | 検証 |
   * | --- | --- |
   * | Mode, Type, Player, Assist, GameSpd, EndAnim, MasuCnt | 定数の範囲内の整数（Type は DEF_TYPE_EASY から DEF_TYPE_FAIR） |
   * | MasuCntMenu, PlayCpuInterVal, PlayDrawInterVal, EndDrawInterVal, EndInterVal | 有限で 0 以上の数 |
   * | Theme, PlayerColor1, PlayerColor2, BackGroundColor, BorderColor | UTF-8 で 64 バイト以下 |
   *
   * @param para - 設定を表す JSON 文字列
   * @returns 検証済みの設定。形式または値が不正な場合は null
   */
  public static fromPara(para: unknown): ReversiSetting | null {
    if (typeof para !== "string") {
      return null;
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(para);
    } catch (error) {
      return null;
    }
    if (parsed === null || typeof parsed !== "object" || Array.isArray(parsed)) {
      return null;
    }

    const integerRange = (min: number, max: number) =>
      (value: unknown): boolean => typeof value === "number" && Number.isInteger(value) && value >= min && value <= max;
    const nonNegativeNumber = (value: unknown): boolean =>
      typeof value === "number" && Number.isFinite(value) && value >= 0;
    const shortText = (value: unknown): boolean => typeof value === "string" && Buffer.byteLength(value, "utf8") <= 64;
    const fields: Array<[string, keyof ReversiSetting, (value: unknown) => boolean]> = [
      ["Mode", "mMode", integerRange(ReversiConst.DEF_MODE_ONE, ReversiConst.DEF_MODE_TWO)],
      ["Type", "mType", integerRange(ReversiConst.DEF_TYPE_EASY, ReversiConst.DEF_TYPE_FAIR)],
      ["Player", "mPlayer", integerRange(ReversiConst.REVERSI_STS_BLACK, ReversiConst.REVERSI_STS_WHITE)],
      ["Assist", "mAssist", integerRange(ReversiConst.DEF_ASSIST_OFF, ReversiConst.DEF_ASSIST_ON)],
      ["GameSpd", "mGameSpd", integerRange(ReversiConst.DEF_GAME_SPD_FAST, ReversiConst.DEF_GAME_SPD_SLOW)],
      ["EndAnim", "mEndAnim", integerRange(ReversiConst.DEF_END_ANIM_OFF, ReversiConst.DEF_END_ANIM_ON)],
      ["MasuCntMenu", "mMasuCntMenu", nonNegativeNumber],
      ["MasuCnt", "mMasuCnt", integerRange(ReversiConst.DEF_MASU_CNT_6_VAL, ReversiConst.DEF_MASU_CNT_MAX_VAL)],
      ["PlayCpuInterVal", "mPlayCpuInterVal", nonNegativeNumber],
      ["PlayDrawInterVal", "mPlayDrawInterVal", nonNegativeNumber],
      ["EndDrawInterVal", "mEndDrawInterVal", nonNegativeNumber],
      ["EndInterVal", "mEndInterVal", nonNegativeNumber],
      ["Theme", "mTheme", shortText],
      ["PlayerColor1", "mPlayerColor1", shortText],
      ["PlayerColor2", "mPlayerColor2", shortText],
      ["BackGroundColor", "mBackGroundColor", shortText],
      ["BorderColor", "mBorderColor", shortText],
    ];
    const source = parsed as Record<string, unknown>;
    const setting = new ReversiSetting();
    const target = setting as unknown as Record<string, unknown>;
    for (const [name, property, isValid] of fields) {
      if (!Object.hasOwn(source, name) || source[name] === null) {
        continue;
      }
      if (!isValid(source[name])) {
        return null;
      }
      target[property] = source[name];
    }
    return setting;
  }
}

export = ReversiSetting;

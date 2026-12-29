/*
 * ReversiPlayInterfaceImpl.ts
 * リバーシプレイインタフェース実装ファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2020 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

import { ReversiPlayInterface } from "./ReversiPlayInterface";

import FuncsJson = require("./FuncsJson");

/** ページへの指示を JSON の形で作る */
class ReversiPlayInterfaceImpl
  implements ReversiPlayInterface {
  /** インスタンスを作る */
  public constructor() {}

  /**
   * メッセージを表示する指示を作る
   *
   * @param title - タイトル
   * @param msg - 本文
   * @returns ViewMsgDlg を呼び出すページへの指示
   */
  public viewMsgDlg(title: string, msg: string): FuncsJson {
    let funcs = new FuncsJson();
    funcs.Function = "ViewMsgDlg";
    funcs.Param1 = title;
    funcs.Param2 = msg;
    return funcs;
  }

  /**
   * 1 マスを描く指示を作る
   *
   * @param y - マスの Y 座標
   * @param x - マスの X 座標
   * @param sts - マスの状態（REVERSI_STS_*）
   * @param bk - マスの背景。{@link Reversi.getMasuStsEna} の値
   * @param text - マスに表示する、裏返せる石の数
   * @returns DrawSingle を呼び出すページへの指示
   */
  public drawSingle(
    y: number,
    x: number,
    sts: number,
    bk: number,
    text: string
  ): FuncsJson {
    let funcs = new FuncsJson();
    funcs.Function = "DrawSingle";
    funcs.Param1 = String(y);
    funcs.Param2 = String(x);
    funcs.Param3 = String(sts);
    funcs.Param4 = String(bk);
    funcs.Param5 = text;
    return funcs;
  }

  /**
   * 手番の表示を変える指示を作る
   *
   * @param text - 手番の文。空文字なら消す
   * @returns CurColMsg を呼び出すページへの指示
   */
  public curColMsg(text: string): FuncsJson {
    let funcs = new FuncsJson();
    funcs.Function = "CurColMsg";
    funcs.Param1 = text;
    return funcs;
  }

  /**
   * 石の数の表示を変える指示を作る
   *
   * @param text - 石の数の文。空文字なら消す
   * @returns CurStsMsg を呼び出すページへの指示
   */
  public curStsMsg(text: string): FuncsJson {
    let funcs = new FuncsJson();
    funcs.Function = "CurStsMsg";
    funcs.Param1 = text;
    return funcs;
  }

  /**
   * 対局の結果を伝える指示を作る
   *
   * @param winner - 勝った色（REVERSI_STS_*）。引き分けは 0
   * @param player - CPU 対戦での人の色。二人対戦では 0
   * @param level - CPU の強さ（DEF_TYPE_*）。二人対戦では 0
   * @returns GameResult を呼び出すページへの指示
   */
  public gameResult(winner: number, player: number, level: number): FuncsJson {
    let funcs = new FuncsJson();
    funcs.Function = "GameResult";
    funcs.Param1 = String(winner);
    funcs.Param2 = String(player);
    funcs.Param3 = String(level);
    return funcs;
  }

  /**
   * 最後に打ったマスを知らせる指示を作る
   * @param y - マスの Y 座標。ない場合は -1
   * @param x - マスの X 座標。ない場合は -1
   * @returns LastMove を呼び出すページへの指示
   */
  public lastMove(y: number, x: number): FuncsJson {
    const funcs = new FuncsJson();
    funcs.Function = "LastMove";
    funcs.Param1 = String(y);
    funcs.Param2 = String(x);
    return funcs;
  }

  /**
   * 棋譜と待ったの可否を知らせる指示を作る
   * @param text - 棋譜
   * @param canUndo - 待ったができるか
   * @returns Moves を呼び出すページへの指示
   */
  public moves(text: string, canUndo: boolean): FuncsJson {
    const funcs = new FuncsJson();
    funcs.Function = "Moves";
    funcs.Param1 = text;
    funcs.Param2 = canUndo ? "1" : "";
    return funcs;
  }

  /**
   * 次の指示まで待たせる指示を作る
   *
   * @param time - 待ち時間（ミリ秒）
   * @returns Wait を呼び出すページへの指示
   */
  public wait(time: number): FuncsJson {
    let funcs = new FuncsJson();
    funcs.Function = "Wait";
    funcs.Param1 = String(time);
    return funcs;
  }
}

export = ReversiPlayInterfaceImpl;

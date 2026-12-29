/*
 * ReversiPlayDelegate.ts
 * リバーシデリゲートファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2020 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

import { ReversiPlayInterface } from "./ReversiPlayInterface";

import FuncsJson = require("./FuncsJson");

/** ReversiPlay からの依頼を ReversiPlayInterface の実装へ渡す */
class ReversiPlayDelegate {
  /** ページへの指示を作る実装 */
  private impl: ReversiPlayInterface;

  /**
   * 渡す先を決める
   *
   * @param impl - ページへの指示を作る実装
   */
  public constructor(impl: ReversiPlayInterface) {
    this.impl = impl;
  }

  /**
   * メッセージを表示する指示を渡す先で作る
   *
   * @param title - タイトル
   * @param msg - 本文
   * @returns ViewMsgDlg を呼び出すページへの指示
   */
  public viewMsgDlg(title: string, msg: string): FuncsJson {
    return this.impl.viewMsgDlg(title, msg);
  }

  /**
   * 1 マスを描く指示を渡す先で作る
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
    return this.impl.drawSingle(y, x, sts, bk, text);
  }

  /**
   * 手番の表示を変える指示を渡す先で作る
   *
   * @param text - 手番の文。空文字なら消す
   * @returns CurColMsg を呼び出すページへの指示
   */
  public curColMsg(text: string): FuncsJson {
    return this.impl.curColMsg(text);
  }

  /**
   * 石の数の表示を変える指示を渡す先で作る
   *
   * @param text - 石の数の文。空文字なら消す
   * @returns CurStsMsg を呼び出すページへの指示
   */
  public curStsMsg(text: string): FuncsJson {
    return this.impl.curStsMsg(text);
  }

  /**
   * 対局の結果を伝える指示を渡す先で作る
   *
   * @param winner - 勝った色（REVERSI_STS_*）。引き分けは 0
   * @param player - CPU 対戦での人の色。二人対戦では 0
   * @param level - CPU の強さ（DEF_TYPE_*）。二人対戦では 0
   * @returns GameResult を呼び出すページへの指示
   */
  public gameResult(winner: number, player: number, level: number): FuncsJson {
    return this.impl.gameResult(winner, player, level);
  }

  /**
   * 最後に打ったマスを知らせる指示を渡す先で作る
   * @param y - マスの Y 座標。ない場合は -1
   * @param x - マスの X 座標。ない場合は -1
   * @returns LastMove を呼び出すページへの指示
   */
  public lastMove(y: number, x: number): FuncsJson { return this.impl.lastMove(y, x); }

  /**
   * 棋譜と待ったの可否を知らせる指示を渡す先で作る
   * @param text - 棋譜
   * @param canUndo - 待ったができるか
   * @returns Moves を呼び出すページへの指示
   */
  public moves(text: string, canUndo: boolean): FuncsJson { return this.impl.moves(text, canUndo); }

  /**
   * 次の指示まで待たせる指示を渡す先で作る
   *
   * @param time - 待ち時間（ミリ秒）
   * @returns Wait を呼び出すページへの指示
   */
  public wait(time: number): FuncsJson {
    return this.impl.wait(time);
  }
}

export = ReversiPlayDelegate;

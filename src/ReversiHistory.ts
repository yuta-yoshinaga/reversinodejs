/*
 * ReversiHistory.ts
 * リバーシ履歴クラス実装ファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2020 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

import ReversiPoint = require("./ReversiPoint");

/** 1 手の履歴 */
class ReversiHistory {
  /** 置いたマス */
  public point: ReversiPoint;
  /** 置いた石の色 */
  public color: number;

  /** 空の履歴を作る */
  public constructor() {
    this.point = new ReversiPoint();
    this.reset();
  }

  /** 履歴を消す */
  public reset(): void {
    this.point.x = -1;
    this.point.y = -1;
    this.color = -1;
  }
}

export = ReversiHistory;

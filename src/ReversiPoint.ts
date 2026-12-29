/*
 * ReversiPoint.ts
 * リバーシポイントクラス実装ファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2020 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

/** マスの座標 */
class ReversiPoint {
  /** X 座標 */
  public x: number;
  /** Y 座標 */
  public y: number;

  /** 座標を作る */
  public constructor() {
    this.x = 0;
    this.y = 0;
  }
}

export = ReversiPoint;

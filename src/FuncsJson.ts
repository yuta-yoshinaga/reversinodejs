/*
 * FuncsJson.ts
 * ファンクションJSONクラス実装ファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2020 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

/** ページへの指示 1 件。ページの関数名と引数 */
class FuncsJson {
  /** ページの関数名 */
  public Function: string;
  /** 1 番目の引数 */
  public Param1: string;
  /** 2 番目の引数 */
  public Param2: string;
  /** 3 番目の引数 */
  public Param3: string;
  /** 4 番目の引数 */
  public Param4: string;
  /** 5 番目の引数 */
  public Param5: string;

  /** 空の指示を作る */
  public constructor() {
    this.Function = '';
    this.Param1 = '';
    this.Param2 = '';
    this.Param3 = '';
    this.Param4 = '';
    this.Param5 = '';
  }
}

export = FuncsJson;

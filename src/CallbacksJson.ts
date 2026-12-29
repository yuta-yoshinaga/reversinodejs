/*
 * CallbacksJson.ts
 * コールバックJSONクラス実装ファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2020 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

import FuncsJson = require("./FuncsJson");

/** ページへの指示の一覧 */
class CallbacksJson {
  /** 指示。ページは先頭から順に実行する */
  public Funcs: FuncsJson[];

  /** 空の一覧を作る */
  public constructor() {
    this.Funcs = new Array();
  }
}

export = CallbacksJson;

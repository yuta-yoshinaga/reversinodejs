/*
 * ResJson.ts
 * レスポンスJSONクラス実装ファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2020 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

import CallbacksJson = require("./CallbacksJson");

/** ページへ返す応答 */
class ResJson {
  /** 処理の結果。成功なら [SUCCESS] */
  public Auth: string;
  /** ページへの指示 */
  public Callbacks: CallbacksJson;

  /** 空の応答を作る */
  public constructor() {
    this.Auth = "";
    this.Callbacks = null;
  }
}

export = ResJson;

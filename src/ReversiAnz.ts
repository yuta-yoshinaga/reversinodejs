/*
 * ReversiAnz.ts
 * リバーシ解析クラス実装ファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2017 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

/** あるマスに石を置いた場合の解析結果。own で始まる値は置いた側、付かない値は相手の、次の手を数えたもの。own の角や辺の数には、置いたマスも含む */
class ReversiAnz {
  /** 相手が 1 手で裏返せる石の数の最小値 */
  public min: number;
  /** 相手が 1 手で裏返せる石の数の最大値 */
  public max: number;
  /** 相手が 1 手で裏返せる石の数の平均 */
  public avg: number;
  /** 相手が置けるマスの数 */
  public pointCnt: number;
  /** 相手が角に置ける数 */
  public edgeCnt: number;
  /** 相手が角の隣に置ける数 */
  public edgeSideOneCnt: number;
  /** 相手が角から 2 つ離れたマスに置ける数 */
  public edgeSideTwoCnt: number;
  /** 相手が角から 3 つ以上離れた辺に置ける数 */
  public edgeSideThreeCnt: number;
  /** 相手がそのほかのマスに置ける数 */
  public edgeSideOtherCnt: number;
  /** 置いた側が 1 手で裏返せる石の数の最小値 */
  public ownMin: number;
  /** 置いた側が 1 手で裏返せる石の数の最大値 */
  public ownMax: number;
  /** 置いた側が 1 手で裏返せる石の数の平均 */
  public ownAvg: number;
  /** 置いた側が置けるマスの数 */
  public ownPointCnt: number;
  /** 置いた側が角に置ける数 */
  public ownEdgeCnt: number;
  /** 置いた側が角の隣に置ける数 */
  public ownEdgeSideOneCnt: number;
  /** 置いた側が角から 2 つ離れたマスに置ける数 */
  public ownEdgeSideTwoCnt: number;
  /** 置いた側が角から 3 つ以上離れた辺に置ける数 */
  public ownEdgeSideThreeCnt: number;
  /** 置いた側がそのほかのマスに置ける数 */
  public ownEdgeSideOtherCnt: number;
  /** 悪い手の点数。大きいほど悪い */
  public badPoint: number;
  /** 良い手の点数。大きいほど良い */
  public goodPoint: number;

  /** 空の解析結果を作る */
  public constructor() {
    this.reset();
  }

  /** 解析結果を消す */
  public reset(): void {
    this.min = 0;
    this.max = 0;
    this.avg = 0.0;
    this.pointCnt = 0;
    this.edgeCnt = 0;
    this.edgeSideOneCnt = 0;
    this.edgeSideTwoCnt = 0;
    this.edgeSideThreeCnt = 0;
    this.edgeSideOtherCnt = 0;
    this.ownMin = 0;
    this.ownMax = 0;
    this.ownAvg = 0.0;
    this.ownPointCnt = 0;
    this.ownEdgeCnt = 0;
    this.ownEdgeSideOneCnt = 0;
    this.ownEdgeSideTwoCnt = 0;
    this.ownEdgeSideThreeCnt = 0;
    this.ownEdgeSideOtherCnt = 0;
    this.badPoint = 0;
    this.goodPoint = 0;
  }

  /**
   * セッションに保存した値から解析結果を復元する
   *
   * @param session - 保存した ReversiAnz の値
   */
  public setSession(session: any): void {
    this.min = session.min;
    this.max = session.max;
    this.avg = session.avg;
    this.pointCnt = session.pointCnt;
    this.edgeCnt = session.edgeCnt;
    this.edgeSideOneCnt = session.edgeSideOneCnt;
    this.edgeSideTwoCnt = session.edgeSideTwoCnt;
    this.edgeSideThreeCnt = session.edgeSideThreeCnt;
    this.edgeSideOtherCnt = session.edgeSideOtherCnt;
    this.ownMin = session.ownMin;
    this.ownMax = session.ownMax;
    this.ownAvg = session.ownAvg;
    this.ownPointCnt = session.ownPointCnt;
    this.ownEdgeCnt = session.ownEdgeCnt;
    this.ownEdgeSideOneCnt = session.ownEdgeSideOneCnt;
    this.ownEdgeSideTwoCnt = session.ownEdgeSideTwoCnt;
    this.ownEdgeSideThreeCnt = session.ownEdgeSideThreeCnt;
    this.ownEdgeSideOtherCnt = session.ownEdgeSideOtherCnt;
    this.badPoint = session.badPoint;
    this.goodPoint = session.goodPoint;
  }
}

export = ReversiAnz;

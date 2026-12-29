/*
 * ReversiPlay.ts
 * リバーシプレイクラス実装ファイル
 * Author: Yuta Yoshinaga
 * Date: 2020.07.25
 *
 * Copyright (c) 2020 Yuta Yoshinaga.
 *
 * This software is released under the MIT License. See LICENSE.
 */

/** マス描画 */
var LC_MSG_DRAW = 0;
/** マス消去 */
var LC_MSG_ERASE = 1;
/** マス情報描画 */
var LC_MSG_DRAW_INFO = 2;
/** マス情報消去 */
var LC_MSG_ERASE_INFO = 3;
/** 全マス描画 */
var LC_MSG_DRAW_ALL = 4;
/** 全マス消去 */
var LC_MSG_ERASE_ALL = 5;
/** 全マス情報描画 */
var LC_MSG_DRAW_INFO_ALL = 6;
/** 全マス情報消去 */
var LC_MSG_ERASE_INFO_ALL = 7;
/** 描画終わり */
var LC_MSG_DRAW_END = 8;
/** 現在の色 */
var LC_MSG_CUR_COL = 9;
/** 現在の色消去 */
var LC_MSG_CUR_COL_ERASE = 10;
/** 現在のステータス */
var LC_MSG_CUR_STS = 11;
/** 現在のステータス消去 */
var LC_MSG_CUR_STS_ERASE = 12;
/** メッセージダイアログ */
var LC_MSG_MSG_DLG = 13;
/** 全マスビットマップインスタンスクリア */
var LC_MSG_DRAW_ALL_RESET = 14;

import ReversiPoint = require("./ReversiPoint");
import ReversiSearch = require("./ReversiSearch");
import ReversiConst = require("./ReversiConst");
import Reversi = require("./Reversi");
import ReversiSetting = require("./ReversiSetting");
import ReversiPlayDelegate = require("./ReversiPlayDelegate");
import CallbacksJson = require("./CallbacksJson");

/** 棋譜の 1 手 */
interface ReversiMove {
  /** 石の色 */
  color: number;
  /** Y 座標 */
  y: number;
  /** X 座標 */
  x: number;
}

/** 対局の進行と CPU の思考 */
class ReversiPlay {
  /** 盤とルール */
  private mReversi: Reversi;
  /** 対局の設定 */
  private mSetting: ReversiSetting;

  /** 今の手番の色。CPU 対戦では人の色 */
  private mCurColor: number = 0;

  /** CPU が打つ候補のうち、角の隣ではないマス */
  private mCpu: ReversiPoint[];
  /** CPU が打つ候補のうち、角の隣のマス */
  private mEdge: ReversiPoint[];


  /** 1 なら、対局の終了を知らせ済み */
  private mGameEndSts: number = 0;
  /** 1 の間は手を受け付けない */
  private mPlayLock: number = 0;

  /** ページへの指示を作るデリゲート */
  private mDelegate: ReversiPlayDelegate;
  /** たまったページへの指示 */
  private mCallbacks: CallbacksJson;
  /** 対局中に待ったを使ったか */
  private mUndone: boolean = false;

  /** 初期設定で対局を作る */
  public constructor() {
    this.mReversi = new Reversi(
      ReversiConst.DEF_MASU_CNT_MAX_VAL,
      ReversiConst.DEF_MASU_CNT_MAX_VAL
    );
    this.mSetting = new ReversiSetting();
    this.mCpu = new Array();
    this.mEdge = new Array();
    for (
      var i = 0;
      i <
      ReversiConst.DEF_MASU_CNT_MAX_VAL * ReversiConst.DEF_MASU_CNT_MAX_VAL;
      i++
    ) {
      this.mCpu[i] = new ReversiPoint();
      this.mEdge[i] = new ReversiPoint();
    }
    this.mDelegate = null;
    this.mCallbacks = null;
    this.reset();
  }

  /**
   * 人の 1 手を進める。CPU 対戦では、続けて CPU も打つ
   *
   * @param y - マスの Y 座標
   * @param x - マスの X 座標
   */
  public reversiPlay(y: number, x: number): void {
    var update: number = 0;
    var cpuEna: number = 0;
    var tmpCol: number = this.mCurColor;
    var ret: number;
    var pass: number = 0;

    if (this.mPlayLock == 1) return;
    this.mPlayLock = 1;
    if (this.mReversi.getColorEna(this.mCurColor) == 0) {
      if (this.mReversi.setMasuSts(this.mCurColor, y, x) == 0) {
        if (this.mSetting.mAssist == ReversiConst.DEF_ASSIST_ON) {
          // *** メッセージ送信 *** //
          this.execMessage(LC_MSG_ERASE_INFO_ALL, null);
        }
        this.sendDrawMsg(y, x); // 描画
        this.sendLastMove();
        this.drawUpdate(ReversiConst.DEF_ASSIST_OFF); // その他コマ描画
        if (this.mReversi.getGameEndSts() == 0) {
          if (tmpCol == ReversiConst.REVERSI_STS_BLACK)
            tmpCol = ReversiConst.REVERSI_STS_WHITE;
          else tmpCol = ReversiConst.REVERSI_STS_BLACK;
          if (this.mReversi.getColorEna(tmpCol) == 0) {
            if (this.mSetting.mMode == ReversiConst.DEF_MODE_ONE) {
              // CPU対戦
              cpuEna = 1;
            } else {
              // 二人対戦
              this.mCurColor = tmpCol;
              this.drawUpdate(this.mSetting.mAssist); // 次のプレイヤーコマ描画
            }
          } else {
            // *** パスメッセージ *** //
            this.reversiPlayPass(tmpCol);
            pass = 1;
          }
        } else {
          // *** ゲーム終了メッセージ *** //
          this.reversiPlayEnd();
        }
        update = 1;
      } else {
        // *** エラーメッセージ *** //
        this.viewMsgDlg("エラー", "そのマスには置けません。");
      }
    } else {
      if (this.mReversi.getGameEndSts() == 0) {
        if (tmpCol == ReversiConst.REVERSI_STS_BLACK)
          tmpCol = ReversiConst.REVERSI_STS_WHITE;
        else tmpCol = ReversiConst.REVERSI_STS_BLACK;
        if (this.mReversi.getColorEna(tmpCol) == 0) {
          if (this.mSetting.mMode == ReversiConst.DEF_MODE_ONE) {
            // CPU対戦
            update = 1;
            cpuEna = 1;
          } else {
            // 二人対戦
            this.mCurColor = tmpCol;
          }
        } else {
          // *** パスメッセージ *** //
          this.reversiPlayPass(tmpCol);
          pass = 1;
        }
      } else {
        // *** ゲーム終了メッセージ *** //
        this.reversiPlayEnd();
      }
    }
    if (pass == 1 && this.mSetting.mAssist == ReversiConst.DEF_ASSIST_ON) {
      // *** 同じプレイヤーが続けて打つので、置ける場所を描き直す *** //
      this.execMessage(LC_MSG_DRAW_INFO_ALL, null);
    }
    if (update == 1) {
      var waitTime = 0;
      if (cpuEna == 1) {
        waitTime = this.mSetting.mPlayCpuInterVal;
      }
      this.wait(waitTime);
      this.reversiPlaySub(cpuEna, tmpCol);
      this.mPlayLock = 0;
    } else {
      this.mPlayLock = 0;
    }
  }

  /**
   * CPU の手番を進める。人がパスになる間は、CPU が続けて打つ
   *
   * @param cpuEna - 1 なら CPU が打つ
   * @param tmpCol - CPU の色
   */
  public reversiPlaySub(cpuEna: number, tmpCol: number): void {
    var ret: number;
    for (var move = 0; ; move++) {
      ret = this.reversiPlayCpu(tmpCol, cpuEna, ReversiSearch.cpuBudget(move));
      cpuEna = 0;
      if (ret == 1) {
        if (this.mReversi.getGameEndSts() == 0) {
          if (this.mReversi.getColorEna(this.mCurColor) != 0) {
            // *** パスメッセージ *** //
            this.reversiPlayPass(this.mCurColor);
            cpuEna = 1;
          }
        } else {
          // *** ゲーム終了メッセージ *** //
          this.reversiPlayEnd();
        }
      }
      if (cpuEna == 0) break;
    }
  }

  /** 対局を終え、結果を知らせる */
  public reversiPlayEnd(): void {
    if (this.mGameEndSts == 0) {
      this.mGameEndSts = 1;
      var waitTime = this.gameEndAnimExec(); // 終了アニメ実行
      this.mPlayLock = 1;
      this.wait(waitTime);
      this.sendGameResult();

      if (this.mSetting.mEndAnim == ReversiConst.DEF_END_ANIM_ON) {
        // *** メッセージ送信 *** //
        this.execMessage(LC_MSG_CUR_COL, null);
        // *** メッセージ送信 *** //
        this.execMessage(LC_MSG_CUR_STS, null);
      }
    }
  }

  /** 対局結果と終了メッセージを知らせる */
  private sendGameResult(): void {
    var tmpMsg1, tmpMsg2, msgStr;
    var blk, whi;
    blk = this.mReversi.getBetCnt(ReversiConst.REVERSI_STS_BLACK);
    whi = this.mReversi.getBetCnt(ReversiConst.REVERSI_STS_WHITE);
    tmpMsg1 = "プレイヤー1 = " + String(blk) + " プレイヤー2 = " + String(whi);
    if (this.mSetting.mMode == ReversiConst.DEF_MODE_ONE) {
      if (whi == blk) tmpMsg2 = "引き分けです。";
      else if (whi < blk) {
        if (this.mCurColor == ReversiConst.REVERSI_STS_BLACK) tmpMsg2 = "あなたの勝ちです。";
        else tmpMsg2 = "あなたの負けです。";
      } else if (this.mCurColor == ReversiConst.REVERSI_STS_WHITE) tmpMsg2 = "あなたの勝ちです。";
      else tmpMsg2 = "あなたの負けです。";
    } else if (whi == blk) tmpMsg2 = "引き分けです。";
    else if (whi < blk) tmpMsg2 = "プレイヤー1の勝ちです。";
    else tmpMsg2 = "プレイヤー2の勝ちです。";
    msgStr = tmpMsg1 + "\n" + tmpMsg2;
    if (this.mSetting.mMode == ReversiConst.DEF_MODE_ONE && this.mUndone) {
      msgStr += "\n待ったを使ったので、戦績には数えません。";
    }
    this.gameResult(
      blk == whi ? ReversiConst.REVERSI_STS_NONE : blk > whi ? ReversiConst.REVERSI_STS_BLACK : ReversiConst.REVERSI_STS_WHITE,
      this.mSetting.mMode == ReversiConst.DEF_MODE_ONE && !this.mUndone ? this.mSetting.mPlayer : 0,
      this.mSetting.mMode == ReversiConst.DEF_MODE_ONE && !this.mUndone ? this.mSetting.mType : 0
    );
    this.viewMsgDlg("ゲーム終了", msgStr);
  }

  /** 現在の対局を変えずに盤を描き直す */
  public redraw(): void {
    if (this.mGameEndSts == 0) {
      this.drawUpdateForcibly(this.mSetting.mAssist);
      return;
    }
    this.drawUpdateForcibly(ReversiConst.DEF_ASSIST_OFF);
    this.sendGameResult();
  }

  /**
   * 同じ種類の未終了対局を新しい設定で続ける
   *
   * @param setting - 続行後に使う設定
   * @returns 対局を続けた場合は true
   */
  public continueGame(setting: ReversiSetting): boolean {
    if (
      this.mGameEndSts != 0 ||
      this.mSetting.mMode != setting.mMode ||
      this.mSetting.mType != setting.mType ||
      this.mSetting.mPlayer != setting.mPlayer ||
      this.mSetting.mMasuCnt != setting.mMasuCnt
    ) return false;
    this.mSetting = setting;
    this.applyGameSpd();
    this.redraw();
    return true;
  }

  /**
   * パスを知らせる
   *
   * @param color - パスになった色
   */
  public reversiPlayPass(color: number): void {
    // *** パスメッセージ *** //
    if (this.mSetting.mMode == ReversiConst.DEF_MODE_ONE) {
      if (color == this.mCurColor) this.viewMsgDlg("", "あなたはパスです。");
      else this.viewMsgDlg("", "CPUはパスです。");
    } else {
      if (color == ReversiConst.REVERSI_STS_BLACK)
        this.viewMsgDlg("", "プレイヤー1はパスです。");
      else this.viewMsgDlg("", "プレイヤー2はパスです。");
    }
  }

  /**
   * CPU が打つマスを決めて、石を置く
   *
   * @param color - CPU の色
   * @param cpuEna - 1 なら CPU が打つ
   * @returns 1: 石を置いた、0: 置いていない
   */
  /**
   * CPU が打つマスを決めて、石を置く
   *
   * @param color - CPU の色
   * @param cpuEna - 1 なら CPU が打つ
   * @param budget - 先読み探索に使う作業量の予算
   * @returns 1: 石を置いた、0: 置いていない
   */
  public reversiPlayCpu(color: number, cpuEna: number, budget: number): number {
    var update: number = 0;
    var setY: number;
    var setX: number;

    for (;;) {
      if (cpuEna == 1) {
        cpuEna = 0;
        var pCnt: number = this.mReversi.getPointCnt(color);
        var pInfo: ReversiPoint = this.mReversi.getPoint(
          color,
          Math.floor(Math.random() * pCnt)
        );
        if (pInfo != null) {
          setY = pInfo.y;
          setX = pInfo.x;
          if (this.mSetting.mType == ReversiConst.DEF_TYPE_HARD || this.mSetting.mType == ReversiConst.DEF_TYPE_FAIR) {
            var moves = this.searchMoves(color, ReversiSearch.levelBudget(this.mSetting.mType, this.mSetting.mMasuCnt, budget));
            var move = moves[Math.floor(Math.random() * moves.length)];
            setY = move.y;
            setX = move.x;
          } else if (this.mSetting.mType == ReversiConst.DEF_TYPE_NOR) {
            var cpuflg0 = 0;
            var cpuflg1 = 0;
            var cpuflg2 = 0;
            var cpuflg3 = 0;
            var mem = -1;
            var rcnt1 = 0;
            var rcnt2 = 0;
            var kadocnt = 0;
            var loop = this.mSetting.mMasuCnt * this.mSetting.mMasuCnt;
            var pcnt = 0;
            var othColor = color == ReversiConst.REVERSI_STS_BLACK ? ReversiConst.REVERSI_STS_WHITE : ReversiConst.REVERSI_STS_BLACK;
            var othBet = this.mReversi.getBetCnt(othColor);
            for (var i = 0; i < loop; i++) {
              this.mCpu[i].x = 0;
              this.mCpu[i].y = 0;
              this.mEdge[i].x = 0;
              this.mEdge[i].y = 0;
            }
            for (var i = 0; i < this.mSetting.mMasuCnt; i++) {
              for (var j = 0; j < this.mSetting.mMasuCnt; j++) {
                if (this.mReversi.getMasuStsEna(color, i, j) != 0) {
                  if (this.mReversi.getEdgeSideOne(i, j) == 0) {
                    this.mEdge[kadocnt].x = j;
                    this.mEdge[kadocnt].y = i;
                    kadocnt++;
                  } else {
                    this.mCpu[rcnt1].x = j;
                    this.mCpu[rcnt1].y = i;
                    rcnt1++;
                  }
                  // 角に置けるなら優先する
                  if (this.mReversi.getEdgeSideZero(i, j) == 0) {
                    cpuflg1 = 1;
                    rcnt2 = rcnt1 - 1;
                  }
                  // 角がなければ、角の二つ手前を優先する
                  if (cpuflg1 == 0 && this.mReversi.getEdgeSideTwo(i, j) == 0) {
                    cpuflg2 = 1;
                    rcnt2 = rcnt1 - 1;
                  }
                  // それもなければ、角の三つ手前を優先する
                  if (cpuflg1 == 0 && cpuflg2 == 0 && this.mReversi.getEdgeSideThree(i, j) == 0) {
                    cpuflg0 = 1;
                    rcnt2 = rcnt1 - 1;
                  }
                  if (this.mReversi.getMasuStsCnt(color, i, j) == othBet) {
                    setY = i;
                    setX = j;
                    pcnt = 1;
                  }
                }
              }
            }
            if (pcnt == 0) {
              if (rcnt1 != 0) {
                for (var i = 0; i < rcnt1; i++) {
                  if (this.mReversi.getMasuStsEna(color, this.mCpu[i].y, this.mCpu[i].x) == 2) mem = i;
                }
                if (mem == -1) mem = Math.floor(Math.random() * rcnt1);
              } else if (kadocnt != 0) {
                for (var i = 0; i < kadocnt; i++) {
                  if (this.mReversi.getMasuStsEna(color, this.mEdge[i].y, this.mEdge[i].x) == 2) mem = i;
                }
                if (mem == -1) mem = Math.floor(Math.random() * kadocnt);
                for (var i = 0; i < kadocnt; i++) {
                  if (this.mReversi.checkEdge(color, this.mEdge[i].y, this.mEdge[i].x) != 0 && cpuflg0 == 0 && cpuflg1 == 0 && cpuflg2 == 0) {
                    cpuflg3 = 1;
                    rcnt2 = i;
                  }
                }
              }
              if (cpuflg1 == 0 && cpuflg2 == 0 && cpuflg0 == 0 && cpuflg3 == 0) rcnt2 = mem;
              if (rcnt1 != 0) {
                setY = this.mCpu[rcnt2].y;
                setX = this.mCpu[rcnt2].x;
              } else if (kadocnt != 0) {
                setY = this.mEdge[rcnt2].y;
                setX = this.mEdge[rcnt2].x;
              }
            }
          }
          if (this.mReversi.setMasuSts(color, setY, setX) == 0) {
            this.sendDrawMsg(setY, setX);
            this.sendLastMove();
            update = 1;
          }
        }
      } else {
        break;
      }
    }
    if (update == 1) {
      this.drawUpdate(ReversiConst.DEF_ASSIST_OFF);
      if (this.mSetting.mAssist == ReversiConst.DEF_ASSIST_ON) this.execMessage(LC_MSG_DRAW_INFO_ALL, null);
    }
    return update;
  }

  /**
   * ルールで許された手から、探索で同じ最良評価になった手を返す
   *
   * @param color - 着手する色
   * @param budget - 先読み探索に使う作業量の予算
   * @returns 同じ最良評価になった手
   */
  private searchMoves(color: number, budget: number): ReversiPoint[] {
    var board = new Array<number>();
    for (var y = 0; y < this.mSetting.mMasuCnt; y++)
      for (var x = 0; x < this.mSetting.mMasuCnt; x++) board.push(this.mReversi.getMasuSts(y, x));
    var search = new ReversiSearch(board, this.mSetting.mMasuCnt, budget);
    var moves = new Array<ReversiPoint>();
    for (var i = 0; i < this.mReversi.getPointCnt(color); i++) moves.push(this.mReversi.getPoint(color, i));
    return search.best(moves, color);
  }

  /**
   * 変わったマス、手番、石の数を描き直す
   *
   * @param assist - DEF_ASSIST_ON なら、置ける場所の表示も描き直す
   */
  public drawUpdate(assist: number): void {
    if (assist == ReversiConst.DEF_ASSIST_ON) {
      for (var i = 0; i < this.mSetting.mMasuCnt; i++) {
        for (var j = 0; j < this.mSetting.mMasuCnt; j++) {
          this.sendDrawInfoMsg(i, j);
        }
      }
    }
    var waitTime = this.mSetting.mPlayDrawInterVal;
    for (var i = 0; i < this.mSetting.mMasuCnt; i++) {
      for (var j = 0; j < this.mSetting.mMasuCnt; j++) {
        if (
          this.mReversi.getMasuSts(i, j) != this.mReversi.getMasuStsOld(i, j)
        ) {
          this.wait(waitTime);
          this.sendDrawMsg(i, j);
        }
      }
    }
    // *** メッセージ送信 *** //
    this.execMessage(LC_MSG_CUR_COL, null);
    // *** メッセージ送信 *** //
    this.execMessage(LC_MSG_CUR_STS, null);
  }

  /**
   * すべてのマス、手番、石の数を描き直す
   *
   * @param assist - DEF_ASSIST_ON なら置ける場所を表示し、それ以外なら消す
   */
  public drawUpdateForcibly(assist: number): void {
    // *** メッセージ送信 *** //
    this.execMessage(LC_MSG_DRAW_ALL, null);
    if (assist == ReversiConst.DEF_ASSIST_ON) {
      // *** メッセージ送信 *** //
      this.execMessage(LC_MSG_DRAW_INFO_ALL, null);
    } else {
      // *** メッセージ送信 *** //
      this.execMessage(LC_MSG_ERASE_INFO_ALL, null);
    }
    this.sendLastMove();
    this.sendMoves();
    // *** メッセージ送信 *** //
    this.execMessage(LC_MSG_CUR_COL, null);
    // *** メッセージ送信 *** //
    this.execMessage(LC_MSG_CUR_STS, null);
  }

  /** 今の設定で新しい対局を始める。人が後手の CPU 対戦では、CPU が 1 手目を打つ */
  public reset(): void {
    this.mUndone = false;
    this.applyGameSpd();
    this.mCurColor = this.mSetting.mPlayer;
    if (this.mSetting.mMode == ReversiConst.DEF_MODE_TWO)
      this.mCurColor = ReversiConst.REVERSI_STS_BLACK;

    this.mReversi.setMasuCnt(this.mSetting.mMasuCnt); // マスの数設定

    this.mReversi.reset();
    if (this.mSetting.mMode == ReversiConst.DEF_MODE_ONE) {
      if (this.mCurColor == ReversiConst.REVERSI_STS_WHITE) {
        var pCnt = this.mReversi.getPointCnt(ReversiConst.REVERSI_STS_BLACK);
        var pInfo: ReversiPoint = this.mReversi.getPoint(
          ReversiConst.REVERSI_STS_BLACK,
          Math.floor(Math.random() * pCnt)
        );
        if (pInfo != null) {
          this.mReversi.setMasuSts(ReversiConst.REVERSI_STS_BLACK, pInfo.y, pInfo.x);
        }
      }
    }

    this.mPlayLock = 1;
    this.mGameEndSts = 0;

    this.drawUpdateForcibly(this.mSetting.mAssist);

    // *** 終了通知 *** //
    // *** メッセージ送信 *** //
    this.execMessage(LC_MSG_DRAW_END, null);
  }

  /** 対局の速さに応じた描画と CPU の待ち時間を設定する */
  private applyGameSpd(): void {
    if (this.mSetting.mGameSpd == ReversiConst.DEF_GAME_SPD_FAST) {
      this.mSetting.mPlayDrawInterVal = ReversiConst.DEF_GAME_SPD_FAST_VAL; // 描画のインターバル(msec)
      this.mSetting.mPlayCpuInterVal = ReversiConst.DEF_GAME_SPD_FAST_VAL2; // CPU対戦時のインターバル(msec)
    } else if (this.mSetting.mGameSpd == ReversiConst.DEF_GAME_SPD_MID) {
      this.mSetting.mPlayDrawInterVal = ReversiConst.DEF_GAME_SPD_MID_VAL; // 描画のインターバル(msec)
      this.mSetting.mPlayCpuInterVal = ReversiConst.DEF_GAME_SPD_MID_VAL2; // CPU対戦時のインターバル(msec)
    } else {
      this.mSetting.mPlayDrawInterVal = ReversiConst.DEF_GAME_SPD_SLOW_VAL; // 描画のインターバル(msec)
      this.mSetting.mPlayCpuInterVal = ReversiConst.DEF_GAME_SPD_SLOW_VAL2; // CPU対戦時のインターバル(msec)
    }

  }

  /**
   * 石を色ごとに並べ直す、終了時のアニメーションを描く
   *
   * @returns 結果を知らせるまでの待ち時間（ミリ秒）。アニメーションがオフなら 0
   */
  public gameEndAnimExec(): number {
    var bCnt,
      wCnt,
      offsetCnt = 2;
    var ret = 0;

    if (this.mSetting.mEndAnim == ReversiConst.DEF_END_ANIM_ON) {
      bCnt = this.mReversi.getBetCnt(ReversiConst.REVERSI_STS_BLACK);
      wCnt = this.mReversi.getBetCnt(ReversiConst.REVERSI_STS_WHITE);

      // *** 色、コマ数表示消去 *** //
      // *** メッセージ送信 *** //
      this.execMessage(LC_MSG_CUR_COL_ERASE, null);
      // *** メッセージ送信 *** //
      this.execMessage(LC_MSG_CUR_STS_ERASE, null);
      this.wait(this.mSetting.mEndInterVal);
      // *** マス消去 *** //
      for (var i = 0; i < this.mSetting.mMasuCnt; i++) {
        for (var j = 0; j < this.mSetting.mMasuCnt; j++) {
          this.mReversi.setMasuStsForcibly(
            ReversiConst.REVERSI_STS_NONE,
            i,
            j
          );
        }
      }
      // *** メッセージ送信 *** //
      this.execMessage(LC_MSG_ERASE_ALL, null);
      this.sendLastMove();

      // *** マス描画 *** //
      var bCnt2, wCnt2, bEnd, wEnd;
      bCnt2 = 0;
      wCnt2 = 0;
      bEnd = 0;
      wEnd = 0;
      var waitTime = this.mSetting.mEndDrawInterVal;
      for (var i = 0; i < this.mSetting.mMasuCnt; i++) {
        for (var j = 0; j < this.mSetting.mMasuCnt; j++) {
          if (bCnt2 < bCnt) {
            bCnt2++;
            this.mReversi.setMasuStsForcibly(
              ReversiConst.REVERSI_STS_BLACK,
              i,
              j
            );
            this.sendDrawMsg(i, j);
          } else {
            bEnd = 1;
          }
          if (wCnt2 < wCnt) {
            wCnt2++;
            this.mReversi.setMasuStsForcibly(
              ReversiConst.REVERSI_STS_WHITE,
              this.mSetting.mMasuCnt - 1 - i,
              this.mSetting.mMasuCnt - 1 - j
            );
            this.sendDrawMsg(
              this.mSetting.mMasuCnt - 1 - i,
              this.mSetting.mMasuCnt - 1 - j
            );
          } else {
            wEnd = 1;
          }
          if (bEnd == 1 && wEnd == 1) {
            break;
          } else {
            this.wait(this.mSetting.mEndDrawInterVal);
          }
        }
      }
      ret = this.mSetting.mEndInterVal;
    }
    return ret;
  }

  /**
   * 1 手進めて棋譜を返す
   * @param y - マスの Y 座標
   * @param x - マスの X 座標
   */
  public play(y: number, x: number): void {
    this.reversiPlay(y, x);
    this.sendMoves();
  }

  /**
   * 最後の手を戻し、盤を描き直す。CPU との対局では、人の最後の手とその後の CPU の手を戻す
   *
   * 終わった対局は、結果を知らせたあとなので変えない。
   */
  public undo(): void {
    const moves = this.getMoves();
    const keep = this.movesToKeep(moves);
    if (keep >= 0) {
      this.replay(moves.slice(0, keep));
      this.mUndone = true;
    }
    this.redraw();
  }

  /**
   * 待ったのあとに残る手の数を調べる
   *
   * @param moves - 対局の手
   * @returns 残る手の数。戻せる手がなければ -1
   */
  private movesToKeep(moves: ReversiMove[]): number {
    if (this.mGameEndSts != 0) return -1;
    return moves.findLastIndex((move) => this.mSetting.mMode == ReversiConst.DEF_MODE_TWO || move.color == this.mCurColor);
  }

  /**
   * 盤の履歴の写しを作る。盤は履歴の座標を使い回すため、写しでないと再生で変わる
   *
   * @returns 対局の手
   */
  public getMoves(): ReversiMove[] {
    const moves: ReversiMove[] = [];
    for (let i = 0; i < this.mReversi.getHistoryCnt(); i++) {
      const { color, point } = this.mReversi.getHistory(i);
      moves.push({ color, y: point.y, x: point.x });
    }
    return moves;
  }

  /**
   * 最初から手を打ち直し、次の手番を設定する。置けない色はパスになるので、色は手順から決める
   *
   * @param moves - 打つ手。色は使わない
   * @returns すべての手を打てたか
   */
  private replay(moves: ReversiMove[]): boolean {
    const opponent = (color: number): number =>
      color == ReversiConst.REVERSI_STS_BLACK ? ReversiConst.REVERSI_STS_WHITE : ReversiConst.REVERSI_STS_BLACK;
    const afterPass = (color: number): number => (this.mReversi.getColorEna(color) != 0 ? opponent(color) : color);
    this.mReversi.reset();
    let turn = afterPass(ReversiConst.REVERSI_STS_BLACK);
    for (const { y, x } of moves) {
      if (this.mReversi.setMasuSts(turn, y, x) != 0) return false;
      turn = afterPass(opponent(turn));
    }
    this.mCurColor = turn;
    return true;
  }

  /**
   * 設定と手から、終わっていない対局を作り直す。手はブラウザから来るので、対局で起こらないものは受け付けない
   *
   * @param setting - 検証済みの対局設定
   * @param points - 打ったマス
   * @param undone - 待ったを使ったか
   * @returns 作り直した対局。続けられない手順なら null
   */
  public static restore(setting: ReversiSetting, points: ReversiPoint[], undone: boolean): ReversiPlay | null {
    const game = new ReversiPlay();
    game.mSetting = setting;
    game.applyGameSpd();
    // 終了時のアニメーションの間隔は Cookie にないので、画面と同じ式で決める
    const ends = [ReversiConst.DEF_GAME_SPD_FAST_END, ReversiConst.DEF_GAME_SPD_MID_END, ReversiConst.DEF_GAME_SPD_SLOW_END];
    setting.mEndDrawInterVal = Math.floor(ends[setting.mGameSpd] / (setting.mMasuCnt * setting.mMasuCnt));
    game.mReversi.setMasuCnt(setting.mMasuCnt);
    if (!game.replay(points.map(({ y, x }) => ({ color: ReversiConst.REVERSI_STS_NONE, y, x })))) return null;
    // 返答のあとは、必ず置ける色の番になる。CPU の番にはならない
    if (game.mReversi.getColorEna(game.mCurColor) != 0) return null;
    if (setting.mMode == ReversiConst.DEF_MODE_ONE && game.mCurColor != setting.mPlayer) return null;
    game.mUndone = undone;
    return game;
  }

  /** 最後に打ったマスを知らせる。手がないときと、終了時のアニメーションで石を並べ直したあとは -1, -1 */
  private sendLastMove(): void {
    const sorted = this.mGameEndSts != 0 && this.mSetting.mEndAnim == ReversiConst.DEF_END_ANIM_ON;
    const last = sorted ? undefined : this.getMoves().at(-1);
    if (this.mDelegate != null && this.mCallbacks != null) this.mCallbacks.Funcs.push(this.mDelegate.lastMove(last?.y ?? -1, last?.x ?? -1));
  }

  /** 棋譜と、待ったができるかを知らせる */
  private sendMoves(): void {
    const moves = this.getMoves();
    const text = moves.map(({ color, y, x }) => `${color}${String.fromCharCode(97 + x)}${y + 1}`).join(" ");
    if (this.mDelegate != null && this.mCallbacks != null) this.mCallbacks.Funcs.push(this.mDelegate.moves(text, this.movesToKeep(moves) >= 0));
  }

  /**
   * 1 マスを描く
   *
   * @param y - マスの Y 座標
   * @param x - マスの X 座標
   */
  public sendDrawMsg(y: number, x: number): void {
    var mTmpPoint: any = new ReversiPoint();
    mTmpPoint.y = y;
    mTmpPoint.x = x;
    // *** メッセージ送信 *** //
    this.execMessage(LC_MSG_DRAW, mTmpPoint);
  }

  /**
   * 1 マスの、置ける場所の表示を描く
   *
   * @param y - マスの Y 座標
   * @param x - マスの X 座標
   */
  public sendDrawInfoMsg(y: number, x: number): void {
    var mTmpPoint: any = new ReversiPoint();
    mTmpPoint.y = y;
    mTmpPoint.x = x;
    // *** メッセージ送信 *** //
    this.execMessage(LC_MSG_DRAW_INFO, mTmpPoint);
  }

  /**
   * メッセージを表示するページへの指示を加える
   *
   * @param title - タイトル
   * @param msg - 本文
   */
  private viewMsgDlg(title: string, msg: string): void {
    if (this.mDelegate != null && this.mCallbacks != null) {
      this.mCallbacks.Funcs.push(this.mDelegate.viewMsgDlg(title, msg));
    }
  }

  /**
   * 1 マスを描くページへの指示を加える
   *
   * @param y - マスの Y 座標
   * @param x - マスの X 座標
   * @param sts - マスの状態（REVERSI_STS_*）
   * @param bk - マスの背景。{@link Reversi.getMasuStsEna} の値
   * @param text - マスに表示する、裏返せる石の数
   */
  private drawSingle(
    y: number,
    x: number,
    sts: number,
    bk: number,
    text: string
  ): void {
    if (this.mDelegate != null && this.mCallbacks != null) {
      if (text == "0") text = "";
      this.mCallbacks.Funcs.push(
        this.mDelegate.drawSingle(y, x, sts, bk, text)
      );
    }
  }

  /**
   * 手番の表示を変えるページへの指示を加える
   *
   * @param text - 手番の文。空文字なら消す
   */
  private curColMsg(text: string): void {
    if (this.mDelegate != null && this.mCallbacks != null) {
      this.mCallbacks.Funcs.push(this.mDelegate.curColMsg(text));
    }
  }

  /**
   * 石の数の表示を変えるページへの指示を加える
   *
   * @param text - 石の数の文。空文字なら消す
   */
  private curStsMsg(text: string): void {
    if (this.mDelegate != null && this.mCallbacks != null) {
      this.mCallbacks.Funcs.push(this.mDelegate.curStsMsg(text));
    }
  }

  /**
   * 対局の結果を伝えるページへの指示を加える
   *
   * @param winner - 勝った色（REVERSI_STS_*）。引き分けは 0
   * @param player - CPU 対戦での人の色。二人対戦では 0
   * @param level - CPU の強さ（DEF_TYPE_*）。二人対戦では 0
   */
  private gameResult(winner: number, player: number, level: number): void {
    if (this.mDelegate != null && this.mCallbacks != null) {
      this.mCallbacks.Funcs.push(this.mDelegate.gameResult(winner, player, level));
    }
  }

  /**
   * 次の指示まで待たせるページへの指示を加える
   *
   * @param time - 待ち時間（ミリ秒）
   */
  private wait(time: number): void {
    if (this.mDelegate != null && this.mCallbacks != null) {
      this.mCallbacks.Funcs.push(this.mDelegate.wait(time));
    }
  }

  /**
   * 描画の種類に応じて、ページへの指示を加える
   *
   * @param what - 描画の種類（LC_MSG_*）
   * @param obj - 1 マスだけを描く種類ではマスの座標。ほかの種類では null
   */
  private execMessage(what: number, obj: any): void {
    var dMode,
      dBack,
      dCnt,
      exec = 0;
    if (what == LC_MSG_DRAW) {
      // *** マス描画 *** //
      var msgPoint: ReversiPoint = obj;
      dMode = this.mReversi.getMasuSts(msgPoint.y, msgPoint.x);
      dBack = this.mReversi.getMasuStsEna(
        this.mCurColor,
        msgPoint.y,
        msgPoint.x
      );
      dCnt = this.mReversi.getMasuStsCnt(
        this.mCurColor,
        msgPoint.y,
        msgPoint.x
      );
      this.drawSingle(msgPoint.y, msgPoint.x, dMode, dBack, String(dCnt));
    } else if (what == LC_MSG_ERASE) {
      // *** マス消去 *** //
      var msgPoint: ReversiPoint = obj;
      this.drawSingle(msgPoint.y, msgPoint.x, 0, 0, String(0));
    } else if (what == LC_MSG_DRAW_INFO) {
      // *** マス情報描画 *** //
      var msgPoint: ReversiPoint = obj;
      dMode = this.mReversi.getMasuSts(msgPoint.y, msgPoint.x);
      dBack = this.mReversi.getMasuStsEna(
        this.mCurColor,
        msgPoint.y,
        msgPoint.x
      );
      dCnt = this.mReversi.getMasuStsCnt(
        this.mCurColor,
        msgPoint.y,
        msgPoint.x
      );
      this.drawSingle(msgPoint.y, msgPoint.x, dMode, dBack, String(dCnt));
    } else if (what == LC_MSG_ERASE_INFO) {
      // *** マス情報消去 *** //
      var msgPoint: ReversiPoint = obj;
      dMode = this.mReversi.getMasuSts(msgPoint.y, msgPoint.x);
      this.drawSingle(msgPoint.y, msgPoint.x, dMode, 0, String(0));
    } else if (what == LC_MSG_DRAW_ALL) {
      // *** 全マス描画 *** //
      for (var i = 0; i < this.mSetting.mMasuCnt; i++) {
        for (var j = 0; j < this.mSetting.mMasuCnt; j++) {
          dMode = this.mReversi.getMasuSts(i, j);
          dBack = this.mReversi.getMasuStsEna(this.mCurColor, i, j);
          dCnt = this.mReversi.getMasuStsCnt(this.mCurColor, i, j);
          this.drawSingle(i, j, dMode, dBack, String(dCnt));
        }
      }
    } else if (what == LC_MSG_ERASE_ALL) {
      // *** 全マス消去 *** //
      for (var i = 0; i < this.mSetting.mMasuCnt; i++) {
        for (var j = 0; j < this.mSetting.mMasuCnt; j++) {
          this.drawSingle(i, j, 0, 0, String(0));
        }
      }
    } else if (what == LC_MSG_DRAW_INFO_ALL) {
      // *** 全マス情報描画 *** //
      for (var i = 0; i < this.mSetting.mMasuCnt; i++) {
        for (var j = 0; j < this.mSetting.mMasuCnt; j++) {
          dMode = this.mReversi.getMasuSts(i, j);
          dBack = this.mReversi.getMasuStsEna(this.mCurColor, i, j);
          dCnt = this.mReversi.getMasuStsCnt(this.mCurColor, i, j);
          this.drawSingle(i, j, dMode, dBack, String(dCnt));
        }
      }
    } else if (what == LC_MSG_ERASE_INFO_ALL) {
      // *** 全マス情報消去 *** //
      for (var i = 0; i < this.mSetting.mMasuCnt; i++) {
        for (var j = 0; j < this.mSetting.mMasuCnt; j++) {
          dMode = this.mReversi.getMasuSts(i, j);
          this.drawSingle(i, j, dMode, 0, String(0));
        }
      }
    } else if (what == LC_MSG_DRAW_END) {
      this.mPlayLock = 0;
    } else if (what == LC_MSG_CUR_COL) {
      var tmpStr: string = "";
      if (this.mSetting.mMode == ReversiConst.DEF_MODE_ONE) {
        if (this.mCurColor == ReversiConst.REVERSI_STS_BLACK)
          tmpStr = "あなたはプレイヤー1です ";
        else tmpStr = "あなたはプレイヤー2です ";
      } else {
        if (this.mCurColor == ReversiConst.REVERSI_STS_BLACK)
          tmpStr = "プレイヤー1の番です ";
        else tmpStr = "プレイヤー2の番です ";
      }
      this.curColMsg(tmpStr);
    } else if (what == LC_MSG_CUR_COL_ERASE) {
      this.curColMsg("");
    } else if (what == LC_MSG_CUR_STS) {
      var tmpStr: string =
        "プレイヤー1 = " +
        this.mReversi.getBetCnt(ReversiConst.REVERSI_STS_BLACK) +
        " プレイヤー2 = " +
        this.mReversi.getBetCnt(ReversiConst.REVERSI_STS_WHITE);
      this.curStsMsg(tmpStr);
    } else if (what == LC_MSG_CUR_STS_ERASE) {
      this.curStsMsg("");
    } else if (what == LC_MSG_MSG_DLG) {
    } else if (what == LC_MSG_DRAW_ALL_RESET) {
    }
  }

  /**
   * 対局の設定を変える。盤に反映するには、続けて reset を呼ぶ
   *
   * @param mSetting - 新しい設定
   */
  public setSetting(mSetting: ReversiSetting): void {
    this.mSetting = mSetting;
  }

  /**
   * 対局の設定を取得する
   *
   * @returns 今の設定
   */
  public getetSetting(): ReversiSetting {
    return this.mSetting;
  }

  /**
   * 待ったを使った対局かを取得する
   *
   * @returns 使ったなら true
   */
  public isUndone(): boolean {
    return this.mUndone;
  }

  /**
   * 対局が終わったかを取得する
   *
   * @returns 終わったなら true
   */
  public isEnded(): boolean {
    return this.mGameEndSts != 0;
  }

  /**
   * ページへの指示を作るデリゲートを設定する
   *
   * @param mDelegate - デリゲート
   */
  public setmDelegate(mDelegate: ReversiPlayDelegate): void {
    this.mDelegate = mDelegate;
  }

  /**
   * ページへの指示を作るデリゲートを取得する
   *
   * @returns デリゲート
   */
  public getmDelegate(): ReversiPlayDelegate {
    return this.mDelegate;
  }

  /**
   * ページへの指示をためる先を設定する
   *
   * @param mCallbacks - 指示の一覧
   */
  public setmCallbacks(mCallbacks: CallbacksJson): void {
    this.mCallbacks = mCallbacks;
  }

  /**
   * たまったページへの指示を取得する
   *
   * @returns 指示の一覧
   */
  public getmCallbacks(): CallbacksJson {
    return this.mCallbacks;
  }

  /**
   * セッションに保存した値から対局を復元する
   *
   * @param session - 保存した ReversiPlay の値
   */
  public setSession(session: any): void {
    this.mReversi.setSession(session.mReversi);
    this.mSetting = session.mSetting;

    this.mCurColor = session.mCurColor;

    this.mCpu = session.mCpu;
    this.mEdge = session.mEdge;


    this.mGameEndSts = session.mGameEndSts;
    this.mPlayLock = session.mPlayLock;
    this.mUndone = session.mUndone || false;

    this.mDelegate = session.mDelegate;
    this.mCallbacks = session.mCallbacks;
  }
}

export = ReversiPlay;

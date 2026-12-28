// The body of the page. Reversi.start puts it into the element of the host page.
var REVERSI_MARKUP = `
    <div>
        <div class="reversi_field">
        </div>
        <div class="clearfix"></div>
    </div>
    <div class="net_msg" role="status">通信中です…</div>
    <div class="game_msgs" role="status"></div>
    <div class="sr-only last_move_text" role="status"></div>
    <div class="modal fade" id="appMenuModal" tabindex="-1" role="dialog" aria-labelledby="myModalLabel">
        <div class="modal-dialog" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <button type="button" class="close" data-dismiss="modal" aria-label="閉じる"><span aria-hidden="true">&times;</span></button>
                    <h4 class="modal-title" id="myModalLabel">設定</h4>
                </div>
                <div class="modal-body">
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mMode">
                        <div>対戦人数</div>
                        <hr>
                        <div class="btn-group" data-toggle="buttons" role="radiogroup" aria-label="対戦人数">
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mMode" autocomplete="off" value="0">一人</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mMode" autocomplete="off" value="1">二人</label>
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mType">
                        <div>CPU強さ</div>
                        <hr>
                        <div class="btn-group" data-toggle="buttons" role="radiogroup" aria-label="CPU強さ">
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mType" autocomplete="off" value="0">弱い</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mType" autocomplete="off" value="1">普通</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mType" autocomplete="off" value="3">やや強い</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mType" autocomplete="off" value="2">強い</label>
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mPlayer">
                        <div>色</div>
                        <hr>
                        <div class="btn-group" data-toggle="buttons" role="radiogroup" aria-label="色">
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mPlayer" autocomplete="off" value="1">ﾌﾟﾚｲﾔｰ1</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mPlayer" autocomplete="off" value="2">ﾌﾟﾚｲﾔｰ2</label>
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mAssist">
                        <div>アシストモード</div>
                        <hr>
                        <div class="btn-group" data-toggle="buttons" role="radiogroup" aria-label="アシストモード">
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mAssist" autocomplete="off" value="0">OFF</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mAssist" autocomplete="off" value="1">ON</label>
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mGameSpd">
                        <div>ゲームスピード</div>
                        <hr>
                        <div class="btn-group" data-toggle="buttons" role="radiogroup" aria-label="ゲームスピード">
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mGameSpd" autocomplete="off" value="0">速い</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mGameSpd" autocomplete="off" value="1">普通</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mGameSpd" autocomplete="off" value="2">遅い</label>
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mEndAnim">
                        <div>ゲーム終了アニメ</div>
                        <hr>
                        <div class="btn-group" data-toggle="buttons" role="radiogroup" aria-label="ゲーム終了アニメ">
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mEndAnim" autocomplete="off" value="0">OFF</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mEndAnim" autocomplete="off" value="1">ON</label>
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-6 col-xs-12" id="mMasuCntMenu">
                        <div>縦横マス数</div>
                        <hr>
                        <div class="btn-group" data-toggle="buttons" role="radiogroup" aria-label="縦横マス数">
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mMasuCntMenu" autocomplete="off" value="0">6</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mMasuCntMenu" autocomplete="off" value="1">8</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mMasuCntMenu" autocomplete="off" value="2">10</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mMasuCntMenu" autocomplete="off" value="3">12</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mMasuCntMenu" autocomplete="off" value="4">14</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mMasuCntMenu" autocomplete="off" value="5">16</label>
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-6 col-xs-12" id="mTheme">
                        <div>テーマ</div>
                        <hr>
                        <div class="btn-group" data-toggle="buttons" role="radiogroup" aria-label="テーマ">
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Cerulean">Cerulean</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Cosmo">Cosmo</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Cyborg">Cyborg</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Darkly">Darkly</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Flatly">Flatly</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Journal">Journal</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Lumen">Lumen</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Paper">Paper</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Readable">Readable</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Sandstone">Sandstone</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Simplex">Simplex</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Slate">Slate</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Solar">Solar</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Spacelab">Spacelab</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Superhero">Superhero</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="United">United</label>
                            <label class="btn btn-info btn-sm">
                                <input type="radio" name="mTheme" autocomplete="off" value="Yeti">Yeti</label>
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mPlayerColor1">
                        <div>プレイヤー1の石の色</div>
                        <hr>
                        <div>
                            <input id="playerColor1" type="text" class="minicolor" aria-label="プレイヤー1の石の色" data-control="wheel" value="#000000" style="height:34px;">
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mPlayerColor2">
                        <div>プレイヤー2の石の色</div>
                        <hr>
                        <div>
                            <input id="playerColor2" type="text" class="minicolor" aria-label="プレイヤー2の石の色" data-control="wheel" value="#ffffff" style="height:34px;">
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mBackGroundColor">
                        <div>マス背景の色</div>
                        <hr>
                        <div>
                            <input id="backGrdColor" type="text" class="minicolor" aria-label="マス背景の色" data-control="wheel" value="#00ff00" style="height:34px;">
                        </div>
                        <hr>
                    </div>
                    <div class="appMenuGrp col-sm-4 col-xs-6" id="mBorderColor">
                        <div>マス枠の色</div>
                        <hr>
                        <div>
                            <input id="borderColor" type="text" class="minicolor" aria-label="マス枠の色" data-control="wheel" value="#000000" style="height:34px;">
                        </div>
                        <hr>
                    </div>
                    <div class="clearfix"></div>
                </div>
                <div class="modal-footer">
                    <div class="choose">
                        <button type="button" class="btn btn-default" data-dismiss="modal">キャンセル</button>
                        <button type="button" class="btn btn-warning">デフォルト設定</button>
                        <button type="button" class="btn btn-primary apply">適用</button>
                    </div>
                    <div class="ask" role="group" aria-labelledby="settingsQuestion">
                        <p id="settingsQuestion">今の対局をやめて、この設定で新しく始めますか？</p>
                        <button type="button" class="btn btn-default back">設定に戻る</button>
                        <button type="button" class="btn btn-primary start">新しく始める</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
    <div class="modal fade" id="recordModal" tabindex="-1" role="dialog" aria-labelledby="recordModalLabel">
        <div class="modal-dialog" role="document">
            <div class="modal-content">
                <div class="modal-header">
                    <button type="button" class="close" data-dismiss="modal" aria-label="閉じる"><span aria-hidden="true">&times;</span></button>
                    <h4 class="modal-title" id="recordModalLabel">記録</h4>
                </div>
                <div class="modal-body">
                    <h5>この対局の棋譜</h5>
                    <p class="no_moves">まだ手がありません。</p>
                    <ol class="moves"></ol>
                    <p class="small">列は左から a、b、c、行は上から 1、2、3 と数えます。</p>
                    <hr>
                    <div id="mRecord">
                        <h5>CPUとの戦績</h5>
                        <ul class="list-inline"></ul>
                        <p class="small">待ったを使った対局は数えません。</p>
                    </div>
                    <button type="button" class="btn btn-default btn-sm clear">戦績を消す</button>
                    <div class="ask" role="group" aria-labelledby="clearQuestion">
                        <p id="clearQuestion">すべての強さの戦績を消しますか？元には戻せません。</p>
                        <button type="button" class="btn btn-default keep_record">やめる</button>
                        <button type="button" class="btn btn-danger clear_record">消す</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
    <div class="modal" id="resetModal" tabindex="-1" role="dialog" aria-labelledby="resetModalLabel">
        <div class="modal-dialog modal-sm" role="document">
            <div class="modal-content">
                <div class="modal-body" id="resetModalLabel">今の対局をやめて、新しく始めますか？</div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-default" data-dismiss="modal">対局を続ける</button>
                    <button type="button" class="btn btn-primary" data-dismiss="modal">新しく始める</button>
                </div>
            </div>
        </div>
    </div>
`;

// The body of the page. Reversi.start puts it into the element of the host page.
var REVERSI_MARKUP = `
    <div>
        <div class="reversi_field">
        </div>
        <div class="clearfix"></div>
    </div>
    <div class="net_msg" role="status">通信中です…</div>
    <div class="game_msgs" role="status"></div>
    <div class="visually-hidden last_move_text" role="status"></div>
    <div class="modal fade" id="appMenuModal" tabindex="-1" role="dialog" aria-labelledby="myModalLabel">
        <div class="modal-dialog">
            <div class="modal-content">
                <div class="modal-header">
                    <h4 class="modal-title fs-5" id="myModalLabel">設定</h4>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="閉じる"></button>
                </div>
                <div class="modal-body">
                    <div class="row">
                        <div class="appMenuGrp col-6 col-md-4" id="mMode">
                            <div>対戦人数</div>
                            <hr>
                            <div class="btn-group flex-wrap" role="radiogroup" aria-label="対戦人数">
                                <input type="radio" class="btn-check" name="mMode" id="mMode-0" autocomplete="off" value="0">
                                <label class="btn btn-info btn-sm" for="mMode-0">一人</label>
                                <input type="radio" class="btn-check" name="mMode" id="mMode-1" autocomplete="off" value="1">
                                <label class="btn btn-info btn-sm" for="mMode-1">二人</label>
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-6 col-md-4" id="mType">
                            <div>CPU強さ</div>
                            <hr>
                            <div class="btn-group flex-wrap" role="radiogroup" aria-label="CPU強さ">
                                <input type="radio" class="btn-check" name="mType" id="mType-0" autocomplete="off" value="0">
                                <label class="btn btn-info btn-sm" for="mType-0">弱い</label>
                                <input type="radio" class="btn-check" name="mType" id="mType-1" autocomplete="off" value="1">
                                <label class="btn btn-info btn-sm" for="mType-1">普通</label>
                                <input type="radio" class="btn-check" name="mType" id="mType-3" autocomplete="off" value="3">
                                <label class="btn btn-info btn-sm" for="mType-3">やや強い</label>
                                <input type="radio" class="btn-check" name="mType" id="mType-2" autocomplete="off" value="2">
                                <label class="btn btn-info btn-sm" for="mType-2">強い</label>
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-6 col-md-4" id="mPlayer">
                            <div>先手・後手</div>
                            <hr>
                            <div class="btn-group flex-wrap" role="radiogroup" aria-label="先手・後手">
                                <input type="radio" class="btn-check" name="mPlayer" id="mPlayer-1" autocomplete="off" value="1">
                                <label class="btn btn-info btn-sm" for="mPlayer-1">先手</label>
                                <input type="radio" class="btn-check" name="mPlayer" id="mPlayer-2" autocomplete="off" value="2">
                                <label class="btn btn-info btn-sm" for="mPlayer-2">後手</label>
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-6 col-md-4" id="mAssist">
                            <div>アシストモード</div>
                            <hr>
                            <div class="btn-group flex-wrap" role="radiogroup" aria-label="アシストモード">
                                <input type="radio" class="btn-check" name="mAssist" id="mAssist-0" autocomplete="off" value="0">
                                <label class="btn btn-info btn-sm" for="mAssist-0">OFF</label>
                                <input type="radio" class="btn-check" name="mAssist" id="mAssist-1" autocomplete="off" value="1">
                                <label class="btn btn-info btn-sm" for="mAssist-1">ON</label>
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-6 col-md-4" id="mGameSpd">
                            <div>ゲームスピード</div>
                            <hr>
                            <div class="btn-group flex-wrap" role="radiogroup" aria-label="ゲームスピード">
                                <input type="radio" class="btn-check" name="mGameSpd" id="mGameSpd-0" autocomplete="off" value="0">
                                <label class="btn btn-info btn-sm" for="mGameSpd-0">速い</label>
                                <input type="radio" class="btn-check" name="mGameSpd" id="mGameSpd-1" autocomplete="off" value="1">
                                <label class="btn btn-info btn-sm" for="mGameSpd-1">普通</label>
                                <input type="radio" class="btn-check" name="mGameSpd" id="mGameSpd-2" autocomplete="off" value="2">
                                <label class="btn btn-info btn-sm" for="mGameSpd-2">遅い</label>
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-6 col-md-4" id="mEndAnim">
                            <div>ゲーム終了アニメ</div>
                            <hr>
                            <div class="btn-group flex-wrap" role="radiogroup" aria-label="ゲーム終了アニメ">
                                <input type="radio" class="btn-check" name="mEndAnim" id="mEndAnim-0" autocomplete="off" value="0">
                                <label class="btn btn-info btn-sm" for="mEndAnim-0">OFF</label>
                                <input type="radio" class="btn-check" name="mEndAnim" id="mEndAnim-1" autocomplete="off" value="1">
                                <label class="btn btn-info btn-sm" for="mEndAnim-1">ON</label>
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-12 col-md-6" id="mMasuCntMenu">
                            <div>縦横マス数</div>
                            <hr>
                            <div class="btn-group flex-wrap" role="radiogroup" aria-label="縦横マス数">
                                <input type="radio" class="btn-check" name="mMasuCntMenu" id="mMasuCntMenu-0" autocomplete="off" value="0">
                                <label class="btn btn-info btn-sm" for="mMasuCntMenu-0">6</label>
                                <input type="radio" class="btn-check" name="mMasuCntMenu" id="mMasuCntMenu-1" autocomplete="off" value="1">
                                <label class="btn btn-info btn-sm" for="mMasuCntMenu-1">8</label>
                                <input type="radio" class="btn-check" name="mMasuCntMenu" id="mMasuCntMenu-2" autocomplete="off" value="2">
                                <label class="btn btn-info btn-sm" for="mMasuCntMenu-2">10</label>
                                <input type="radio" class="btn-check" name="mMasuCntMenu" id="mMasuCntMenu-3" autocomplete="off" value="3">
                                <label class="btn btn-info btn-sm" for="mMasuCntMenu-3">12</label>
                                <input type="radio" class="btn-check" name="mMasuCntMenu" id="mMasuCntMenu-4" autocomplete="off" value="4">
                                <label class="btn btn-info btn-sm" for="mMasuCntMenu-4">14</label>
                                <input type="radio" class="btn-check" name="mMasuCntMenu" id="mMasuCntMenu-5" autocomplete="off" value="5">
                                <label class="btn btn-info btn-sm" for="mMasuCntMenu-5">16</label>
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-12 col-md-6" id="mTheme">
                            <div>テーマ</div>
                            <hr>
                            <div class="btn-group flex-wrap" role="radiogroup" aria-label="テーマ">
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Cerulean" autocomplete="off" value="Cerulean">
                                <label class="btn btn-info btn-sm" for="mTheme-Cerulean">Cerulean</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Cosmo" autocomplete="off" value="Cosmo">
                                <label class="btn btn-info btn-sm" for="mTheme-Cosmo">Cosmo</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Cyborg" autocomplete="off" value="Cyborg">
                                <label class="btn btn-info btn-sm" for="mTheme-Cyborg">Cyborg</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Darkly" autocomplete="off" value="Darkly">
                                <label class="btn btn-info btn-sm" for="mTheme-Darkly">Darkly</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Flatly" autocomplete="off" value="Flatly">
                                <label class="btn btn-info btn-sm" for="mTheme-Flatly">Flatly</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Journal" autocomplete="off" value="Journal">
                                <label class="btn btn-info btn-sm" for="mTheme-Journal">Journal</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Litera" autocomplete="off" value="Litera">
                                <label class="btn btn-info btn-sm" for="mTheme-Litera">Litera</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Lumen" autocomplete="off" value="Lumen">
                                <label class="btn btn-info btn-sm" for="mTheme-Lumen">Lumen</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Materia" autocomplete="off" value="Materia">
                                <label class="btn btn-info btn-sm" for="mTheme-Materia">Materia</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Sandstone" autocomplete="off" value="Sandstone">
                                <label class="btn btn-info btn-sm" for="mTheme-Sandstone">Sandstone</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Simplex" autocomplete="off" value="Simplex">
                                <label class="btn btn-info btn-sm" for="mTheme-Simplex">Simplex</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Slate" autocomplete="off" value="Slate">
                                <label class="btn btn-info btn-sm" for="mTheme-Slate">Slate</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Solar" autocomplete="off" value="Solar">
                                <label class="btn btn-info btn-sm" for="mTheme-Solar">Solar</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Spacelab" autocomplete="off" value="Spacelab">
                                <label class="btn btn-info btn-sm" for="mTheme-Spacelab">Spacelab</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Superhero" autocomplete="off" value="Superhero">
                                <label class="btn btn-info btn-sm" for="mTheme-Superhero">Superhero</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-United" autocomplete="off" value="United">
                                <label class="btn btn-info btn-sm" for="mTheme-United">United</label>
                                <input type="radio" class="btn-check" name="mTheme" id="mTheme-Yeti" autocomplete="off" value="Yeti">
                                <label class="btn btn-info btn-sm" for="mTheme-Yeti">Yeti</label>
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-6 col-md-4" id="mPlayerColor1">
                            <div>プレイヤー1の石の色</div>
                            <hr>
                            <div>
                                <input id="playerColor1" type="text" class="minicolor" aria-label="プレイヤー1の石の色" data-control="wheel" value="#000000" style="height:34px;">
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-6 col-md-4" id="mPlayerColor2">
                            <div>プレイヤー2の石の色</div>
                            <hr>
                            <div>
                                <input id="playerColor2" type="text" class="minicolor" aria-label="プレイヤー2の石の色" data-control="wheel" value="#ffffff" style="height:34px;">
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-6 col-md-4" id="mBackGroundColor">
                            <div>マス背景の色</div>
                            <hr>
                            <div>
                                <input id="backGrdColor" type="text" class="minicolor" aria-label="マス背景の色" data-control="wheel" value="#00ff00" style="height:34px;">
                            </div>
                            <hr>
                        </div>
                        <div class="appMenuGrp col-6 col-md-4" id="mBorderColor">
                            <div>マス枠の色</div>
                            <hr>
                            <div>
                                <input id="borderColor" type="text" class="minicolor" aria-label="マス枠の色" data-control="wheel" value="#000000" style="height:34px;">
                            </div>
                            <hr>
                        </div>
                    </div>
                </div>
                <div class="modal-footer">
                    <div class="choose">
                        <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">キャンセル</button>
                        <button type="button" class="btn btn-warning">デフォルト設定</button>
                        <button type="button" class="btn btn-primary apply">適用</button>
                    </div>
                    <div class="ask" role="group" aria-labelledby="settingsQuestion">
                        <p id="settingsQuestion">今の対局をやめて、この設定で新しく始めますか？</p>
                        <button type="button" class="btn btn-secondary back">設定に戻る</button>
                        <button type="button" class="btn btn-primary start">新しく始める</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
    <div class="modal fade" id="recordModal" tabindex="-1" role="dialog" aria-labelledby="recordModalLabel">
        <div class="modal-dialog">
            <div class="modal-content">
                <div class="modal-header">
                    <h4 class="modal-title fs-5" id="recordModalLabel">記録</h4>
                    <button type="button" class="btn-close" data-bs-dismiss="modal" aria-label="閉じる"></button>
                </div>
                <div class="modal-body">
                    <h5 class="fs-6">この対局の棋譜</h5>
                    <p class="no_moves">まだ手がありません。</p>
                    <ol class="moves"></ol>
                    <p class="small">列は左から a、b、c、行は上から 1、2、3 と数えます。</p>
                    <hr>
                    <div id="mRecord">
                        <h5 class="fs-6">CPUとの戦績</h5>
                        <ul class="list-inline"></ul>
                        <p class="small">待ったを使った対局は数えません。</p>
                    </div>
                    <button type="button" class="btn btn-secondary btn-sm clear">戦績を消す</button>
                    <div class="ask" role="group" aria-labelledby="clearQuestion">
                        <p id="clearQuestion">すべての強さの戦績を消しますか？元には戻せません。</p>
                        <button type="button" class="btn btn-secondary keep_record">やめる</button>
                        <button type="button" class="btn btn-danger clear_record">消す</button>
                    </div>
                </div>
            </div>
        </div>
    </div>
    <div class="modal" id="resetModal" tabindex="-1" role="dialog" aria-labelledby="resetModalLabel">
        <div class="modal-dialog modal-sm">
            <div class="modal-content">
                <div class="modal-body" id="resetModalLabel">今の対局をやめて、新しく始めますか？</div>
                <div class="modal-footer">
                    <button type="button" class="btn btn-secondary" data-bs-dismiss="modal">対局を続ける</button>
                    <button type="button" class="btn btn-primary" data-bs-dismiss="modal">新しく始める</button>
                </div>
            </div>
        </div>
    </div>
`;

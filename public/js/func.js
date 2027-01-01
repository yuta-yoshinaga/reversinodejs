var reversiSetting = new ReversiSetting();
var storage = localStorage;

// What differs between the sites that use this page. The second argument of Reversi.start changes it.
var siteOptions = {
    url: './FrontController', // where commands are sent
    assets: './', // the directory that contains css/theme
    storage: 'go', // the end of the names in localStorage
    headers: {}, // headers for each command
    para: 'json', // how settings are sent (json: a JSON string, fields: form fields)
    dialect: 'current', // the names in replies and settings (current, legacy)
    players: 2, // 2 or 4
    features: ['resume', 'redraw', 'undo', 'changeSettings', 'Moves', 'GameResult', 'Type3'] // what the server supports
};

function can(feature) {
    return siteOptions.features.indexOf(feature) >= 0;
}

// settingToSend puts the settings into the form of the server. The legacy names are mMode and so on.
function settingToSend(setting) {
    var para = setting;
    if (siteOptions.dialect == 'legacy') {
        para = {};
        Object.keys(setting).forEach(function(key) { para['m' + key] = setting[key]; });
    }
    return siteOptions.para == 'fields' ? para : $.stringify(para);
}

// eventsOf returns the list of events in a reply.
function eventsOf(response) {
    if (siteOptions.dialect != 'legacy') return response.Callbacks.Funcs;
    var funcs = response.callbacks.funcs || []; // a list, or an object with the keys "0", "1", ...; without events it can be missing
    var events = [];
    Object.keys(funcs).forEach(function(key) {
        var event = { Function: funcs[key].func };
        for (var i = 1; i <= 5; i++) {
            var value = funcs[key]['param' + i];
            event['Param' + i] = value == null ? '' : String(value);
        }
        // The title is the only sign that the game is over. A result without a player does not
        // count for the record.
        if (event.Function == 'ViewMsgDlg' && event.Param1 == 'ゲーム終了') events.push({ Function: 'GameResult' });
        events.push(event);
    });
    return events;
}

var Reversi = {
    // start creates the page inside element. A document can have one of them.
    start: function(element, options) {
        // A legacy server has none of the additional features, unless the options name some.
        if (options && options.dialect == 'legacy') siteOptions.features = [];
        $.extend(siteOptions, options);
        $(element).html(REVERSI_MARKUP);
        if (siteOptions.players == 4) {
            $('label[for="mMode-1"]').text('四人');
            $('#mPlayer > div').first().text('あなたの石');
            $('#mPlayer [role="radiogroup"]').attr('aria-label', 'あなたの石').empty();
            for (var player = 1; player <= 4; player++) {
                $('#mPlayer [role="radiogroup"]').append('<input type="radio" class="btn-check" name="mPlayer" id="mPlayer-' + player + '" autocomplete="off" value="' + player + '"><label class="btn btn-info btn-sm" for="mPlayer-' + player + '">プレイヤー' + player + '</label>');
            }
            $('#mPlayerColor2').after(playerColorMarkup(3), playerColorMarkup(4));
        }
        if (!can('Type3')) $('#mType-3, label[for="mType-3"]').remove();
        if (!can('Moves')) $('#mRecord').prevAll().remove();
        if (!can('GameResult')) $('#mRecord').prev('hr').addBack().nextAll().addBack().remove();
        $(startPage);
        $(window).on('load', set_masu_size_squer);
    }
};

// The defaults of the colors that only a game of four players has.
var FOUR_PLAYER_COLORS = { PlayerColor3: '#0000ff', PlayerColor4: '#ff0000' };

// players returns the numbers of the players.
function players() {
    return siteOptions.players == 4 ? [1, 2, 3, 4] : [1, 2];
}

function playerColorMarkup(player) {
    var color = FOUR_PLAYER_COLORS['PlayerColor' + player];
    return '<div class="appMenuGrp col-6 col-md-4" id="mPlayerColor' + player + '"><div>プレイヤー' + player + 'の石の色</div><hr><div><input id="playerColor' + player + '" type="text" class="minicolor" aria-label="プレイヤー' + player + 'の石の色" data-control="wheel" value="' + color + '" style="height:34px;"></div><hr></div>';
}

function startPage() {
    var sending = false; // waiting for a reply
    var drawing = false; // drawing a reply
    var gameReady = false; // the server has a game with the settings of the page
    var boardStale = false; // a reply was lost, so the board may be out of date
    // How to start: resume continues an unfinished game, setSetting starts a new one.
    // A new game that could not be started yet stays wanted after a reload, instead of the old game.
    var startCommand = can("resume") && !sessionStorage.getItem("newGame") ? "resume" : "setSetting";
    var startAgain = false; // start a game as soon as the reply has arrived
    var timers = [];
    var resultCounted = false; // the result of this game is known, and in the record if it counts
    var playedElsewhere = false; // the board is out of date because of another tab
    var settingsChanged = false; // the server does not know the hints, the speed or the end animation yet

    // data-busy is true while the page ignores the board. The browser tests wait for it.
    function showBusy() {
        $('.reversi_field').attr('data-busy', String(sending || drawing));
    }

    function callbacks(obj, undone) {
        var wait_time = 0;
        var result = findResult(obj);
        drawing = true;
        showBusy();
        Object.keys(obj).forEach(function(key) {
            if (obj[key].Function == "Wait") {
                wait_time += Number(obj[key].Param1);
            }
            timers.push(setTimeout(function(param) {
                if (param.Function == "ViewMsgDlg") {
                    if (result && param.Param1) showResult(param.Param1, param.Param2, result);
                    else viewMsgDlg(param.Param1, param.Param2, 3000);
                } else if (param.Function == "Moves") {
                    showMoves(param.Param1);
                    // A disabled button would keep the focus, and the keyboard would lose its place.
                    if (!param.Param2 && $('.undo').is(':focus')) $('.square-wrapper[tabindex="0"]').focus();
                    $('.undo').prop('disabled', !param.Param2);
                } else if (param.Function == "LastMove") {
                    markLastMove(param.Param1, param.Param2, undone);
                } else if (param.Function == "DrawSingle") {
                    drawSingle(param.Param1, param.Param2, param.Param3, param.Param4, param.Param5);
                } else if (param.Function == "CurColMsg") {
                    curColMsg(param.Param1);
                } else if (param.Function == "CurStsMsg") {
                    curStsMsg(param.Param1);
                }
            }, wait_time, obj[key]));
        });
        timers.push(setTimeout(function() {
            stopDrawing();
            sendSettings();
        }, wait_time));
    }

    function findResult(funcs) {
        return funcs.filter(function(param) { return param.Function == "GameResult"; })[0];
    }

    function stopDrawing() {
        timers.forEach(clearTimeout);
        timers = [];
        drawing = false;
        showBusy();
    }

    function send(data, onSuccess, onFail) {
        sending = true;
        showBusy();
        var notice = setTimeout(function() {
            $('.net_msg').show();
        }, 500);
        $.ajax({
            url: siteOptions.url,
            type: 'POST',
            dataType: 'json',
            timeout: 90000, // a sleeping server takes a while to start
            headers: siteOptions.headers,
            data: data,
        }).always(function() {
            clearTimeout(notice);
            $('.net_msg').hide();
            sending = false;
            showBusy();
        }).done(function(response) {
            $('.game_msg.connection').remove();
            var events = eventsOf(response);
            // Count the result even if the game is reset before or while it is drawn, but only once
            // when it is drawn again. The tab that played the last move counts it, and undo does not end a game.
            var result = findResult(events);
            if (result && !resultCounted) {
                resultCounted = true;
                if (!playedElsewhere && data.func != 'undo' && !(data.func == 'redraw' && severalMoves(events, result))) countResult(result);
            }
            if (startAgain) startGame();
            else onSuccess(events);
        }).fail(function(jqXHR) {
            if (startAgain) startGame();
            else onFail(jqXHR);
        });
    }

    function connectionError() {
        $('.game_msg.connection').remove();
        viewMsgDlg('通信エラー', '通信に失敗しました。盤を押すと、もう一度つなぎます。', 0).addClass('connection');
    }

    function newGame() {
        startCommand = "setSetting";
        sessionStorage.setItem("newGame", "1");
        startGame();
    }

    // startGame starts a game with the settings of the page.
    function startGame() {
        stopDrawing();
        $('.game_msg').remove();
        gameReady = false;
        startAgain = sending;
        if (sending) return;
        settingsChanged = false;
        playedElsewhere = false;
        storeSettings(reversiSetting); // another tab may have stored others
        send({ func: startCommand, para: settingToSend(reversiSetting) }, function(events) {
            gameReady = true;
            sessionStorage.removeItem("newGame");
            boardStale = false;
            resultCounted = false;
            callbacks(events);
        }, connectionError);
    }

    // buildBoard builds an empty board and keeps the focus on its square.
    function buildBoard() {
        var focused = $('.square-wrapper:focus');
        var at = focused.length ? [focused.data('y'), focused.data('x')] : null;
        appInit();
        if (at) squareAt(at[0], at[1]).focus();
    }

    // gameLost starts again with the same settings, because the server no longer has the game.
    function gameLost() {
        buildBoard();
        newGame();
        viewMsgDlg('対局が切れました', 'サーバーに対局が残っていないため、同じ設定で新しい対局を始めます。', 10000);
    }

    // Some legacy servers answer 409 when the game is lost, but others do not report it. With those,
    // the game is lost when the server refuses a square that the page shows as legal.
    function refusedLegalMove(data, events) {
        return siteOptions.dialect == 'legacy' && data.func == 'reversiPlay' &&
            Number(squareAt(data.y, data.x).data('drawn')[3]) > 0 &&
            events.some(function(event) { return event.Function == 'ViewMsgDlg' && event.Param1 == 'エラー'; });
    }

    // movesIn returns the list of moves in a reply, or null.
    function movesIn(events) {
        var event = events.filter(function(event) { return event.Function == 'Moves'; })[0];
        return event ? event.Param1 : null;
    }

    // severalMoves reports whether the player has made more moves than the one whose reply was lost.
    // Then another tab has played the last one, and has counted the result.
    function severalMoves(events, result) {
        var known = $('#recordModal').data('moves');
        var added = (movesIn(events) || '').split(' ').slice(known ? known.split(' ').length : 0);
        return added.filter(function(move) { return move.charAt(0) == result.Param2; }).length > 1;
    }

    // otherSettings returns the stored settings if another tab has started a game with them, or null.
    function otherSettings() {
        var stored = can('redraw') && storedSetting();
        var setting = stored && savedSetting(stored);
        return setting && playSettings(setting) !== playSettings(reversiSetting) ? setting : null;
    }

    // changedElsewhere reports whether the reply to a move shows that the game went on in another tab:
    // its list of moves is not the one of the page, followed by this move.
    function changedElsewhere(move, events) {
        var moves = movesIn(events);
        if (!can('redraw') || moves == null) return false;
        var known = $('#recordModal').data('moves');
        var placed = events.some(function(event) {
            return event.Function == 'DrawSingle' && event.Param1 == move.y && event.Param2 == move.x && Number(event.Param3) > 0;
        });
        if (!placed) return moves != known;
        var before = known ? known.split(' ') : [];
        var now = moves.split(' ');
        return now.slice(0, before.length).join(' ') != known || String(now[before.length]).slice(1) != squareName(move.y, move.x);
    }

    function tellElsewhere() {
        viewMsgDlg('盤を更新しました', 'ほかのタブなどで対局が進んでいたため、今の盤を表示します。', 5000);
    }

    // showOtherGame draws the game that another tab has changed, with the settings of that game.
    function showOtherGame(setting) {
        var size = reversiSetting.MasuCnt;
        reversiSetting = setting;
        set_menu_ui(reversiSetting);
        set_theme(reversiSetting.Theme);
        if (reversiSetting.MasuCnt != size) buildBoard();
        playedElsewhere = true;
        redraw();
    }

    // redraw draws a board that is out of date again.
    function redraw() {
        send({ func: "redraw" }, function(events) {
            boardStale = false;
            if (events.some(function(event) { return event.Function == 'DrawSingle' && event.Param1 >= reversiSetting.MasuCnt; }) ||
                !events.some(function(event) { return event.Function == 'DrawSingle' && event.Param1 == reversiSetting.MasuCnt - 1; })) {
                // Another tab has stored another board size, but could not start its game.
                newGame();
                return;
            }
            if (playedElsewhere) {
                playedElsewhere = false;
                resultCounted = !!findResult(events);
                $('.game_msg').remove();
                tellElsewhere();
            }
            callbacks(events);
        }, commandFailed);
    }

    function commandFailed(jqXHR) {
        if (jqXHR.status == 409) {
            gameLost();
        } else {
            boardStale = true;
            connectionError();
        }
    }

    // sendSettings changes the hints, the speed and the end animation of the current game, as soon as
    // the page has drawn it. After the end, the next game gets them.
    function sendSettings() {
        if (!settingsChanged || sending || drawing || !gameReady || boardStale) return;
        var other = otherSettings();
        if (other) {
            showOtherGame(other); // sends the settings after it
            return;
        }
        settingsChanged = false;
        if (resultCounted) return;
        var known = $('#recordModal').data('moves');
        send({ func: "resume", para: settingToSend(reversiSetting) }, function(events) {
            var moves = movesIn(events);
            // A shorter list that the known one starts with comes from an undo in another tab.
            if (moves != null && moves.length < known.length && (!moves || known.indexOf(moves) != 0)) {
                viewMsgDlg('新しい対局になりました', '前の対局は終わっているか、サーバーに残っていません。', 5000);
            } else if (moves != null && moves != known) {
                tellElsewhere();
            }
            callbacks(events);
        }, function() {
            settingsChanged = true;
            connectionError();
        });
    }

    // command carries on the game with a move or an undo.
    function command(data) {
        if (sending || drawing) return;
        if (!gameReady) {
            startGame();
            return;
        }
        var other = otherSettings();
        if (other) {
            showOtherGame(other);
            return;
        }
        if (boardStale && !can("redraw")) {
            newGame();
            viewMsgDlg('通信が切れました', '対局の続きが分からないため、同じ設定で新しい対局を始めます。', 10000);
            return;
        }
        // The server may have played the move whose reply was lost, so draw the board again first.
        if (boardStale) {
            redraw();
            return;
        }
        if (settingsChanged) {
            sendSettings();
            return;
        }
        send(data, function(events) {
            if (refusedLegalMove(data, events)) gameLost();
            else if (data.func == "reversiPlay" && changedElsewhere(data, events)) showOtherGame(savedSetting(storedSetting() || JSON.stringify(reversiSetting)));
            else {
                // An undo only shortens the list, unless another tab has played.
                var moves = data.func == "undo" ? movesIn(events) : null;
                var known = String($('#recordModal').data('moves'));
                if (moves && (moves == known || known.indexOf(moves) != 0)) tellElsewhere();
                callbacks(events, data.func == "undo");
            }
        }, commandFailed);
    }

    jQuery('.minicolor').each(function() {
        //
        // Dear reader, it's actually very easy to initialize MiniColors. For example:
        //
        //  jQuery(selector).minicolors();
        //
        // The way I've done it below is just for the demo, so don't get confused
        // by it. Also, data- attributes aren't supported at this time...they're
        // only used for this demo.
        //
        jQuery(this).minicolors({
            control: jQuery(this).attr('data-control') || 'hue',
            defaultValue: jQuery(this).attr('data-defaultValue') || '',
            inline: jQuery(this).attr('data-inline') === 'true',
            letterCase: jQuery(this).attr('data-letterCase') || 'lowercase',
            opacity: jQuery(this).attr('data-opacity'),
            position: jQuery(this).attr('data-position') || 'bottom left',
            theme: 'bootstrap'
        });
    });
    // storage.clear();
    var lReversiSetting = storedSetting();
    if (lReversiSetting != null) reversiSetting = savedSetting(lReversiSetting);
    else {
        setColors(reversiSetting, {}, reversiSetting);
        storeSettings(reversiSetting);
    }
    set_menu_ui(reversiSetting);
    set_theme(reversiSetting.Theme);
    showRecord();
    $('.game_msgs').on('click', '.btn-close', function() {
        $(this).parent().remove();
    }).on('click', '.again', function() {
        $('.square-wrapper[tabindex="0"]').focus(); // the button goes away
        newGame();
    });
    appInit();
    startGame();
    // playing reports whether a game is going on. More than the first 4 stones means that somebody has moved.
    function playing() {
        // Until the first reply arrives, there may be a game to continue.
        if (!gameReady) return startCommand == "resume";
        return !resultCounted && $('.stone_black, .stone_white, .stone_blue, .stone_red').length > players().length * players().length;
    }
    $('.reversi_field').on('click', '.square-wrapper', function() {
        var curX = $(this).data('x');
        var curY = $(this).data('y');
        command({ func: "reversiPlay", y: curY, x: curX });
    });
    // Keys on the board. Tab stops only at the square that had the focus last.
    $('.reversi_field').on('focus', '.square-wrapper', function() {
        $('.square-wrapper[tabindex="0"]').attr('tabindex', -1);
        $(this).attr('tabindex', 0);
    }).on('keydown', '.square-wrapper', function(e) {
        if (e.ctrlKey || e.altKey || e.metaKey) return;
        var y = $(this).data('y');
        var x = $(this).data('x');
        var last = reversiSetting.MasuCnt - 1;
        var target = {
            ArrowUp: [y - 1, x], ArrowDown: [y + 1, x], ArrowLeft: [y, x - 1], ArrowRight: [y, x + 1],
            Home: [y, 0], End: [y, last]
        }[e.key];
        if (target) squareAt(target[0], target[1]).focus();
        else if ((e.key == 'Enter' || e.key == ' ') && !e.originalEvent.repeat) $(this).click();
        else if (e.key != 'Enter' && e.key != ' ') return;
        e.preventDefault(); // the arrows and the space bar must not scroll the page
    });
    $('.reversi_field').on('click', '.undo', function() {
        command({ func: "undo" });
    });
    // Clearing the record cannot be undone, so ask first.
    $('#recordModal').on('click', '.clear', function() {
        $('#recordModal').addClass('asking').find('.keep_record').focus();
    }).on('click', '.keep_record, .clear_record', function() {
        if ($(this).hasClass('clear_record')) {
            storage.removeItem('record-' + siteOptions.storage);
            showRecord();
        }
        $('#recordModal').removeClass('asking').find('.clear').focus();
    }).on('hidden.bs.modal', function() {
        $('#recordModal').removeClass('asking');
    });
    $('.reversi_field').on('click', '.reset', function() {
        if (playing()) $('#resetModal').modal('show');
        else newGame();
    });
    $('#resetModal').on('shown.bs.modal', function() {
        $(this).find('.btn-secondary').focus();
    }).on('hidden.bs.modal', function() {
        $('.reset').focus();
    }).on('click', '.btn-primary', newGame);
    // chosenSetting returns the values chosen in the dialog.
    function chosenSetting() {
        var setting = $.extend({}, reversiSetting);
        MENU_SETTINGS.forEach(function(key) {
            var value = $('#m' + key + ' input:checked').val();
            setting[key] = key == 'Theme' ? value : Number(value);
        });
        setDerived(setting);
        var colors = {};
        colorNames().forEach(function(name) {
            colors[name] = $('#m' + name + ' input').val();
        });
        setColors(setting, colors, reversiSetting);
        return setting;
    }

    // applySetting stores the chosen settings and uses them.
    function applySetting(setting) {
        var newPlay = playSettings(setting) !== playSettings(reversiSetting);
        var changed = liveSettings(setting) !== liveSettings(reversiSetting);
        var other = newPlay ? null : otherSettings();
        if (other) {
            // Another tab has started a game with other settings. Keep it, and change only the rest.
            ['Mode', 'Type', 'Player', 'MasuCntMenu'].forEach(function(key) { setting[key] = other[key]; });
            setDerived(setting);
            storeSettings(setting);
            $('#appMenuModal').modal('hide');
            settingsChanged = true;
            sendSettings();
            return;
        }
        reversiSetting = setting;
        storeSettings(setting);
        $('#appMenuModal').modal('hide');
        set_theme(reversiSetting.Theme);
        if (!newPlay) {
            // The game goes on.
            redrawSquares();
            if (changed) settingsChanged = true;
            sendSettings();
            return;
        }
        appInit();
        newGame();
    }

    $('#appMenuModal').on('click', '.apply', function() {
        var setting = chosenSetting();
        if (playing() && playSettings(setting) !== playSettings(reversiSetting)) {
            // Do not store the settings yet. After a reload, the game could not continue with them.
            $('#appMenuModal').addClass('asking').find('.back').focus();
            // A second click on the apply button must not answer the question.
            var start = $('#appMenuModal .start').prop('disabled', true);
            setTimeout(function() { start.prop('disabled', false); }, 700);
        } else {
            applySetting(setting);
        }
    });
    $('#appMenuModal').on('click', '.start', function() {
        applySetting(chosenSetting());
    });
    $('#appMenuModal').on('click', '.back', function() {
        $('#appMenuModal').removeClass('asking').find('.apply').focus();
    });
    $('#appMenuModal').on('click', '.btn-warning', function() {
        // The defaults have no effect until they are applied.
        var setting = new ReversiSetting();
        setColors(setting, {}, setting);
        set_menu_ui(setting);
    });
    $('#appMenuModal').on('hidden.bs.modal', function() {
        // Closing without applying brings back the current settings.
        $('#appMenuModal').removeClass('asking');
        $('.setting').focus(); // keeps the place of the keyboard, also after the board was built again
        set_menu_ui(reversiSetting);
    });

    var rs_timer = false;
    $(window).resize(function() {
        if (rs_timer !== false) {
            clearTimeout(rs_timer);
        }
        rs_timer = setTimeout(function() {
            set_masu_size_squer();
        }, 200);
    });
}

function cnvHexToRgb(hexVal) {
    var str = hexVal.toString();

    if (str.length < 6) {
        // split #abc into a, b, c
        var hex_3digit = str.match(/^#([0-9a-fA-F]{1})([0-9a-fA-F]{1})([0-9a-fA-F]{1})/);
        // aa
        var hex_r = hex_3digit[1] + hex_3digit[1];
        // bb
        var hex_g = hex_3digit[2] + hex_3digit[2];
        // cc
        var hex_b = hex_3digit[3] + hex_3digit[3];
    } else {
        // split #abcdef into ab, cd, ef
        var hex_6digit = str.match(/^#([0-9a-fA-F]{2})([0-9a-fA-F]{2})([0-9a-fA-F]{2})/);
        // ab
        var hex_r = hex_6digit[1];
        // cd
        var hex_g = hex_6digit[2];
        // ef
        var hex_b = hex_6digit[3];
    }

    var rgb_r = parseInt(hex_r, 16);
    var rgb_g = parseInt(hex_g, 16);
    var rgb_b = parseInt(hex_b, 16);

    rgbObj = new Object();
    rgbObj.r = rgb_r;
    rgbObj.g = rgb_g;
    rgbObj.b = rgb_b;

    return rgbObj;
}

function cnvRgbToHex(r, g, b) {
    var rgb_r = r.toString(10);
    var rgb_g = g.toString(10);
    var rgb_b = b.toString(10);

    var hex_r = (parseInt(rgb_r)).toString(16);
    var hex_g = (parseInt(rgb_g)).toString(16);
    var hex_b = (parseInt(rgb_b)).toString(16);

    // two digits for each color
    hex_r = hex_r.replace(/(^[0-9a-fA-F]{1}$)/, '0$1');
    hex_g = hex_g.replace(/(^[0-9a-fA-F]{1}$)/, '0$1');
    hex_b = hex_b.replace(/(^[0-9a-fA-F]{1}$)/, '0$1');

    var hex = '#' + hex_r + hex_g + hex_b;

    return hex;
}

// The settings that the dialog offers as radio buttons, in the groups mMode and so on.
var MENU_SETTINGS = ['Mode', 'Type', 'Player', 'Assist', 'GameSpd', 'EndAnim', 'MasuCntMenu', 'Theme'];

// Themes that Bootswatch has renamed. The old names can be in stored settings.
var RENAMED_THEMES = { Paper: 'Materia', Readable: 'Litera' };

function set_menu_ui(setting) {
    MENU_SETTINGS.forEach(function(key) {
        // The browser clears the old value. Clearing it here as well leaves the new label without its color in Safari.
        $('#m' + key + ' input').filter(function() {
            return this.value === String(setting[key]);
        }).prop('checked', true);
    });
    colorNames().forEach(function(name) {
        $('#m' + name + ' input').attr('value', setting[name]).minicolors('value', setting[name]);
    });
}

function storeSettings(setting) {
    storage.setItem('appSetting-' + siteOptions.storage, JSON.stringify(setting));
}

// storedSetting returns the text of the stored settings, or null.
function storedSetting() {
    return storage.getItem('appSetting-' + siteOptions.storage);
}

// savedSetting reads the stored settings. A value that the dialog does not offer becomes the default,
// because the server would refuse it and the page could not draw the board.
function savedSetting(text) {
    var setting = new ReversiSetting();
    var saved = null;
    try {
        saved = JSON.parse(text);
    } catch (e) {
        // unreadable settings become the defaults
    }
    saved = saved || {};
    if (typeof saved.Theme == 'string') saved.Theme = RENAMED_THEMES[saved.Theme] || saved.Theme;
    MENU_SETTINGS.forEach(function(key) {
        $('#m' + key + ' input').each(function() {
            var value = key == 'Theme' ? this.value : Number(this.value);
            if (saved[key] === value) setting[key] = value;
        });
    });
    setDerived(setting);
    setColors(setting, saved, setting);
    return setting;
}

// setDerived sets the values that follow from the game speed and the entry for the board size.
function setDerived(setting) {
    var endAnimation;
    if (setting.GameSpd == DEF_GAME_SPD_FAST) {
        setting.PlayCpuInterVal = DEF_GAME_SPD_FAST_VAL2;
        setting.PlayDrawInterVal = DEF_GAME_SPD_FAST_VAL;
        endAnimation = DEF_GAME_SPD_FAST_END;
    } else if (setting.GameSpd == DEF_GAME_SPD_MID) {
        setting.PlayCpuInterVal = DEF_GAME_SPD_MID_VAL2;
        setting.PlayDrawInterVal = DEF_GAME_SPD_MID_VAL;
        endAnimation = DEF_GAME_SPD_MID_END;
    } else if (setting.GameSpd == DEF_GAME_SPD_SLOW) {
        setting.PlayCpuInterVal = DEF_GAME_SPD_SLOW_VAL2;
        setting.PlayDrawInterVal = DEF_GAME_SPD_SLOW_VAL;
        endAnimation = DEF_GAME_SPD_SLOW_END;
    }
    if (setting.MasuCntMenu == DEF_MASU_CNT_6) {
        setting.MasuCnt = DEF_MASU_CNT_6_VAL;
    } else if (setting.MasuCntMenu == DEF_MASU_CNT_8) {
        setting.MasuCnt = DEF_MASU_CNT_8_VAL;
    } else if (setting.MasuCntMenu == DEF_MASU_CNT_10) {
        setting.MasuCnt = DEF_MASU_CNT_10_VAL;
    } else if (setting.MasuCntMenu == DEF_MASU_CNT_12) {
        setting.MasuCnt = DEF_MASU_CNT_12_VAL;
    } else if (setting.MasuCntMenu == DEF_MASU_CNT_14) {
        setting.MasuCnt = DEF_MASU_CNT_14_VAL;
    } else if (setting.MasuCntMenu == DEF_MASU_CNT_16) {
        setting.MasuCnt = DEF_MASU_CNT_16_VAL;
    }
    // At most one step for each square, so that a large board does not take longer.
    setting.EndDrawInterVal = Math.floor(endAnimation / (setting.MasuCnt * setting.MasuCnt));
}

// playSettings returns the settings that need a new game when they change.
function playSettings(s) {
    var settings = [s.Mode, s.Type, s.Player, s.MasuCnt];
    return (can('changeSettings') ? settings : settings.concat(liveSettings(s))).join();
}

// liveSettings returns the settings that can change during a game, if the server supports it.
function liveSettings(s) {
    return [s.Assist, s.GameSpd, s.EndAnim].join();
}

// colorNames returns the names of the settings that are colors.
function colorNames() {
    return players().map(function(player) {
        return 'PlayerColor' + player;
    }).concat('BackGroundColor', 'BorderColor');
}

// setColors sets the colors, and takes the one of fallback for a value that is no color.
function setColors(setting, colors, fallback) {
    colorNames().forEach(function(key) {
        var valid = typeof colors[key] == 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(colors[key]);
        setting[key] = valid ? colors[key] : fallback[key] || FOUR_PLAYER_COLORS[key];
    });
}

function set_theme(theme) {
    $('head link[href*="/css/theme/"]').remove();
    $('<link rel="stylesheet" media="screen">').attr('href', siteOptions.assets + 'css/theme/' + encodeURIComponent(theme) + '/bootstrap.min.css').appendTo('head');
}

function set_masu_size_squer() {
    var devHeight = $(window).height();
    var devWidth = $(window).width();
    var messageHeight = siteOptions.players == 4 ? 120 : 100; // the texts and buttons below the board
    var sideMargin = 10;
    var masuSize;
    var viewSize;
    viewSize = Math.min(devHeight - messageHeight, devWidth - sideMargin);
    masuSize = (viewSize / reversiSetting.MasuCnt);
    placeMessages(devHeight - viewSize - messageHeight, (devWidth - viewSize) / 2);
    $('.reversi_field').width((Math.ceil(masuSize * reversiSetting.MasuCnt) + 1) + 'px');
    $('.reversi_field').height((Math.ceil(masuSize * reversiSetting.MasuCnt) + 1) + 'px');
    $('.reversi_field .square-wrapper').each(function() {
        $(this).css('width', masuSize + 'px');
        $(this).css('height', masuSize + 'px');
    });
    $('.reversi_field .square-wrapper .content').each(function() {
        $(this).css('line-height', (masuSize * 0.9) + 'px');
        $(this).css('font-size', Math.min(24, masuSize * 0.65) + 'px');
    });
}

// placeMessages shows messages in the free space below or beside the board, or over the board when
// both are too small.
function placeMessages(below, beside) {
    var isBelow = below >= 150;
    var isBeside = !isBelow && beside >= 200;
    $('.game_msgs').toggleClass('below', isBelow).toggleClass('beside', isBeside).css({
        height: isBelow ? below : '',
        width: isBeside ? Math.min(320, beside - 16) : ''
    });
}

function appInit() {
    $('.reversi_field').empty();
    var board = $('<div class="board" role="grid" aria-label="盤。矢印キーで動き、Enter で石を置きます"><\/div>').appendTo('.reversi_field');
    for (var i = 0; i < reversiSetting.MasuCnt; i++) {
        var row = $('<div class="my_row" role="row"><\/div>');
        row.addClass('pos_row' + String(i));
        board.append(row);
        for (var j = 0; j < reversiSetting.MasuCnt; j++) {
            var ele = $('<div class="square-wrapper" role="gridcell" tabindex="-1"><div class="spacer"><div class="content"><\/div><\/div><\/div>');
            ele.addClass('pos_x' + String(j));
            ele.addClass('pos_y' + String(i));
            ele.attr('data-x', String(j));
            ele.attr('data-y', String(i));
            ele.css('border-color', reversiSetting.BorderColor);
            $('.pos_row' + String(i)).append(ele);
        }
    }
    $('.reversi_field').append('<div class="clearfix"><\/div>');
    $('.reversi_field').append('<div class="cur_col_msg"><\/div>');
    $('.reversi_field').append('<div class="cur_sts_msg"><\/div>');
    var buttons = $('<div class="game_buttons"><\/div>').appendTo('.reversi_field');
    buttons.append('<button type="button" class="btn btn-primary btn-sm reset">リセット<\/button>');
    buttons.append('<button type="button" class="btn btn-info btn-sm setting" data-bs-toggle="modal" data-bs-target="#appMenuModal">設定<\/button>');
    if (can('Moves') || can('GameResult')) buttons.append('<button type="button" class="btn btn-info btn-sm record" data-bs-toggle="modal" data-bs-target="#recordModal">記録<\/button>');
    if (can('undo') && can('Moves')) buttons.append('<button type="button" class="btn btn-info btn-sm undo" disabled>待った<\/button>');
    showMoves('');
    drawAll();
    board.find('.square-wrapper').first().attr('tabindex', 0);
    set_masu_size_squer();
}

function drawAll() {
    $('.reversi_field .square-wrapper').each(function(index, element) {
        var curX = $(this).data('x');
        var curY = $(this).data('y');
        drawSingle(curY, curX, REVERSI_STS_NONE, 0, '');
    });
}

// redrawSquares draws the current board again with the colors of the settings.
function redrawSquares() {
    $('.reversi_field .square-wrapper').each(function() {
        $(this).css('border-color', reversiSetting.BorderColor);
        drawSingle.apply(null, $(this).data('drawn'));
    });
    showMoves($('#recordModal').data('moves'));
    $('.cur_col_msg, .cur_sts_msg').each(function() { showPlayers($(this), $(this).text()); });
}

// viewMsgDlg shows a message that goes away after duration milliseconds. With 0 it stays and has a
// close button.
function viewMsgDlg(title, msg, duration) {
    var ele = $('<div class="game_msg"><\/div>');
    if (title) ele.append($('<strong><\/strong>').text(title));
    ele.append($('<div><\/div>').text(msg));
    if (duration) {
        setTimeout(function() { ele.remove(); }, duration);
    } else {
        ele.addClass('keep').prepend('<button type="button" class="btn-close" aria-label="閉じる"><\/button>');
    }
    return ele.appendTo('.game_msgs');
}

// showPlayers shows a text with the stone of the player before each player's name.
function showPlayers(ele, text) {
    ele.empty().append(text.split(new RegExp('(?=プレイヤー[' + players().join('') + '])')).map(function(part) {
        var player = part.match(/^プレイヤー([1-4])/);
        if (!player) return document.createTextNode(part);
        var shown = [stoneOf(player[1])[0], document.createTextNode(part)];
        return siteOptions.players == 4 ? $('<span><\/span>').append(shown)[0] : shown;
    }).flat());
}

function stoneOf(player) {
    return $('<span class="stone"><\/span>').css('background-color', reversiSetting['PlayerColor' + player]);
}

function squareAt(y, x) {
    return $('.reversi_field .square-wrapper[data-x="' + x + '"][data-y="' + y + '"]');
}

// squareName returns the name of a square. The upper left corner is a1.
function squareName(y, x) {
    return String.fromCharCode(97 + Number(x)) + (Number(y) + 1);
}

// markLastMove marks the last stone. With -1 it only removes the mark.
function markLastMove(y, x, undone) {
    $('.last_move').removeClass('last_move');
    var square = squareAt(y, x).addClass('last_move');
    var sts = square.length ? square.data('drawn')[2] : 0;
    var text = '';
    if (undone) text = '待ったをしました。' + (sts ? '直前の手は プレイヤー' + sts + 'の ' + squareName(y, x) + ' です' : '');
    else if (sts) text = 'プレイヤー' + sts + 'が ' + squareName(y, x) + ' に置きました';
    $('.last_move_text').text(text);
}

// showMoves lists the moves. "1e3 2f3" means that player 1 moved to e3 and player 2 to f3.
function showMoves(text) {
    var moves = text ? text.split(' ') : [];
    $('#recordModal').data('moves', text);
    $('#recordModal .no_moves').toggle(!moves.length);
    $('#recordModal .moves').empty().append(moves.map(function(move) {
        var player = Number(move.charAt(0));
        if (!player) return $('<li class="unknown"><\/li>').text('ここまでの手は残っていません');
        return $('<li><\/li>').append(stoneOf(player), $('<span class="visually-hidden"><\/span>').text('プレイヤー' + player + ' '), move.slice(1));
    }));
}

// The record: wins, losses and draws for each level of the CPU.
// The order is that of the setting Type. The level between normal and strong was added later, as 3.
var RECORD_LEVELS = ['弱い', '普通', '強い', 'やや強い'];

function loadRecord() {
    var saved = null;
    try {
        saved = JSON.parse(storage.getItem('record-' + siteOptions.storage));
    } catch (e) {
        // an unreadable record counts from 0 again
    }
    return RECORD_LEVELS.map(function(_, level) {
        var counts = saved && saved[level] || {};
        var clean = {};
        ['win', 'lose', 'draw'].forEach(function(key) {
            clean[key] = Number.isInteger(counts[key]) && counts[key] >= 0 ? counts[key] : 0;
        });
        return clean;
    });
}

// countResult counts a result. It uses the level in the result, because another tab can change the settings.
function countResult(result) {
    var player = Number(result.Param2); // 0 for two players
    var record = loadRecord();
    var counts = record[Number(result.Param3)];
    if (!player || !counts) return;
    var winner = Number(result.Param1);
    counts[winner == REVERSI_STS_NONE ? 'draw' : winner == player ? 'win' : 'lose']++;
    try {
        storage.setItem('record-' + siteOptions.storage, JSON.stringify(record));
    } catch (e) {
        return; // the result is still shown when it cannot be stored
    }
    showRecord();
}

function showResult(title, msg, result) {
    var level = Number(result.Param3);
    if (Number(result.Param2) && RECORD_LEVELS[level]) msg += '\n戦績 ' + recordText(level);
    $('.game_msg.result').remove();
    viewMsgDlg(title, msg, 0).addClass('result').prepend('<button type="button" class="btn btn-primary btn-sm again">もう一度<\/button>');
}

function recordText(level) {
    var counts = loadRecord()[level];
    return RECORD_LEVELS[level] + ': ' + counts.win + '勝 ' + counts.lose + '敗 ' + counts.draw + '分';
}

function showRecord() {
    var levels = can('Type3') ? [0, 1, 3, 2] : [0, 1, 2]; // the weakest first
    $('#mRecord ul').empty().append(levels.map(function(level) {
        return $('<li class="list-inline-item"><\/li>').text(recordText(level));
    }));
}

function drawSingle(y, x, sts, bk, text) {
    var tgtEle = squareAt(y, x);
    var tgtEle2 = tgtEle.find('.content');
    tgtEle.data('drawn', [y, x, sts, bk, text]);
    var state = Number(sts) ? 'プレイヤー' + sts + 'の石' : Number(bk) ? '置けます' : '空き';
    tgtEle.attr('aria-label', squareName(y, x) + ' ' + state);
    // The stone.
    var stoneClasses = ['', 'stone_black', 'stone_white', 'stone_blue', 'stone_red'];
    tgtEle2.removeClass('stone_black stone_white stone_blue stone_red');
    if (Number(sts)) tgtEle2.addClass(stoneClasses[Number(sts)]);
    tgtEle2.css('background-color', Number(sts) ? reversiSetting['PlayerColor' + sts] : 'transparent');
    // The square.
    var bkCol = reversiSetting.BackGroundColor;
    if (bk == 1) {
        tgtEle.removeClass('cell_back_green');
        tgtEle.removeClass('cell_back_magenta');
        tgtEle.removeClass('cell_back_red');
        tgtEle.addClass('cell_back_blue');
        var cnvCol = cnvHexToRgb(bkCol);
        cnvCol.g -= 127;
        if (cnvCol.g < 0) cnvCol.g += 255;
        cnvCol.b += 255;
        if (255 < cnvCol.b) cnvCol.b -= 255;
        bkCol = cnvRgbToHex(cnvCol.r, cnvCol.g, cnvCol.b);
    } else if (bk == 2) {
        tgtEle.removeClass('cell_back_green');
        tgtEle.removeClass('cell_back_magenta');
        tgtEle.addClass('cell_back_red');
        tgtEle.removeClass('cell_back_blue');
        var cnvCol = cnvHexToRgb(bkCol);
        cnvCol.r += 255;
        if (255 < cnvCol.r) cnvCol.r -= 255;
        cnvCol.g -= 127;
        if (cnvCol.g < 0) cnvCol.g += 255;
        cnvCol.b -= 127;
        if (cnvCol.b < 0) cnvCol.b += 255;
        bkCol = cnvRgbToHex(cnvCol.r, cnvCol.g, cnvCol.b);
    } else if (bk == 3) {
        tgtEle.removeClass('cell_back_green');
        tgtEle.addClass('cell_back_magenta');
        tgtEle.removeClass('cell_back_red');
        tgtEle.removeClass('cell_back_blue');
        var cnvCol = cnvHexToRgb(bkCol);
        cnvCol.r += 255;
        if (255 < cnvCol.r) cnvCol.r -= 255;
        cnvCol.b += 255;
        if (255 < cnvCol.b) cnvCol.b -= 255;
        bkCol = cnvRgbToHex(cnvCol.r, cnvCol.g, cnvCol.b);
    } else {
        tgtEle.addClass('cell_back_green');
        tgtEle.removeClass('cell_back_magenta');
        tgtEle.removeClass('cell_back_red');
        tgtEle.removeClass('cell_back_blue');
    }
    tgtEle.css('background-color', bkCol);
    // The number of stones that a move would turn.
    if (text == '0' || text == 0) {
        text = "";
    }
    tgtEle2.text(text);
}

function curColMsg(text) {
    showPlayers($('.cur_col_msg'), text);
}

function curStsMsg(text) {
    showPlayers($('.cur_sts_msg'), text);
    // Four scores are too long for one line on a phone.
    if (siteOptions.players == 4) $('.cur_sts_msg').addClass('four_players');
}

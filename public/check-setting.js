// The shared func.js puts the saved theme into a selector, so a damaged value would stop the page
// before it draws the board. This runs first and repairs the saved settings.
(function () {
    var key = 'appSetting-nodejs';
    var saved = localStorage.getItem(key);
    var setting;
    var theme;
    if (saved === null) {
        return;
    }
    try {
        setting = JSON.parse(saved);
    } catch (error) {
        localStorage.removeItem(key);
        return;
    }
    if (setting === null || typeof setting !== 'object' || Object.prototype.toString.call(setting) === '[object Array]') {
        localStorage.removeItem(key);
        return;
    }
    theme = setting.Theme;
    if (typeof theme === 'string' && /^[A-Za-z]+$/.test(theme) &&
        REVERSI_MARKUP.indexOf('id="mTheme"') >= 0 &&
        REVERSI_MARKUP.substring(REVERSI_MARKUP.indexOf('id="mTheme"')).indexOf('value="' + theme + '"') >= 0) {
        return;
    }
    setting.Theme = new ReversiSetting().Theme;
    localStorage.setItem(key, JSON.stringify(setting));
}());

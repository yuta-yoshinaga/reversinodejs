const express = require("express");
const cookieParser = require('cookie-parser');
const session = require("express-session");
const nodeCrypto = require("crypto");
const app = express();
const port = process.env.PORT || 3000;

// Render terminates HTTPS at its proxy.
app.set("trust proxy", 1);

// MemoryStore sessions are cleared on restart, so a generated secret is safe when SESSION_SECRET is unset.
const sessionSecret = process.env.SESSION_SECRET || nodeCrypto.randomBytes(32).toString("hex");

const ReversiPlay = require("./ReversiPlay");
const ReversiSetting = require("./ReversiSetting");
const CallbacksJson = require("./CallbacksJson");
const ReversiPlayDelegate = require("./ReversiPlayDelegate");
const ReversiPlayInterfaceImpl = require("./ReversiPlayInterfaceImpl");
const ResJson = require("./ResJson");

const sess = {
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    secure: "auto",
    sameSite: "lax",
    maxage: 1000 * 60 * 30,
  },
};

const refuseCrossOrigin = (req, res, next) => {
  const fetchSite = req.get("sec-fetch-site");
  if (fetchSite !== undefined) {
    if (fetchSite === "same-origin" || fetchSite === "none") {
      return next();
    }
    return res.status(403).type("text").send("Forbidden");
  }

  const origin = req.get("origin");
  if (origin === undefined) {
    return next();
  }

  try {
    if (new URL(origin).host === req.get("host")) {
      return next();
    }
  } catch (error) {
    // Invalid origins are rejected below.
  }
  return res.status(403).type("text").send("Forbidden");
};

app.use(express.static("public"));
app.post("/FrontController", refuseCrossOrigin);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(session(sess));

app.post("/FrontController", (req, res) => {
  // Express 5 leaves the body undefined when no parser reads it.
  const body = req.body || {};
  if (
    req.session.rvPlay == null &&
    (body.func == "reversiPlay" || body.func == "reset")
  ) {
    // Starting a new game here would answer for the lost one; the page starts over with setSetting.
    res.status(409).json({ Auth: "", Callbacks: { Funcs: [] } });
    return;
  }
  let rvPlay : typeof ReversiPlay = new ReversiPlay();
  if (req.session.rvPlay == null || req.session.rvPlay == undefined) {
    console.log("session init!");
  }else{
    rvPlay.setSession(req.session.rvPlay);
  }
  rvPlay.setmDelegate(new ReversiPlayDelegate(new ReversiPlayInterfaceImpl()));
  rvPlay.setmCallbacks(new CallbacksJson());
  let resJson = new ResJson();
  if (body.func == "setSetting") {
    let para = JSON.parse(body.para);
    let reversiSetting : typeof ReversiSetting = new ReversiSetting();
    reversiSetting.mMode = para.Mode;
    reversiSetting.mType = para.Type;
    reversiSetting.mPlayer = para.Player;
    reversiSetting.mAssist = para.Assist;
    reversiSetting.mGameSpd = para.GameSpd;
    reversiSetting.mEndAnim = para.EndAnim;
    reversiSetting.mMasuCntMenu = para.MasuCntMenu;
    reversiSetting.mMasuCnt = para.MasuCnt;
    reversiSetting.mPlayCpuInterVal = para.PlayCpuInterVal;
    reversiSetting.mPlayDrawInterVal = para.PlayDrawInterVal;
    reversiSetting.mEndDrawInterVal = para.EndDrawInterVal;
    reversiSetting.mEndInterVal = para.EndInterVal;
    reversiSetting.mTheme = para.Theme;
    reversiSetting.mPlayerColor1 = para.PlayerColor1;
    reversiSetting.mPlayerColor2 = para.PlayerColor2;
    reversiSetting.mBackGroundColor = para.BackGroundColor;
    reversiSetting.mBorderColor = para.BorderColor;
    rvPlay.setSetting(reversiSetting);
    rvPlay.reset();
    resJson.Auth = "[SUCCESS]";
  } else if (body.func == "reset") {
    rvPlay.reset();
    resJson.Auth = "[SUCCESS]";
  } else if (body.func == "reversiPlay") {
    rvPlay.reversiPlay(Number(body.y), Number(body.x));
    resJson.Auth = "[SUCCESS]";
  }
  resJson.Callbacks = rvPlay.getmCallbacks();
  req.session.rvPlay = rvPlay;
  res.header("Content-Type", "application/json; charset=utf-8");
  res.send(resJson);
});

app.listen(port, (error) => {
  if (error) {
    throw error;
  }
  console.log(`reversinodejs listening on port ${port}!`);
});

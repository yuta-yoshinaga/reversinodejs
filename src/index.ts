const express = require("express");
const session = require("express-session");
const nodeCrypto = require("crypto");
const app = express();
const port = process.env.PORT || 3000;
app.disable("x-powered-by");

// Render terminates HTTPS at its proxy.
app.set("trust proxy", 1);

// MemoryStore sessions are cleared on restart, so a generated secret is safe when SESSION_SECRET is unset.
const sessionSecret = process.env.SESSION_SECRET || nodeCrypto.randomBytes(32).toString("hex");
const store = new session.MemoryStore();

import ReversiPlay = require("./ReversiPlay");
import ReversiSetting = require("./ReversiSetting");
import CallbacksJson = require("./CallbacksJson");
import ReversiPlayDelegate = require("./ReversiPlayDelegate");
import ReversiPlayInterfaceImpl = require("./ReversiPlayInterfaceImpl");
import ResJson = require("./ResJson");
import GameCookie = require("./GameCookie");

const GAME_COOKIE = "reversi-game";

// The first cookie with this name; browsers send the one with the longest path first.
const readGameCookie = (header = ""): string | undefined =>
  header.split(";").map((part) => part.trim()).find((part) => part.startsWith(`${GAME_COOKIE}=`))?.slice(GAME_COOKIE.length + 1);

const sess = {
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  store,
  cookie: {
    httpOnly: true,
    secure: "auto",
    sameSite: "lax",
    maxAge: 1000 * 60 * 30,
  },
};

// MemoryStore.all() removes expired sessions while listing them.
setInterval(() => store.all(() => {}), 5 * 60 * 1000).unref();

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

app.use((_req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  next();
});
app.get("/version", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.type("text/plain; charset=utf-8").send(`${process.env.RENDER_GIT_COMMIT || "unknown"}\n`);
});
app.use(express.static("public"));
app.post("/FrontController", refuseCrossOrigin);
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(session(sess));

app.post("/FrontController", (req, res) => {
  // Express 5 leaves the body undefined when no parser reads it.
  const body = req.body || {};
  let setting: ReversiSetting | null = null;
  if (body.func == "setSetting" || body.func == "resume") {
    setting = ReversiSetting.fromPara(body.para);
    if (setting === null) {
      res.status(400).json({ Auth: "", Callbacks: { Funcs: [] } });
      return;
    }
  }
  let game: ReversiPlay | null = null;
  if (req.session.rvPlay != null) {
    game = new ReversiPlay();
    game.setSession(req.session.rvPlay);
  } else {
    // The server loses its sessions when it stops, so the browser has a copy of the game.
    game = GameCookie.decode(readGameCookie(req.headers.cookie));
  }
  if (
    game === null &&
    (body.func == "reversiPlay" || body.func == "reset" || body.func == "redraw" || body.func == "undo")
  ) {
    // Starting a new game here would answer for the lost one; the page starts over with setSetting.
    res.status(409).json({ Auth: "", Callbacks: { Funcs: [] } });
    return;
  }
  if (game === null) console.log("session init!");
  const rvPlay : ReversiPlay = game ?? new ReversiPlay();
  rvPlay.setmDelegate(new ReversiPlayDelegate(new ReversiPlayInterfaceImpl()));
  rvPlay.setmCallbacks(new CallbacksJson());
  let resJson = new ResJson();
  if (body.func == "setSetting" || body.func == "resume") {
    if (body.func == "resume" && game !== null && rvPlay.continueGame(setting as ReversiSetting)) {
      resJson.Auth = "[SUCCESS]";
    } else {
      rvPlay.setSetting(setting as ReversiSetting);
      rvPlay.reset();
      resJson.Auth = "[SUCCESS]";
    }
  } else if (body.func == "redraw") {
    rvPlay.redraw();
    resJson.Auth = "[SUCCESS]";
  } else if (body.func == "reset") {
    rvPlay.reset();
    resJson.Auth = "[SUCCESS]";
  } else if (body.func == "reversiPlay") {
    rvPlay.play(Number(body.y), Number(body.x));
    resJson.Auth = "[SUCCESS]";
  } else if (body.func == "undo") {
    rvPlay.undo();
    resJson.Auth = "[SUCCESS]";
  }
  resJson.Callbacks = rvPlay.getmCallbacks();
  req.session.rvPlay = rvPlay;
  const cookieOptions = {
    path: "/FrontController",
    httpOnly: true,
    sameSite: "lax",
    secure: req.secure,
    maxAge: 30 * 24 * 60 * 60 * 1000,
  };
  if (rvPlay.isEnded()) res.clearCookie(GAME_COOKIE, cookieOptions);
  else res.cookie(GAME_COOKIE, GameCookie.encode(rvPlay), cookieOptions);
  res.header("Content-Type", "application/json; charset=utf-8");
  res.send(resJson);
});

app.listen(port, (error) => {
  if (error) {
    throw error;
  }
  console.log(`reversinodejs listening on port ${port}!`);
});

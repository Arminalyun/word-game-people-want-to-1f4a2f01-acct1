// WORD FORGE — boot, game state machine, and the 60fps loop.
// Screens: title -> play -> (pause) -> end. One round is 90 seconds.
import { CONFIG } from "./config.js";
import { makeRng } from "./random.js";
import { ensureAudio, playForge, playFizzle, playClick, playWin, setMuted, isMuted } from "./audio.js";
import { forgeAttempt, endBonus } from "./forge.js";
import { dealRack, refillRack, addDecoyBlock } from "./rack.js";
import { attachInput } from "./input.js";
import {
  drawFrame,
  SCREEN_TITLE,
  SCREEN_PLAY,
  SCREEN_PAUSE,
  SCREEN_END,
  rackSlotRect,
  forgeButtonRect,
  startButtonRect,
  againButtonRect,
  newRoundButtonRect,
  muteButtonRect,
} from "./render.js";
import { stageShot } from "./shots.js";

function loadBest() {
  try {
    const raw = window.localStorage.getItem(CONFIG.STORAGE_BEST_KEY);
    const n = raw === null ? 0 : parseInt(raw, 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch (err) {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(CONFIG.STORAGE_BEST_KEY, String(value));
  } catch (err) {
    // Best score is decoration; never break the game over storage.
  }
}

function freshState() {
  return {
    screen: SCREEN_TITLE,
    rack: [],
    selectedIds: [],
    score: 0,
    streak: 0,
    heat: 0,
    sparks: CONFIG.START_SPARKS,
    timeLeft: CONFIG.ROUND_SECONDS,
    forged: [],
    feedback: null,
    best: loadBest(),
    newBest: false,
    muted: isMuted(),
    endReason: null,
    timeMs: 0,
    elapsed: 0,
    decoysAdded: 0,
  };
}

/** Create one game. All rules live here; render.js only draws `state`. */
export function createGame(seed) {
  let rng = makeRng(seed >>> 0);
  const state = freshState();
  const game = { state, startRound, restart, toTitle, selectBlock, forgeSelected, tick, endRound };

  function targetRackSize() {
    return Math.min(CONFIG.RACK_MAX, CONFIG.RACK_START + state.decoysAdded);
  }

  function startRound() {
    const best = state.best;
    const muted = state.muted;
    Object.assign(state, freshState());
    state.best = best;
    state.muted = muted;
    state.rack = dealRack(rng, CONFIG.RACK_START);
    state.screen = SCREEN_PLAY;
  }

  function restart(newSeed) {
    if (newSeed !== undefined) rng = makeRng(newSeed >>> 0);
    startRound();
  }

  function toTitle(best) {
    state.screen = SCREEN_TITLE;
    if (best !== undefined) state.best = best;
  }

  function selectBlock(id) {
    if (state.screen !== SCREEN_PLAY) return;
    const at = state.selectedIds.indexOf(id);
    if (at !== -1) {
      state.selectedIds.splice(at, 1);
      playClick();
      return;
    }
    if (state.selectedIds.length >= 2) state.selectedIds.shift();
    state.selectedIds.push(id);
    playClick();
  }

  function forgeSelected() {
    if (state.screen !== SCREEN_PLAY || state.selectedIds.length !== 2) return null;
    const first = state.rack.find((b) => b.id === state.selectedIds[0]);
    const second = state.rack.find((b) => b.id === state.selectedIds[1]);
    if (!first || !second) return null;
    const usedIds = new Set(state.selectedIds);
    state.selectedIds = [];
    const result = forgeAttempt(first.text, second.text, {
      streak: state.streak,
      heat: state.heat,
      molten: state.heat >= CONFIG.HEAT.moltenAt,
    });
    if (result.ok) {
      state.score += result.points;
      state.streak = result.newStreak;
      state.heat = result.newHeat;
      state.forged.push({ word: result.compound.word, def: result.compound.def, points: result.points });
      state.feedback = {
        kind: result.moltenTriggered ? "molten" : "forge",
        text: result.compound.word,
        sub: result.moltenTriggered
          ? `${result.compound.def}  •  MOLTEN +${result.moltenBonus}`
          : result.compound.def,
        points: result.points,
        startedAt: state.timeMs,
      };
      playForge();
      refillRack(state.rack, usedIds, rng, targetRackSize());
    } else {
      state.sparks -= 1;
      state.streak = 0;
      state.heat = result.newHeat;
      state.feedback = {
        kind: "fizzle",
        text: `${result.attempted} is not a word`,
        sub: "",
        points: 0,
        startedAt: state.timeMs,
      };
      playFizzle();
      if (state.sparks <= 0) endRound("cold");
    }
    return result;
  }

  function tick(dt) {
    if (state.screen !== SCREEN_PLAY) return;
    // Note: state.timeMs is owned by the frame loop in live play and stays 0
    // in ?shot= mode (deterministic frames); the clock here is elapsed/timeLeft.
    state.elapsed += dt;
    state.timeLeft -= dt;
    // A decoy block joins the rack every 30 seconds, up to 9 blocks.
    while (
      state.elapsed >= (state.decoysAdded + 1) * CONFIG.DECOY_EVERY_S &&
      state.rack.length < CONFIG.RACK_MAX
    ) {
      if (addDecoyBlock(state.rack, rng)) {
        state.decoysAdded += 1;
      } else {
        break;
      }
    }
    if (state.timeLeft <= 0) {
      state.timeLeft = 0;
      endRound("time");
    }
  }

  function endRound(reason) {
    state.screen = SCREEN_END;
    state.endReason = reason;
    state.score += endBonus(state.forged.length);
    state.selectedIds = [];
    if (state.score > state.best) {
      state.best = state.score;
      state.newBest = true;
      saveBest(state.best);
    }
    playWin();
  }

  return game;
}

// ---- pointer hit-testing (main.js owns it; render.js owns the geometry) ----

function pointInRect(x, y, rect) {
  return x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function handlePointer(game, x, y) {
  const state = game.state;
  if (pointInRect(x, y, muteButtonRect())) {
    toggleMute(game);
    return;
  }
  if (state.screen === SCREEN_TITLE) {
    if (pointInRect(x, y, startButtonRect())) game.startRound();
    return;
  }
  if (state.screen === SCREEN_END) {
    if (pointInRect(x, y, againButtonRect())) game.restart();
    else if (pointInRect(x, y, newRoundButtonRect())) game.restart((Math.random() * 2147483647) | 0);
    return;
  }
  if (state.screen === SCREEN_PAUSE) {
    state.screen = SCREEN_PLAY;
    return;
  }
  if (state.screen !== SCREEN_PLAY) return;
  if (pointInRect(x, y, forgeButtonRect())) {
    game.forgeSelected();
    return;
  }
  const count = state.rack.length;
  for (let i = 0; i < count; i += 1) {
    if (pointInRect(x, y, rackSlotRect(i, count))) {
      game.selectBlock(state.rack[i].id);
      return;
    }
  }
}

function toggleMute(game) {
  const next = !isMuted();
  setMuted(next);
  game.state.muted = next;
  if (!next) ensureAudio();
}

// ---- boot ----

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get("seed")) || (Date.now() % 2147483647);
const game = createGame(seedParam);
const shot = params.get("shot");

if (shot) {
  // Deterministic screenshot mode: stage the scene, draw it twice, and flag
  // readiness for the headless screenshot. No animation loop, no input.
  stageShot(shot, game);
  game.state.timeMs = game.state.feedback ? game.state.feedback.startedAt : 0;
  drawFrame(ctx, game.state);
  drawFrame(ctx, game.state);
  window.__shotReady = true;
} else {
  attachInput(canvas, {
    onPointer: (x, y) => handlePointer(game, x, y),
    onDigit: (n) => {
      if (game.state.screen === SCREEN_PLAY && n >= 1 && n <= game.state.rack.length) {
        game.selectBlock(game.state.rack[n - 1].id);
      }
    },
    onForge: () => {
      if (game.state.screen === SCREEN_TITLE) game.startRound();
      else if (game.state.screen === SCREEN_PLAY) game.forgeSelected();
      else if (game.state.screen === SCREEN_END) game.restart();
      else if (game.state.screen === SCREEN_PAUSE) game.state.screen = SCREEN_PLAY;
    },
    onPause: () => {
      if (game.state.screen === SCREEN_PLAY) game.state.screen = SCREEN_PAUSE;
      else if (game.state.screen === SCREEN_PAUSE) game.state.screen = SCREEN_PLAY;
    },
    onMute: () => toggleMute(game),
    onAnyKey: () => ensureAudio(),
  });
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (game.state.screen === SCREEN_PLAY) game.tick(dt);
    game.state.timeMs = now;
    drawFrame(ctx, game.state);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

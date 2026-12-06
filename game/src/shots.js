// WORD FORGE — deterministic screenshot scenes behind ?shot=cover|forge|streak|end.
// Each scene plays the REAL rules forward from a fresh round with a fixed seed,
// steered by a simple autopilot (always forge the first valid pair it finds),
// so the frame is what real play looks like and the same seed gives the same frame.
import { CONFIG } from "./config.js";
import { findValidPair } from "./rack.js";

/** Forge the first valid pair on the rack. Returns false when there is none. */
function autoForge(game) {
  const pair = findValidPair(game.state.rack);
  if (!pair) return false;
  game.selectBlock(game.state.rack[pair[0]].id);
  game.selectBlock(game.state.rack[pair[1]].id);
  game.forgeSelected();
  return true;
}

/** Keep the last feedback visible in the staged frame. */
function holdFeedback(game) {
  if (game.state.feedback) game.state.feedback.startedAt = game.state.timeMs;
}

/**
 * Set `game` to the named scene (cover, forge, streak or end; any other name
 * is cover) and return the screen to draw and the best score to show.
 * The game is passed in (see main.js), so this module has no import cycle.
 */
export function stageShot(name, game) {
  const seed = CONFIG.SHOTS.seed;
  if (name !== "forge" && name !== "streak" && name !== "end") {
    game.toTitle(320);
    return { screen: "title", best: 320 };
  }
  game.startRound(seed);
  if (name === "forge") {
    // Mid-play: three words forged, clock run down to 0:47, the next pair
    // sitting on the anvil ready to forge.
    for (let i = 0; i < 3; i += 1) autoForge(game);
    game.tick(43);
    const pair = findValidPair(game.state.rack);
    if (pair) {
      game.selectBlock(game.state.rack[pair[0]].id);
      game.selectBlock(game.state.rack[pair[1]].id);
    }
    holdFeedback(game);
    return { screen: "play", best: game.state.best };
  }
  if (name === "streak") {
    // Hot streak: five words forged in a row (streak x3), clock at 0:22.
    for (let i = 0; i < 5; i += 1) autoForge(game);
    game.tick(68);
    holdFeedback(game);
    return { screen: "play", best: game.state.best };
  }
  // End: four words forged, then the clock runs out.
  for (let i = 0; i < 4; i += 1) autoForge(game);
  game.tick(90);
  return { screen: "end", best: game.state.best };
}

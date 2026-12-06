// WORD FORGE — the pure rules. No DOM, no canvas, no side effects.
import { COMPOUNDS, DECOYS } from "./words.js";
import { CONFIG, pointsFor, streakMultiplier } from "./config.js";

// O(1) lookup: "A+B" -> the compound object.
const COMPOUND_BY_PAIR = new Map(COMPOUNDS.map((c) => [`${c.a}+${c.b}`, c]));
const DECOY_SET = new Set(DECOYS.map((d) => `${d.a}+${d.b}`));

/** The compound object { a, b, word, def } if A+B is a real compound word, else null. */
export function findCompound(a, b) {
  return COMPOUND_BY_PAIR.get(`${a}+${b}`) || null;
}

/** True when A+B is a real compound word. Lookup is exact and uppercase. */
export function isCompound(a, b) {
  return COMPOUND_BY_PAIR.has(`${a}+${b}`);
}

/** True when the pair is listed as a decoy (rack dealing only, never for judging). */
export function isDecoyPair(a, b) {
  return DECOY_SET.has(`${a}+${b}`);
}

/**
 * The pure heart of the game. `state` is { streak, heat, molten }.
 * Never mutates the passed state; returns a new result object.
 * pointsFor already includes the streak multiplier (see config.js), so the
 * molten bonus is the only thing added on top.
 */
export function forgeAttempt(a, b, state) {
  const compound = findCompound(a, b);
  if (compound) {
    const newStreak = state.streak + 1;
    const wasMolten = state.heat >= CONFIG.HEAT.moltenAt;
    const moltenBonus = wasMolten ? CONFIG.HEAT.moltenBonus : 0;
    let newHeat = Math.min(100, state.heat + CONFIG.HEAT.perForge);
    if (wasMolten) newHeat = 60;
    return {
      ok: true,
      compound,
      points: pointsFor(compound.word.length, newStreak) + moltenBonus,
      newStreak,
      newHeat,
      moltenTriggered: wasMolten,
      moltenBonus,
    };
  }
  return {
    ok: false,
    attempted: a + b,
    newStreak: 0,
    newHeat: Math.max(0, state.heat + CONFIG.HEAT.perFizzle),
    moltenTriggered: false,
    moltenBonus: 0,
    sparksLost: 1,
  };
}

/** End-of-round bonus: +5 points per word forged. */
export function endBonus(forgedCount) {
  return forgedCount * CONFIG.POINTS.endBonusPerWord;
}

/** "1:30" style clock, seconds rounded up, zero-padded seconds. */
export function formatTime(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(total / 60);
  const secs = total % 60;
  return `${minutes}:${secs < 10 ? "0" : ""}${secs}`;
}

// Re-exported for callers that only import forge.js.
export { streakMultiplier };

// WORD FORGE — the rack. Deals word blocks and guarantees the rack ALWAYS
// holds at least one pair that forms a real compound word. A stuck rack is a
// game-breaking bug, so every deal, refill and decoy add is checked.
import { COMPOUNDS, DECOYS, FIRST_PARTS, SECOND_PARTS, ALL_PARTS } from "./words.js";
import { isCompound } from "./forge.js";

// Unique block ids, starting at 1.
let nextBlockId = 1;

function makeBlock(text) {
  return { id: nextBlockId++, text };
}

/** True when two parts would form a real compound in either order. */
function pairsWith(part, other) {
  return isCompound(part, other) || isCompound(other, part);
}

/** Pick a random part that forms NO valid pair with any block already on the rack. */
function pickCleanPart(rng, rack) {
  for (let tries = 0; tries < 20; tries += 1) {
    const part = rng.pick(ALL_PARTS);
    let clean = true;
    for (const block of rack) {
      if (pairsWith(part, block.text)) {
        clean = false;
        break;
      }
    }
    if (clean) return part;
  }
  // Extremely unlikely: the rack is nearly full of promiscuous parts.
  return rng.pick(ALL_PARTS);
}

/**
 * Deal `count` blocks: 3 random valid compound pairs (all 6 parts, shuffled),
 * then fill the rest with parts that create no extra valid pair.
 * The rack always contains at least one valid pair (the 3 seeded ones).
 */
export function dealRack(rng, count) {
  const pairs = rng.shuffle(COMPOUNDS).slice(0, 3);
  const rack = [];
  for (const pair of pairs) {
    rack.push(makeBlock(pair.a));
    rack.push(makeBlock(pair.b));
  }
  const shuffled = rng.shuffle(rack);
  while (shuffled.length < count) {
    shuffled.push(makeBlock(pickCleanPart(rng, shuffled)));
  }
  return shuffled;
}

/** True when any two distinct blocks in the rack form a real compound. */
export function rackHasValidPair(rack) {
  return findValidPair(rack) !== null;
}

/** [i, j] indices of the first valid pair found, or null. */
export function findValidPair(rack) {
  for (let i = 0; i < rack.length; i += 1) {
    for (let j = 0; j < rack.length; j += 1) {
      if (i === j) continue;
      if (isCompound(rack[i].text, rack[j].text)) return [i, j];
    }
  }
  return null;
}

/**
 * If the rack already has a valid pair, return it unchanged. Otherwise replace
 * ONE random block with a part that pairs validly with another block on the
 * rack. Falls back to SUN + FLOWER if no such compound exists (never happens
 * with the shipped word list).
 */
export function ensureValidPair(rack, rng) {
  if (rackHasValidPair(rack)) return rack;
  for (let tries = 0; tries < 50; tries += 1) {
    const anchor = rng.pick(rack);
    const matches = COMPOUNDS.filter((c) => c.a === anchor.text || c.b === anchor.text);
    if (matches.length === 0) continue;
    const match = rng.pick(matches);
    const other = match.a === anchor.text ? match.b : match.a;
    const slot = rng.int(rack.length);
    if (rack[slot].text === anchor.text) continue;
    rack[slot] = makeBlock(other);
    if (rackHasValidPair(rack)) return rack;
  }
  rack[0] = makeBlock("SUN");
  rack[1] = makeBlock("FLOWER");
  return rack;
}

/**
 * Remove blocks whose id is in `usedIds`, add fresh blocks (same no-extra-pair
 * rule as dealRack) until the rack has `targetCount` blocks, then guarantee a
 * valid pair. Returns the rack (mutated in place).
 */
export function refillRack(rack, usedIds, rng, targetCount) {
  const kept = rack.filter((block) => !usedIds.has(block.id));
  rack.length = 0;
  for (const block of kept) rack.push(block);
  while (rack.length < targetCount) {
    rack.push(makeBlock(pickCleanPart(rng, rack)));
  }
  return ensureValidPair(rack, rng);
}

/**
 * Add ONE decoy block: a part that appears in DECOYS and forms NO valid pair
 * with any block currently on the rack. Returns true when a block was added,
 * false when no clean part was found after 20 tries.
 */
export function addDecoyBlock(rack, rng) {
  const decoyParts = [...new Set(DECOYS.flatMap((d) => [d.a, d.b]))];
  for (let tries = 0; tries < 20; tries += 1) {
    const part = rng.pick(decoyParts);
    let clean = true;
    for (const block of rack) {
      if (pairsWith(part, block.text)) {
        clean = false;
        break;
      }
    }
    if (clean) {
      rack.push(makeBlock(part));
      return true;
    }
  }
  return false;
}

// Re-exported so callers can build filler pools without importing words.js.
export { FIRST_PARTS, SECOND_PARTS };

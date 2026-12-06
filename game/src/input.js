// WORD FORGE — mouse + keyboard input. Converts raw browser events into game
// actions and hands them to main.js through callbacks. Knows nothing about
// where buttons are; main.js owns hit-testing (see render.js geometry).
import { CONFIG } from "./config.js";

/**
 * Attach input to `canvas`. `handlers` is:
 *   { onPointer(x, y), onDigit(n), onForge(), onPause(), onMute(), onAnyKey() }
 * Coordinates are converted to the 1280x720 logical field. Returns a cleanup
 * function that removes the listeners.
 */
export function attachInput(canvas, handlers) {
  function toLogical(event) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = CONFIG.FIELD_W / rect.width;
    const scaleY = CONFIG.FIELD_H / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  function onPointerDown(event) {
    if (handlers.onAnyKey) handlers.onAnyKey();
    const { x, y } = toLogical(event);
    if (handlers.onPointer) handlers.onPointer(x, y);
    event.preventDefault();
  }

  function onKeyDown(event) {
    if (handlers.onAnyKey) handlers.onAnyKey();
    const key = event.key;
    if (key >= "1" && key <= "9") {
      if (handlers.onDigit) handlers.onDigit(Number(key));
      event.preventDefault();
      return;
    }
    if (key === "Enter" || key === " ") {
      if (handlers.onForge) handlers.onForge();
      event.preventDefault();
      return;
    }
    if (key === "Escape") {
      if (handlers.onPause) handlers.onPause();
      event.preventDefault();
      return;
    }
    if (key === "m" || key === "M") {
      if (handlers.onMute) handlers.onMute();
      event.preventDefault();
    }
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  window.addEventListener("keydown", onKeyDown);
  return function detachInput() {
    canvas.removeEventListener("pointerdown", onPointerDown);
    window.removeEventListener("keydown", onKeyDown);
  };
}

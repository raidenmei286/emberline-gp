// input.js — keyboard state for the whole game. One job: turn raw key
// events into a plain `keys` record the controllers read each frame.

export const keys = {
  up: false, down: false, left: false, right: false,
  drift: false, restart: false, confirm: false, mute: false,
};

const MAP = {
  ArrowUp: "up", KeyW: "up",
  ArrowDown: "down", KeyS: "down",
  ArrowLeft: "left", KeyA: "left",
  ArrowRight: "right", KeyD: "right",
  Space: "drift",
  KeyR: "restart",
  Enter: "confirm",
  KeyM: "mute",
};

const edgeHandlers = [];

export function onEdge(action, fn) {
  edgeHandlers.push({ action, fn });
}

export function initInput() {
  addEventListener("keydown", (e) => {
    const action = MAP[e.code];
    if (!action) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(e.code)) e.preventDefault();
    if (!keys[action]) {
      keys[action] = true;
      for (const h of edgeHandlers) if (h.action === action) h.fn();
    }
  });
  addEventListener("keyup", (e) => {
    const action = MAP[e.code];
    if (action) keys[action] = false;
  });
  addEventListener("blur", () => {
    for (const k of Object.keys(keys)) keys[k] = false;
  });
}

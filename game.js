import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import {
  getDatabase, ref, onValue, set, update, onDisconnect, runTransaction
} from "https://www.gstatic.com/firebasejs/13.5.1/firebase-database.js";
import { firebaseConfig } from "./firebase-config.js";

const SLOTS = ["p1", "p2", "p3", "p4"];
const ui = Object.fromEntries(
  ["status", "me", "count", "delay", "error"].map(id => [id, document.getElementById(id)])
);
const canvas = document.getElementById("field");
const ctx = canvas.getContext("2d");

const settings = await (await fetch("settings.json", { cache: "no-store" })).json();
const db = getDatabase(initializeApp(firebaseConfig));
const playersRef = ref(db, "connectiontest/players");
const tileRef = ref(db, "connectiontest/tile");

// Each window gets its own random ID, so two windows count as two players.
const session = Math.random().toString(36).slice(2, 12);

let mySlot = null;      // "p1" to "p4" once joined
let connected = false;
let joining = false;
let others = {};        // the other players, as last reported by the database
const shown = {};       // where each of them is drawn (eases toward the report)
let tileColor = 0;
const me = { x: 100, y: 200 };
const keys = new Set();

function showError(error) {
  console.error(error);
  ui.error.textContent = "Database error: " + error.message;
}

// Take the first free player slot.
async function join() {
  if (joining) return;
  joining = true;
  mySlot = null;
  ui.me.textContent = "joining";
  try {
    for (let i = 0; i < SLOTS.length && connected; i++) {
      const slotRef = ref(db, "connectiontest/players/" + SLOTS[i]);
      const start = { session, x: 80 + i * 140, y: 60 };
      // A transaction stops two windows from grabbing the same slot at once.
      const result = await runTransaction(slotRef, current =>
        current && current.session !== session ? undefined : start,
        { applyLocally: false });
      if (!result.committed) continue;
      // Ask the server to remove this square when the window closes.
      await onDisconnect(slotRef).remove();
      me.x = start.x;
      me.y = start.y;
      mySlot = SLOTS[i];
      ui.me.textContent = "Player " + (i + 1);
      ping();
      return;
    }
    ui.me.textContent = "watching (all 4 slots are taken)";
  } catch (error) {
    showError(error);
  } finally {
    joining = false;
  }
}

onValue(ref(db, ".info/connected"), snapshot => {
  connected = snapshot.val() === true;
  ui.status.textContent = connected ? "Connected" : "Not connected";
  if (connected) {
    join();
  } else {
    mySlot = null;
    ui.me.textContent = "not joined";
  }
});

onValue(playersRef, snapshot => {
  const all = snapshot.val() || {};
  ui.count.textContent = Object.keys(all).length;
  others = Object.fromEntries(
    Object.entries(all).filter(([, player]) => player.session !== session)
  );
}, showError);

onValue(tileRef, snapshot => { tileColor = snapshot.val() ?? 0; }, showError);

// Time how long the database takes to confirm a small write.
let pinging = false;
async function ping() {
  if (!mySlot || !connected || pinging) return;
  pinging = true;
  const started = performance.now();
  try {
    await set(ref(db, `connectiontest/players/${mySlot}/ping`), Date.now());
    ui.delay.textContent = Math.round(performance.now() - started) + " ms";
  } catch (error) {
    // Losing the slot mid-ping is harmless. The next join fixes it.
    console.warn(error);
  }
  pinging = false;
}
setInterval(ping, settings.pingEverySeconds * 1000);

const MOVES = {
  ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  KeyW: [0, -1], KeyS: [0, 1], KeyA: [-1, 0], KeyD: [1, 0]
};
addEventListener("keydown", event => {
  if (!MOVES[event.code] || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  keys.add(event.code);
});
addEventListener("keyup", event => keys.delete(event.code));
addEventListener("blur", () => keys.clear());

canvas.addEventListener("click", event => {
  const box = canvas.getBoundingClientRect();
  const x = (event.clientX - box.left - canvas.clientLeft) * canvas.width / canvas.clientWidth;
  const y = (event.clientY - box.top - canvas.clientTop) * canvas.height / canvas.clientHeight;
  const tile = settings.tile;
  if (x < tile.x || x > tile.x + tile.size || y < tile.y || y > tile.y + tile.size) return;
  set(tileRef, (tileColor + 1) % tile.colors.length).catch(showError);
});

let lastFrame = performance.now();
let lastSend = 0;
let sent = "";

function drawSquare(slot, x, y, label) {
  const size = settings.squareSize;
  ctx.fillStyle = settings.playerColors[SLOTS.indexOf(slot)];
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
  ctx.fillStyle = "#1c2a33";
  ctx.fillText(label, x, y + size / 2 + 16);
}

function frame(now) {
  const seconds = Math.min((now - lastFrame) / 1000, 0.1);
  lastFrame = now;

  if (mySlot) {
    let dx = 0, dy = 0;
    for (const code of keys) { dx += MOVES[code][0]; dy += MOVES[code][1]; }
    const length = Math.hypot(dx, dy) || 1;
    const half = settings.squareSize / 2;
    me.x = Math.max(half, Math.min(canvas.width - half, me.x + dx / length * settings.moveSpeed * seconds));
    me.y = Math.max(half, Math.min(canvas.height - half, me.y + dy / length * settings.moveSpeed * seconds));

    // Send the position a few times a second, and only when it has changed.
    const position = { x: Math.round(me.x), y: Math.round(me.y) };
    const text = mySlot + position.x + "," + position.y;
    if (text !== sent && now - lastSend >= 1000 / settings.sendsPerSecond) {
      sent = text;
      lastSend = now;
      update(ref(db, "connectiontest/players/" + mySlot), position).catch(showError);
    }
  }

  ctx.fillStyle = settings.fieldColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const tile = settings.tile;
  ctx.fillStyle = tile.colors[tileColor % tile.colors.length];
  ctx.fillRect(tile.x, tile.y, tile.size, tile.size);
  ctx.strokeStyle = "#1c2a33";
  ctx.strokeRect(tile.x, tile.y, tile.size, tile.size);

  ctx.font = '14px "Atkinson Hyperlegible", Verdana, sans-serif';
  ctx.textAlign = "center";
  const ease = Math.min(1, settings.smoothing * seconds);
  for (const slot of Object.keys(shown)) if (!others[slot]) delete shown[slot];
  for (const [slot, player] of Object.entries(others)) {
    shown[slot] ??= { x: player.x, y: player.y };
    shown[slot].x += (player.x - shown[slot].x) * ease;
    shown[slot].y += (player.y - shown[slot].y) * ease;
    drawSquare(slot, shown[slot].x, shown[slot].y, "Player " + (SLOTS.indexOf(slot) + 1));
  }
  if (mySlot) drawSquare(mySlot, me.x, me.y, "You");

  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

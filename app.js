const screenEl = document.getElementById("app");
const splash = document.getElementById("splash");
const opt2 = document.getElementById("opt2");
const perms = document.getElementById("perms");
const optional = document.getElementById("optional");
const welcome = document.getElementById("welcome");
const basics = document.getElementById("basics");
const reveal = document.getElementById("reveal");
const optionalItemsEl = document.getElementById("optional-items");
const optionalRailFill = document.getElementById("optional-rail-fill");
const optionalStepLabel = document.getElementById("optional-step-label");
const optionalProgress = document.getElementById("optional-progress");
const optionalBack = document.getElementById("optional-back");
const optionalEnable = document.getElementById("optional-enable");
const optionalNext = document.getElementById("optional-next");
const optionalSkip = document.getElementById("optional-skip");
const optionalSkipAll = document.getElementById("optional-skip-all");
const confettiCanvas = document.getElementById("confetti");
const word = splash.querySelector(".word");
const replay = document.getElementById("replay");
const optBtns = document.querySelectorAll("[data-opt]");
const partBtns = document.querySelectorAll(".proto-controls [data-part]");
const introOpts = document.getElementById("intro-opts");
const swashCanvas = document.getElementById("swashes");
const tunoStage = document.getElementById("tuno-stage");
const permCarousel = document.getElementById("perm-carousel");
const permTrack = document.getElementById("perm-track");
const permCta = document.getElementById("perm-cta");

const HOME_AT = 2650; // Option 1: splash lockup finishes, then haptic
let homeTimer;
let option = 2;
let flowPart = 1; // 1 | "perms" | "welcome"
let swashRaf = 0;
let tunoTimer = 0;
let tunoIndex = 0;
let tunoBounceHandler = null;

const TUNO_STATES = [
  "steady",
  "building",
  "strained",
  "withdrawn",
  "depleted",
  "recovering",
];

function haptic() {
  if (navigator.vibrate) navigator.vibrate([18, 70, 14]);
  screenEl.classList.remove("haptic");
  void screenEl.offsetWidth;
  screenEl.classList.add("haptic");
}

function stopAll() {
  clearTimeout(homeTimer);
  cancelAnimationFrame(swashRaf);
  stopTunoCycle();
  clearPermGrantTimer();
  screenEl.classList.remove("haptic");
  splash.classList.remove("is-playing", "is-home");
  opt2.classList.remove("is-playing", "is-home");
  clearSwashes();
  resetOpt2Page();
}

async function playOption1() {
  await document.fonts.load('500 52px "Henrietta Condensed"');
  await document.fonts.ready;
  stopAll();
  splash.style.setProperty("--word-w", `${word.offsetWidth + 2}px`);
  void splash.offsetWidth;
  splash.classList.add("is-playing");
  homeTimer = setTimeout(() => {
    haptic();
    splash.classList.add("is-home");
  }, HOME_AT);
}

async function playOption2() {
  await document.fonts.load('500 52px "Henrietta Condensed"');
  await document.fonts.load('400 28px "Henrietta Condensed"');
  await document.fonts.ready;
  stopAll();
  const word2 = opt2.querySelector(".word");
  opt2.style.setProperty("--word-w", `${word2.offsetWidth + 2}px`);
  void opt2.offsetWidth;
  opt2.classList.add("is-playing");
  // Same splash timing as Option 1, then crossfade to the fixed layout — no haptic, no glow
  homeTimer = setTimeout(() => {
    opt2.classList.add("is-home");
    playSwashes();
  }, HOME_AT);
}

function play() {
  return option === 1 ? playOption1() : playOption2();
}

function hideAllScreens() {
  splash.hidden = true;
  opt2.hidden = true;
  if (perms) perms.hidden = true;
  if (optional) optional.hidden = true;
  if (welcome) welcome.hidden = true;
  if (basics) basics.hidden = true;
  if (reveal) reveal.hidden = true;
}

function setOption(n) {
  option = n;
  screenEl.dataset.option = String(n);
  if (flowPart !== 1 && flowPart !== "1") return;
  hideAllScreens();
  splash.hidden = n !== 1;
  opt2.hidden = n !== 2;
  optBtns.forEach((b) => b.classList.toggle("is-active", Number(b.dataset.opt) === n));
  play();
}

function setFlowPart(part) {
  // Normalize numeric 1 from buttons
  if (part === 1 || part === "1") part = 1;
  flowPart = part;
  partBtns.forEach((b) => {
    const id = b.dataset.part === "1" ? 1 : b.dataset.part;
    b.classList.toggle("is-active", id === part);
  });
  if (introOpts) introOpts.hidden = part !== 1;

  stopTunoCycle();
  clearPermGrantTimer();
  clearOptionalTimer();
  clearBasicsTimer();
  stopConfetti();
  closeAllPrivacyNotes();
  if (optional) optional.classList.remove("is-slide-out");
  if (welcome) welcome.classList.remove("is-slide-in");

  if (part === 1) {
    hideAllScreens();
    setOption(option);
    return;
  }

  stopAll();
  hideAllScreens();

  if (part === "perms") {
    if (perms) perms.hidden = false;
    resetPerms();
    return;
  }

  if (part === "optional") {
    if (optional) optional.hidden = false;
    resetOptional();
    return;
  }

  if (part === "basics") {
    if (basics) basics.hidden = false;
    resetBasics();
    return;
  }

  if (part === "reveal") {
    if (reveal) reveal.hidden = false;
    return;
  }

  // Meet Tuno
  if (welcome) welcome.hidden = false;
  startTunoCycle();
}

function showPerms() {
  setFlowPart("perms");
}

function showOptional() {
  setFlowPart("optional");
}

function showWelcome() {
  setFlowPart("welcome");
}

function showBasics() {
  setFlowPart("basics");
}

function showReveal() {
  setFlowPart("reveal");
}

/* ------------------------------------------------------------------ */
/* Part 2 — Tuno state color cycle + tiny jump                        */
/* ------------------------------------------------------------------ */
function showTunoState(name) {
  if (!tunoStage) return;
  tunoStage.querySelectorAll(".tuno-state").forEach((img) => {
    img.classList.toggle("is-active", img.dataset.state === name);
  });
}

function stopTunoCycle() {
  clearTimeout(tunoTimer);
  tunoTimer = 0;
  if (tunoStage) {
    if (tunoBounceHandler) {
      tunoStage.removeEventListener("animationiteration", tunoBounceHandler);
      tunoBounceHandler = null;
    }
    tunoStage.classList.remove("is-bouncing");
  }
}

function startTunoCycle() {
  stopTunoCycle();
  if (!tunoStage) return;
  tunoIndex = 0;
  showTunoState(TUNO_STATES[0]);
  // Continuous CSS bounce; swap color each time the loop hits the floor
  tunoBounceHandler = () => {
    tunoIndex = (tunoIndex + 1) % TUNO_STATES.length;
    showTunoState(TUNO_STATES[tunoIndex]);
  };
  tunoStage.addEventListener("animationiteration", tunoBounceHandler);
  // Restart animation cleanly
  void tunoStage.offsetWidth;
  tunoStage.classList.add("is-bouncing");
}

function wireWelcome() {
  if (!welcome) return;
  const welcomeNext = document.getElementById("welcome-next");
  if (welcomeNext && !welcomeNext.dataset.wired) {
    welcomeNext.dataset.wired = "1";
    welcomeNext.addEventListener("click", () => showBasics());
  }
  const welcomeBack = document.getElementById("welcome-back");
  if (welcomeBack && !welcomeBack.dataset.wired) {
    welcomeBack.dataset.wired = "1";
    welcomeBack.addEventListener("click", () => showOptional());
  }
}


/* ------------------------------------------------------------------ */
/* Key Permissions — infinite cards + Give access states              */
/* ------------------------------------------------------------------ */
const PERM_DEFS = [
  {
    id: "health",
    tone: "blue",
    title: "Health Data",
    sub: "Allow to sync your readings with Apple Health",
    // Bold ECG pulse
    icon: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><path d="M4 24h7.5l4.2-11.5L24 38l5.5-14H44" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "accessibility",
    tone: "gold",
    title: "Accessibility Tracking",
    sub: "Allow NeuraEase to adapt to your accessibility settings",
    // Accessibility figure
    icon: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><circle cx="24" cy="9" r="5" fill="currentColor"/><path d="M10 20h28" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><path d="M24 20v12" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><path d="M14 44l10-12 10 12" stroke="currentColor" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  },
  {
    id: "usability",
    tone: "pink",
    title: "Usability Access",
    sub: "Allow tracking of how you interact with your device",
    // Phone + tap
    icon: `<svg viewBox="0 0 48 48" fill="none" aria-hidden="true"><rect x="14" y="4" width="16" height="30" rx="3.5" stroke="currentColor" stroke-width="3.2"/><path d="M20 29h4" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M33 16.5c4.6 1.6 7.5 5.2 7.5 9.5S37.6 33.9 33 35.5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M33 21c2.4.9 4 2.9 4 5s-1.6 4.1-4 5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><circle cx="33" cy="26" r="2.2" fill="currentColor"/></svg>`,
  },
];

const PERM_LOOP = 5; // odd copies so we can center a middle set
// Figma 2054:4936 — card 279, gap 36; side tilts −2.71° / +3.5°
const PERM_CARD_W = 279;
const PERM_GAP = 36;
const PERM_STEP = PERM_CARD_W + PERM_GAP; // 315
const PERM_TILT_L = -2.71;
const PERM_TILT_R = 3.5;

let permIndex = 0; // logical 0..2
let permOffset = 0; // visual slide index into cloned track
let permGranted = { health: false, accessibility: false, usability: false };
let permDrag = null;
let permGrantTimer = 0;
let permBusy = false;
let permProgress = 0; // fractional center index (for drag)

function clearPermGrantTimer() {
  clearTimeout(permGrantTimer);
  permGrantTimer = 0;
  permBusy = false;
}

function permCardHtml(def) {
  return `
    <article class="perm-card" data-id="${def.id}" data-tone="${def.tone}">
      <div class="perm-icon">${def.icon}</div>
      <h2 class="perm-card-title">${def.title}</h2>
      <p class="perm-card-sub">${def.sub}</p>
    </article>
  `;
}

function buildPermTrack() {
  if (!permTrack) return;
  const pieces = [];
  for (let i = 0; i < PERM_LOOP; i++) {
    PERM_DEFS.forEach((d) => pieces.push(permCardHtml(d)));
  }
  permTrack.innerHTML = pieces.join("");
  // Start on Health (index 0) in the middle copy set
  const mid = Math.floor(PERM_LOOP / 2) * PERM_DEFS.length;
  permOffset = mid;
  permProgress = mid;
  permIndex = 0;
}

function permStepPx() {
  return PERM_STEP;
}

/** Circular carousel: center upright; neighbors tilt out; arc depth via Y + scale */
function layoutPermCards(progress, { animate = false } = {}) {
  if (!permTrack) return;
  const cards = permTrack.querySelectorAll(".perm-card");
  permTrack.classList.toggle("is-animating", animate);
  cards.forEach((card, i) => {
    const d = i - progress; // 0 = center
    const ad = Math.abs(d);
    // Horizontal spacing matches Figma gap; slight circular foreshortening
    const x = d * PERM_STEP * (1 - Math.min(ad, 2) * 0.012);
    // Arc: sides sit slightly lower (circular path)
    const y = ad * ad * 6;
    // Figma: left −2.71°, right +3.5° at adjacent slots; grows gently further out
    const baseTilt = d < 0 ? PERM_TILT_L : PERM_TILT_R;
    const rotZ = d === 0 ? 0 : baseTilt * Math.min(ad, 1.4) * (ad > 1 ? 1 + (ad - 1) * 0.5 : 1);
    const scale = 1 - Math.min(0.06, ad * 0.035);
    const opacity = ad > 2.15 ? 0 : ad > 1.6 ? 1 - (ad - 1.6) / 0.55 : 1;
    card.classList.toggle("is-center", ad < 0.35);
    card.style.zIndex = String(Math.round(40 - ad * 10));
    card.style.opacity = String(opacity);
    card.style.transform =
      `translate3d(calc(-50% + ${x.toFixed(2)}px), calc(-50% + ${y.toFixed(2)}px), 0)` +
      ` rotateZ(${rotZ.toFixed(3)}deg) scale(${scale.toFixed(4)})`;
  });
}

function renderPermTrack({ animate = false } = {}) {
  permProgress = permOffset;
  layoutPermCards(permProgress, { animate });
}

function currentPermId() {
  return PERM_DEFS[((permIndex % PERM_DEFS.length) + PERM_DEFS.length) % PERM_DEFS.length].id;
}

function setPermCtaState(state) {
  if (!permCta) return;
  permCta.dataset.state = state;
  const label = permCta.querySelector(".perm-cta-label");
  if (state === "give") {
    if (label) label.textContent = "Give access";
    permCta.disabled = false;
  } else if (state === "loading") {
    if (label) label.textContent = "Loading";
    permCta.disabled = true;
  } else {
    if (label) label.textContent = "Access Granted";
    permCta.disabled = true;
  }
}

function syncPermCta() {
  const id = currentPermId();
  if (permBusy) return;
  // Granted cards always keep the Access Granted (disabled) control
  setPermCtaState(permGranted[id] ? "granted" : "give");
}

function normalizePermOffset() {
  // Keep offset in the middle copy band so infinite swipe never runs out
  const n = PERM_DEFS.length;
  const mid = Math.floor(PERM_LOOP / 2) * n;
  const local = ((permOffset % n) + n) % n;
  const target = mid + local;
  if (permOffset !== target) {
    permOffset = target;
    permProgress = target;
    renderPermTrack({ animate: false });
  }
}

function goPerm(delta, { animate = true } = {}) {
  snapPermTo(permOffset + delta, { animate });
}

/** Snap carousel to an absolute cloned-track index (integer). */
function snapPermTo(target, { animate = true } = {}) {
  const n = PERM_DEFS.length;
  const next = Math.round(target);
  permOffset = next;
  permIndex = ((next % n) + n) % n;
  permProgress = next;
  renderPermTrack({ animate });
  syncPermCta();
  if (animate) {
    window.setTimeout(() => normalizePermOffset(), 420);
  } else {
    normalizePermOffset();
  }
}

function allPermsGranted() {
  return PERM_DEFS.every((d) => permGranted[d.id]);
}

function advanceAfterGrant() {
  // After the third grant, continue to Optional Permissions
  if (allPermsGranted()) {
    permGrantTimer = setTimeout(() => {
      showOptional();
    }, 750);
    return;
  }
  // Otherwise move to the next card that still needs access
  let steps = 1;
  for (let i = 1; i <= PERM_DEFS.length; i++) {
    const nextId = PERM_DEFS[(permIndex + i) % PERM_DEFS.length].id;
    if (!permGranted[nextId]) {
      steps = i;
      break;
    }
  }
  goPerm(steps, { animate: true });
}

function grantCurrentPerm(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  const id = currentPermId();
  if (!id || permGranted[id] || permBusy) return;

  // Simulated prompt: Give access → Loading → Access Granted
  permBusy = true;
  setPermCtaState("loading");
  clearTimeout(permGrantTimer);
  permGrantTimer = setTimeout(() => {
    permGranted[id] = true;
    permBusy = false;
    setPermCtaState("granted"); // stays Access Granted whenever this card is centered again

    // Brief beat on Granted, then next card — or next screen if all three done
    permGrantTimer = setTimeout(() => {
      advanceAfterGrant();
    }, 650);
  }, 1000);
}

function resetPerms() {
  clearPermGrantTimer();
  permGranted = { health: false, accessibility: false, usability: false };
  buildPermTrack();
  requestAnimationFrame(() => {
    renderPermTrack({ animate: false });
    syncPermCta();
  });
}

function permFit() {
  return parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--fit")) || 1;
}

function endPermDrag(e) {
  if (!permDrag || (e && e.pointerId !== permDrag.id)) return;
  const fit = permDrag.fit || 1;
  const dx = (e.clientX - permDrag.startX) / fit;
  const locked = permDrag.locked;
  const velocity = permDrag.velocity || 0; // progress units per ms
  window.removeEventListener("pointermove", onPermPointerMove);
  window.removeEventListener("pointerup", endPermDrag);
  window.removeEventListener("pointercancel", endPermDrag);
  permCarousel.classList.remove("is-dragging");
  permDrag = null;
  if (!locked) {
    snapPermTo(permOffset, { animate: true });
    return;
  }

  // Snap to nearest card; flicks bias toward the next slot in swipe direction
  let target = Math.round(permProgress);
  const flicked = Math.abs(velocity) > 0.0025;
  if (flicked) {
    target = velocity < 0 ? Math.ceil(permProgress - 0.001) : Math.floor(permProgress + 0.001);
  } else if (Math.abs(permProgress - permOffset) < 0.18 && Math.abs(dx) < PERM_STEP * 0.1) {
    target = permOffset; // tiny nudge — spring back
  }
  snapPermTo(target, { animate: true });
}

function onPermPointerMove(e) {
  if (!permDrag || e.pointerId !== permDrag.id) return;
  const fit = permDrag.fit || 1;
  const dx = (e.clientX - permDrag.startX) / fit;
  const dy = (e.clientY - permDrag.startY) / fit;
  if (!permDrag.locked) {
    if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
    // Prefer horizontal; only bail if clearly vertical
    if (Math.abs(dy) > Math.abs(dx) * 1.35 && Math.abs(dy) > 14) {
      endPermDrag(e);
      return;
    }
    permDrag.locked = true;
    permCarousel.classList.add("is-dragging");
    permTrack.classList.remove("is-animating");
  }
  e.preventDefault();
  const now = performance.now();
  const nextProgress = permOffset - dx / PERM_STEP;
  const dt = Math.max(1, now - (permDrag.lastT || now));
  permDrag.velocity = (nextProgress - permProgress) / dt;
  permDrag.lastT = now;
  permProgress = nextProgress;
  layoutPermCards(permProgress, { animate: false });
}

function onPermPointerDown(e) {
  if (!perms || perms.hidden || permBusy) return;
  if (e.target.closest(".perm-cta")) return;
  if (e.button != null && e.button !== 0) return;
  e.preventDefault();
  permDrag = {
    id: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    fit: permFit(),
    locked: false,
    velocity: 0,
    lastT: performance.now(),
  };
  window.addEventListener("pointermove", onPermPointerMove, { passive: false });
  window.addEventListener("pointerup", endPermDrag);
  window.addEventListener("pointercancel", endPermDrag);
}

function wirePerms() {
  if (!permCarousel || !permCta) return;
  buildPermTrack();
  // Capture phase so card children can't swallow the gesture
  permCarousel.addEventListener("pointerdown", onPermPointerDown, true);
  permCta.addEventListener("click", grantCurrentPerm);
}


/* ------------------------------------------------------------------ */
/* Optional Permissions — vertical rail                               */
/* ------------------------------------------------------------------ */
const OPTIONAL_DEFS = [
  {
    id: "notification",
    title: "Notification",
    sub: "Gentle check-ins, quieter when you need space.",
    enable: "Enable notifications",
    icon: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3.5a5 5 0 0 0-5 5v2.2c0 .7-.2 1.4-.6 2L5.2 14.7a1.2 1.2 0 0 0 1 1.8h11.6a1.2 1.2 0 0 0 1-1.8l-1.2-2c-.4-.6-.6-1.3-.6-2V8.5a5 5 0 0 0-5-5Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9.5 16.5a2.5 2.5 0 0 0 5 0" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  },
  {
    id: "motion",
    title: "Motion & Activity",
    sub: "Connect movement patterns with how you feel.",
    enable: "Enable motion & activity",
    icon: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="14" cy="5" r="2.2" fill="currentColor"/><path d="M8 21l2.2-7.2L7.5 11l1.2-3.5 4.2 2.2 2.6-.8L17 12.5" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><path d="M10.2 13.8 8.5 21M12.5 14.2 14.8 21" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  },
  {
    id: "location",
    title: "Location",
    sub: "Notice places that may affect your wellbeing.",
    enable: "Enable location",
    icon: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 21s6.5-5.2 6.5-11A6.5 6.5 0 0 0 5.5 10c0 5.8 6.5 11 6.5 11Z" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><circle cx="12" cy="10" r="2.3" fill="currentColor"/></svg>`,
  },
  {
    id: "microphone",
    title: "Microphone",
    sub: "Detect ambient noise levels.",
    enable: "Enable microphone",
    icon: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="9" y="3.5" width="6" height="11" rx="3" stroke="currentColor" stroke-width="1.8"/><path d="M6.5 11.5a5.5 5.5 0 0 0 11 0M12 17v3.5M9 20.5h6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  },
  {
    id: "calendar",
    title: "Calendar",
    sub: "Find patterns between your plans and wellbeing.",
    enable: "Enable calendar",
    icon: `<svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><rect x="3.5" y="5.5" width="17" height="15" rx="2.5" stroke="currentColor" stroke-width="1.8"/><path d="M3.5 10h17M8 3.5v4M16 3.5v4" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>`,
  },
];

let optionalIndex = 0;
let optionalEnabled = {};
let optionalBusy = false;
let optionalTimer = 0;
let optionalPendingAdvance = false; // true while auto-advancing after a fresh grant

function clearOptionalTimer() {
  clearTimeout(optionalTimer);
  optionalTimer = 0;
  optionalBusy = false;
  optionalPendingAdvance = false;
}

function buildOptionalList() {
  if (!optionalItemsEl) return;
  optionalItemsEl.innerHTML = OPTIONAL_DEFS.map((d, i) => `
    <li class="optional-item" data-id="${d.id}" data-index="${i}">
      <span class="optional-dot">${d.icon}</span>
      <div class="optional-copy">
        <h2 class="optional-item-title">${d.title}</h2>
        <p class="optional-item-sub">${d.sub}</p>
      </div>
    </li>
  `).join("");
}

function updateOptionalRail() {
  if (!optionalRailFill) return;
  const n = OPTIONAL_DEFS.length;
  // Fill from first dot to current dot (0 → 100% across n-1 segments)
  const pct = n <= 1 ? 0 : (optionalIndex / (n - 1)) * 100;
  // Force a transition even when resetting mid-session
  optionalRailFill.style.height = `${pct}%`;
}

function syncOptionalUI() {
  const items = optionalItemsEl ? optionalItemsEl.querySelectorAll(".optional-item") : [];
  items.forEach((el, i) => {
    const id = OPTIONAL_DEFS[i].id;
    el.classList.toggle("is-active", i === optionalIndex);
    el.classList.toggle("is-done", !!optionalEnabled[id] || i < optionalIndex);
  });
  updateOptionalRail();

  const n = OPTIONAL_DEFS.length;
  if (optionalProgress) {
    optionalProgress.textContent = `Permission ${optionalIndex + 1} of ${n}`;
  }
  if (optionalBack) {
    optionalBack.hidden = optionalIndex < 1 || optionalBusy;
  }

  const def = OPTIONAL_DEFS[optionalIndex];
  const granted = !!(def && optionalEnabled[def.id]);
  if (optionalEnable && def) {
    const label = optionalEnable.querySelector(".optional-enable-label");
    if (granted) {
      if (label) label.textContent = "Access Granted";
      optionalEnable.dataset.state = "granted";
      optionalEnable.disabled = true;
    } else {
      if (label) label.textContent = def.enable;
      optionalEnable.dataset.state = optionalBusy ? "loading" : "idle";
      optionalEnable.disabled = optionalBusy;
    }
  }
  if (optionalNext) {
    // Next only when revisiting a granted step (not during post-grant auto-advance)
    optionalNext.hidden = !granted || optionalPendingAdvance;
    optionalNext.disabled = optionalBusy;
  }
  if (optionalSkip) {
    optionalSkip.hidden = granted;
    optionalSkip.disabled = optionalBusy;
  }
  if (optionalSkipAll) {
    optionalSkipAll.disabled = optionalBusy || optionalPendingAdvance;
  }
}

const CONFETTI_COLORS = ["#9ec0e8", "#c49b70", "#d4b0c8", "#7ec8b0", "#f7f7f7", "#e8a0d0"];
let confettiRaf = 0;

function stopConfetti() {
  cancelAnimationFrame(confettiRaf);
  confettiRaf = 0;
  if (!confettiCanvas) return;
  confettiCanvas.classList.remove("is-live");
  const ctx = confettiCanvas.getContext("2d");
  if (ctx) ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
}

function burstConfetti({ duration = 1400 } = {}) {
  if (!confettiCanvas) return;
  stopConfetti();
  const w = 402;
  const h = 874;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  confettiCanvas.width = Math.round(w * dpr);
  confettiCanvas.height = Math.round(h * dpr);
  const ctx = confettiCanvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  confettiCanvas.classList.add("is-live");

  const pieces = Array.from({ length: 72 }, () => ({
    x: Math.random() * w,
    y: -20 - Math.random() * 180,
    w: 5 + Math.random() * 6,
    h: 8 + Math.random() * 10,
    vx: -1.2 + Math.random() * 2.4,
    vy: 2.4 + Math.random() * 3.2,
    rot: Math.random() * Math.PI,
    vr: -0.18 + Math.random() * 0.36,
    color: CONFETTI_COLORS[(Math.random() * CONFETTI_COLORS.length) | 0],
  }));

  const start = performance.now();
  const tick = (now) => {
    const t = now - start;
    ctx.clearRect(0, 0, w, h);
    pieces.forEach((p) => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.045;
      p.rot += p.vr;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - t / duration);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    });
    if (t < duration) confettiRaf = requestAnimationFrame(tick);
    else stopConfetti();
  };
  confettiRaf = requestAnimationFrame(tick);
}

function slideToWelcome() {
  flowPart = "welcome";
  partBtns.forEach((b) => {
    const id = b.dataset.part === "1" ? 1 : b.dataset.part;
    b.classList.toggle("is-active", id === "welcome");
  });
  if (introOpts) introOpts.hidden = true;

  // Meet Tuno slides in from the left; optional eases away
  if (welcome) {
    welcome.hidden = false;
    welcome.classList.remove("is-slide-in");
    void welcome.offsetWidth;
    welcome.classList.add("is-slide-in");
  }
  if (optional) {
    optional.classList.add("is-slide-out");
  }

  setTimeout(() => {
    if (optional) {
      optional.hidden = true;
      optional.classList.remove("is-slide-out");
    }
    if (welcome) welcome.classList.remove("is-slide-in");
    stopConfetti();
    startTunoCycle();
  }, 560);
}

function finishOptional() {
  // Lock the last step as complete + fill the rail fully
  optionalIndex = OPTIONAL_DEFS.length - 1;
  if (optionalItemsEl) {
    optionalItemsEl.querySelectorAll(".optional-item").forEach((el, i) => {
      el.classList.add("is-done");
      el.classList.toggle("is-active", i === optionalIndex);
    });
  }
  if (optionalRailFill) optionalRailFill.style.height = "100%";
  if (optionalEnable) {
    optionalEnable.dataset.state = "granted";
    optionalEnable.disabled = true;
    const label = optionalEnable.querySelector(".optional-enable-label");
    if (label) label.textContent = "Access Granted";
  }
  if (optionalNext) {
    optionalNext.hidden = true;
    optionalNext.disabled = true;
  }
  if (optionalSkip) {
    optionalSkip.hidden = true;
    optionalSkip.disabled = true;
  }
  if (optionalSkipAll) optionalSkipAll.disabled = true;

  burstConfetti({ duration: 1600 });
  clearTimeout(optionalTimer);
  optionalTimer = setTimeout(() => slideToWelcome(), 750);
}

function advanceOptional() {
  if (optionalIndex >= OPTIONAL_DEFS.length - 1) {
    finishOptional();
    return;
  }
  optionalIndex += 1;
  syncOptionalUI();
}

function backOptional(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (optionalBusy || optionalPendingAdvance || optionalIndex < 1) return;
  optionalPendingAdvance = false;
  optionalIndex -= 1;
  syncOptionalUI();
}

function nextOptional(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (optionalBusy || optionalPendingAdvance) return;
  const def = OPTIONAL_DEFS[optionalIndex];
  if (!def || !optionalEnabled[def.id]) return;
  advanceOptional();
}

function enableOptionalCurrent(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (optionalBusy || optionalPendingAdvance) return;
  const def = OPTIONAL_DEFS[optionalIndex];
  if (!def) return;

  // Already granted — Access Granted is status-only; Next advances on revisit
  if (optionalEnabled[def.id]) return;

  optionalBusy = true;
  if (optionalEnable) {
    optionalEnable.dataset.state = "loading";
    optionalEnable.disabled = true;
  }
  if (optionalSkip) optionalSkip.disabled = true;
  if (optionalSkipAll) optionalSkipAll.disabled = true;
  if (optionalNext) optionalNext.hidden = true;
  if (optionalBack) optionalBack.hidden = true;

  clearTimeout(optionalTimer);
  optionalTimer = setTimeout(() => {
    optionalEnabled[def.id] = true;
    optionalBusy = false;
    optionalPendingAdvance = true;
    syncOptionalUI(); // Access Granted on top; Next hidden during auto-advance
    optionalTimer = setTimeout(() => {
      optionalPendingAdvance = false;
      advanceOptional();
    }, 650);
  }, 1000);
}

function skipOptionalCurrent(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (optionalBusy || optionalPendingAdvance) return;
  // Skip current — do not mark enabled; auto-advance
  advanceOptional();
}

function skipOptionalAll(e) {
  if (e) {
    e.preventDefault();
    e.stopPropagation();
  }
  if (optionalBusy || optionalPendingAdvance) return;
  clearTimeout(optionalTimer);
  optionalBusy = false;
  optionalPendingAdvance = false;
  if (optionalSkipAll) optionalSkipAll.disabled = true;
  slideToWelcome();
}

function resetOptional() {
  clearOptionalTimer();
  optionalIndex = 0;
  optionalEnabled = {};
  optionalPendingAdvance = false;
  buildOptionalList();
  setOptionalPrivacyOpen(false);
  // Start rail at 0, then paint active step
  if (optionalRailFill) {
    optionalRailFill.style.transition = "none";
    optionalRailFill.style.height = "0%";
    void optionalRailFill.offsetWidth;
    optionalRailFill.style.transition = "";
  }
  syncOptionalUI();
}

function setPrivacyNoteOpen(wrap, open) {
  if (!wrap) return;
  const btn = wrap.querySelector(".privacy-note-info");
  const panel = wrap.querySelector(".privacy-note-panel");
  if (!btn || !panel) return;
  panel.hidden = !open;
  btn.setAttribute("aria-expanded", open ? "true" : "false");
}

function closeAllPrivacyNotes(except) {
  document.querySelectorAll(".privacy-note").forEach((wrap) => {
    if (wrap !== except) setPrivacyNoteOpen(wrap, false);
  });
}

function wirePrivacyNotes() {
  document.querySelectorAll(".privacy-note").forEach((wrap) => {
    const btn = wrap.querySelector(".privacy-note-info");
    const panel = wrap.querySelector(".privacy-note-panel");
    if (!btn || !panel || btn.dataset.wired) return;
    btn.dataset.wired = "1";
    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      const willOpen = panel.hidden;
      closeAllPrivacyNotes(wrap);
      setPrivacyNoteOpen(wrap, willOpen);
    });
  });
  if (!document.documentElement.dataset.privacyDocWired) {
    document.documentElement.dataset.privacyDocWired = "1";
    document.addEventListener("click", (e) => {
      if (e.target.closest?.(".privacy-note")) return;
      closeAllPrivacyNotes();
    });
  }
}

function setOptionalPrivacyOpen(open) {
  const wrap = optional?.querySelector(".privacy-note");
  setPrivacyNoteOpen(wrap, open);
}

function wireOptional() {
  if (!optional) return;
  buildOptionalList();
  if (optionalEnable) optionalEnable.addEventListener("click", enableOptionalCurrent);
  if (optionalNext) optionalNext.addEventListener("click", nextOptional);
  if (optionalSkip) optionalSkip.addEventListener("click", skipOptionalCurrent);
  if (optionalSkipAll) optionalSkipAll.addEventListener("click", skipOptionalAll);
  if (optionalBack) optionalBack.addEventListener("click", backOptional);
  wirePrivacyNotes();
}


/* ------------------------------------------------------------------ */
/* The Basics — depth questionnaire                                   */
/* ------------------------------------------------------------------ */
const BASICS_DEFS = [
  {
    id: "goal",
    question: "What’s your primary goal?",
    desc: "We’ll tailor load insights to your goal and help you review your patterns at the end of each month.",
    foot: "Your goal, your pace. Change it anytime.",
    choices: [
      { id: "nervous", label: "Understand my nervous system" },
      { id: "sleep", label: "Improve sleep" },
      { id: "recovery", label: "Support recovery" },
      { id: "moods", label: "Regulate my moods" },
    ],
  },
  {
    id: "age",
    question: "What’s your age range?",
    desc: "NeuraEase is for ages 18 and up. Choose a range, or skip this question.",
    foot: "A range is enough. You can also skip.",
    choices: [
      { id: "18-24", label: "18–24" },
      { id: "25-34", label: "25–34" },
      { id: "35-44", label: "35–44" },
      { id: "45-54", label: "45–54" },
      { id: "55-64", label: "55–64" },
      { id: "65", label: "65+" },
      { id: "prefer", label: "Prefer not to say" },
    ],
  },
  {
    id: "identity",
    question: "How do you identify",
    desc: "This will help us understand who you are and contextualize.",
    foot: "Share only what feels right for you.",
    choices: [
      { id: "woman", label: "Woman" },
      { id: "man", label: "Man" },
      { id: "trans-man", label: "Trans-Man" },
      { id: "trans-woman", label: "Trans-Woman" },
      { id: "nonbinary", label: "Non-binary" },
      { id: "prefer", label: "Prefer not to say" },
      { id: "self", label: "Self-describe", input: true },
    ],
  },
  {
    id: "bleed",
    question: "Do you bleed?",
    desc: "This optional context may help make sense of changes in load, sleep and recovery.",
    foot: "It’s your choice. Skip if you’d rather not say.",
    choices: [
      { id: "yes", label: "Yes" },
      { id: "no", label: "No" },
      { id: "sometimes", label: "Sometimes / irregularly" },
      { id: "prefer", label: "Prefer not to say" },
    ],
  },
];

const basicsStage = document.getElementById("basics-stage");
const basicsProgress = document.getElementById("basics-progress");
const basicsNext = document.getElementById("basics-next");
const basicsBack = document.getElementById("basics-back");
const basicsSkip = document.getElementById("basics-skip");

/* Bleed only after Woman, Trans-Man, Non-binary, or Self-describe */
const BLEED_IDENTITY_CHOICES = new Set(["woman", "trans-man", "nonbinary", "self"]);

let basicsIndex = 0;
let basicsAnswers = {};
let basicsBusy = false;
let basicsTimer = 0;

function clearBasicsTimer() {
  clearTimeout(basicsTimer);
  basicsTimer = 0;
  basicsBusy = false;
}

function shouldShowBleed() {
  return BLEED_IDENTITY_CHOICES.has(basicsAnswers.identity?.choice);
}

function getBasicsPath() {
  return BASICS_DEFS.filter((step) => step.id !== "bleed" || shouldShowBleed());
}

function basicsStepEl(id) {
  return basicsStage?.querySelector(`.basics-step[data-id="${id}"]`) || null;
}

function buildBasicsSteps() {
  if (!basicsStage) return;
  basicsStage.innerHTML = BASICS_DEFS.map((step, i) => {
    const choices = step.choices.map((c) => `
      <li>
        <button class="ne-list-item basics-choice" type="button" role="radio" aria-checked="false" data-choice="${c.id}" data-input="${c.input ? "true" : "false"}">
          <span class="ne-list-item-label basics-choice-label">${c.label}</span>
          <span class="ne-radio basics-choice-radio" aria-hidden="true"></span>
        </button>
      </li>
    `).join("");
    const needsInput = step.choices.some((c) => c.input);
    return `
      <article class="basics-step" data-step="${i}" data-id="${step.id}" ${i === 0 ? 'data-active="true"' : ""}>
        <h1 class="basics-q">${step.question}</h1>
        <p class="basics-desc">${step.desc}</p>
        <ul class="basics-choices" role="radiogroup" aria-label="${step.question}">
          ${choices}
        </ul>
        ${needsInput ? `<input class="basics-self-input" type="text" placeholder="Describe your gender, if you'd like." autocomplete="off" />` : ""}
        <p class="basics-foot">${step.foot}</p>
      </article>
    `;
  }).join("");

  basicsStage.querySelectorAll(".basics-choice").forEach((btn) => {
    btn.addEventListener("click", () => {
      const stepEl = btn.closest(".basics-step");
      if (!stepEl || !stepEl.classList.contains("is-active")) return;
      const stepId = stepEl.dataset.id;
      const choiceId = btn.dataset.choice;
      stepEl.querySelectorAll(".basics-choice").forEach((b) => {
        const on = b === btn;
        b.classList.toggle("is-selected", on);
        b.setAttribute("aria-checked", on ? "true" : "false");
      });
      stepEl.dataset.showInput = btn.dataset.input === "true" ? "true" : "false";
      basicsAnswers[stepId] = {
        choice: choiceId,
        text: btn.dataset.input === "true" ? (stepEl.querySelector(".basics-self-input")?.value || "") : "",
      };
      if (stepId === "identity" && !shouldShowBleed()) {
        delete basicsAnswers.bleed;
      }
      syncBasicsChrome();
    });
  });

  basicsStage.querySelectorAll(".basics-self-input").forEach((input) => {
    input.addEventListener("input", () => {
      const stepEl = input.closest(".basics-step");
      if (!stepEl) return;
      const stepId = stepEl.dataset.id;
      if (!basicsAnswers[stepId]) return;
      basicsAnswers[stepId].text = input.value;
    });
  });
}

function syncBasicsProgress() {
  if (!basicsProgress) return;
  const path = getBasicsPath();
  const segs = basicsProgress.querySelectorAll(".basics-progress-seg");
  // Keep 4 slots in DOM; hide unused when bleed is skipped
  basicsProgress.style.gridTemplateColumns = `repeat(${path.length}, 1fr)`;
  segs.forEach((seg, i) => {
    const onPath = i < path.length;
    seg.hidden = !onPath;
    seg.classList.toggle("is-filled", onPath && i <= basicsIndex);
  });
}

function syncBasicsChrome() {
  syncBasicsProgress();
  const step = getBasicsPath()[basicsIndex];
  const answered = !!(step && basicsAnswers[step.id]);
  if (basicsNext) basicsNext.disabled = !answered || basicsBusy;
  if (basicsBack) basicsBack.disabled = basicsBusy;
  if (basicsSkip) basicsSkip.disabled = basicsBusy;
}

function applyBasicsStackDepth(pathIndex) {
  const path = getBasicsPath();
  const pathIds = new Set(path.map((s) => s.id));
  const steps = [...(basicsStage?.querySelectorAll(".basics-step") || [])];
  steps.forEach((el) => {
    const id = el.dataset.id;
    if (!pathIds.has(id)) {
      el.style.removeProperty("--d");
      el.classList.remove("is-active", "is-stacked", "is-prepare", "is-animating");
      return;
    }
    const i = path.findIndex((s) => s.id === id);
    if (i < pathIndex) {
      el.style.setProperty("--d", String(pathIndex - i));
      el.classList.add("is-stacked");
      el.classList.remove("is-active", "is-prepare");
    } else if (i === pathIndex) {
      el.style.removeProperty("--d");
      el.classList.add("is-active");
      el.classList.remove("is-stacked", "is-prepare");
    } else {
      el.style.removeProperty("--d");
      el.classList.remove("is-active", "is-stacked", "is-prepare", "is-animating");
    }
  });
  if (basicsStage) basicsStage.dataset.stack = String(pathIndex);
}

function pulseBasicsNext(forward) {
  if (!basicsNext) return;
  basicsNext.classList.remove("is-depth-enter", "is-depth-exit", "is-depth-prepare");
  if (forward) {
    basicsNext.classList.add("is-depth-prepare");
    void basicsNext.offsetWidth;
    requestAnimationFrame(() => {
      basicsNext.classList.remove("is-depth-prepare");
      basicsNext.classList.add("is-depth-exit");
      void basicsNext.offsetWidth;
      requestAnimationFrame(() => {
        basicsNext.classList.remove("is-depth-exit");
        basicsNext.classList.add("is-depth-enter");
      });
    });
  } else {
    basicsNext.classList.add("is-depth-prepare");
    void basicsNext.offsetWidth;
    requestAnimationFrame(() => {
      basicsNext.classList.remove("is-depth-prepare");
      basicsNext.classList.add("is-depth-enter");
    });
  }
}

function paintBasicsStep(pathIndex, { animate = false, direction = 1 } = {}) {
  if (!basicsStage) return;
  const path = getBasicsPath();
  const nextDef = path[pathIndex];
  if (!nextDef) return;
  const next = basicsStepEl(nextDef.id);
  const prev = basicsStage.querySelector(".basics-step.is-active");
  if (!next) return;

  if (!animate || !prev || prev === next) {
    basicsStage.querySelectorAll(".basics-step").forEach((s) => {
      s.classList.remove("is-animating", "is-prepare");
    });
    applyBasicsStackDepth(pathIndex);
    if (basicsNext) {
      basicsNext.classList.remove("is-depth-exit", "is-depth-prepare", "is-depth-enter");
    }
    basicsIndex = pathIndex;
    syncBasicsChrome();
    return;
  }

  basicsBusy = true;
  syncBasicsChrome();

  if (direction >= 0) {
    // FocusFlight forward: park next in a larger foreground pose,
    // then recede the trail and settle the new step in.
    next.classList.remove("is-stacked", "is-active");
    next.classList.add("is-prepare");
    void next.offsetWidth;

    const run = () => {
      path.forEach((def, i) => {
        if (i >= pathIndex) return;
        const s = basicsStepEl(def.id);
        if (!s) return;
        s.classList.add("is-animating");
        s.classList.remove("is-active", "is-prepare");
        s.style.setProperty("--d", String(pathIndex - i));
        s.classList.add("is-stacked");
      });
      next.classList.add("is-animating");
      next.classList.remove("is-prepare");
      next.classList.add("is-active");
      if (basicsStage) basicsStage.dataset.stack = String(pathIndex);
      pulseBasicsNext(true);
    };
    requestAnimationFrame(() => requestAnimationFrame(run));
  } else {
    // Back: active scales forward out; stacked peer expands into focus.
    prev.classList.add("is-animating");
    void prev.offsetWidth;

    const run = () => {
      prev.classList.remove("is-active");
      prev.classList.add("is-prepare");

      path.forEach((def, i) => {
        const s = basicsStepEl(def.id);
        if (!s) return;
        if (i < pathIndex) {
          s.classList.add("is-animating");
          s.style.setProperty("--d", String(pathIndex - i));
          s.classList.add("is-stacked");
          s.classList.remove("is-active", "is-prepare");
        } else if (i === pathIndex) {
          s.classList.add("is-animating");
          s.style.removeProperty("--d");
          s.classList.remove("is-stacked", "is-prepare");
          s.classList.add("is-active");
        } else if (s !== prev) {
          s.classList.remove("is-active", "is-stacked", "is-prepare", "is-animating");
          s.style.removeProperty("--d");
        }
      });
      // Hide bleed if it left the path
      const bleedEl = basicsStepEl("bleed");
      if (bleedEl && !path.some((d) => d.id === "bleed")) {
        bleedEl.classList.remove("is-active", "is-stacked", "is-prepare", "is-animating");
        bleedEl.style.removeProperty("--d");
      }
      if (basicsStage) basicsStage.dataset.stack = String(pathIndex);
      pulseBasicsNext(false);
    };
    requestAnimationFrame(() => requestAnimationFrame(run));
  }

  clearTimeout(basicsTimer);
  basicsTimer = setTimeout(() => {
    basicsStage.querySelectorAll(".basics-step").forEach((s) => {
      s.classList.remove("is-animating", "is-prepare");
    });
    applyBasicsStackDepth(pathIndex);
    if (basicsNext) {
      basicsNext.classList.remove("is-depth-exit", "is-depth-prepare", "is-depth-enter");
    }
    basicsIndex = pathIndex;
    basicsBusy = false;
    syncBasicsChrome();
  }, 700);
}

function finishBasics() {
  showReveal();
}

function goBasics(delta) {
  if (basicsBusy) return;
  if (delta < 0) {
    if (basicsIndex <= 0) {
      showWelcome();
      return;
    }
    paintBasicsStep(basicsIndex - 1, { animate: true, direction: -1 });
    return;
  }
  const path = getBasicsPath();
  const step = path[basicsIndex];
  if (!step || !basicsAnswers[step.id]) return;
  if (basicsIndex >= path.length - 1) {
    finishBasics();
    return;
  }
  paintBasicsStep(basicsIndex + 1, { animate: true, direction: 1 });
}

function skipBasics() {
  if (basicsBusy) return;
  finishBasics();
}

function resetBasics() {
  clearBasicsTimer();
  basicsIndex = 0;
  basicsAnswers = {};
  buildBasicsSteps();
  paintBasicsStep(0, { animate: false });
}

function wireBasics() {
  if (!basics) return;
  buildBasicsSteps();
  if (basicsNext) basicsNext.addEventListener("click", () => goBasics(1));
  if (basicsBack) basicsBack.addEventListener("click", () => goBasics(-1));
  if (basicsSkip) basicsSkip.addEventListener("click", skipBasics);
}

/* ------------------------------------------------------------------ */
/* Option 2 — 3 swipeable copy pages                                  */
/* ------------------------------------------------------------------ */
const opt2Slider = document.getElementById("opt2-slider");
const opt2Track = document.getElementById("opt2-track");
const opt2Pager = document.getElementById("opt2-pager");
const OPT2_PAGES = 3;
let opt2Page = 0;
let drag = null;

function slideOffsetPx(page) {
  const w = opt2Slider ? opt2Slider.clientWidth : 0;
  return -page * w;
}

function setOpt2Page(i, { animate = true } = {}) {
  const next = Math.max(0, Math.min(OPT2_PAGES - 1, i));
  const changed = next !== opt2Page;
  opt2Page = next;
  if (!opt2Track) return;
  if (!animate) opt2Track.classList.add("is-dragging");
  opt2Track.style.transform = `translate3d(${slideOffsetPx(opt2Page)}px, 0, 0)`;
  if (!animate) {
    void opt2Track.offsetWidth;
    opt2Track.classList.remove("is-dragging");
  }
  if (opt2Pager) {
    opt2Pager.setAttribute("aria-label", `Page ${opt2Page + 1} of ${OPT2_PAGES}`);
    opt2Pager.querySelectorAll(".dot").forEach((d, idx) => {
      d.classList.toggle("is-active", idx === opt2Page);
    });
  }
  const home = opt2.querySelector(".opt2-home");
  if (home) home.dataset.page = String(opt2Page);
  // Discrete slides: redraw a fresh full-frame swash set per page
  if (changed && animate && opt2.classList.contains("is-home")) {
    cancelAnimationFrame(swashRaf);
    playSwashes({ fast: true });
  }
}

function resetOpt2Page() {
  setOpt2Page(0, { animate: false });
}

function onPointerDown(e) {
  if (!opt2.classList.contains("is-home")) return;
  if (e.target.closest(".cta, .legal, .opt2-pager, a")) return;
  const home = opt2.querySelector(".opt2-home");
  drag = {
    id: e.pointerId,
    startX: e.clientX,
    startY: e.clientY,
    // CSS zoom scales layout coords vs clientX — divide by --fit
    fit: parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--fit")) || 1,
    width: opt2Slider.clientWidth,
    locked: false, // committed to horizontal once past slop
    target: home,
  };
  home.setPointerCapture(e.pointerId);
}

function onPointerMove(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = (e.clientX - drag.startX) / drag.fit;
  const dy = (e.clientY - drag.startY) / drag.fit;
  if (!drag.locked) {
    if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
    // Vertical intent — abandon carousel drag
    if (Math.abs(dy) > Math.abs(dx)) {
      drag = null;
      return;
    }
    drag.locked = true;
    opt2Slider.classList.add("is-dragging");
    opt2Track.classList.add("is-dragging");
  }
  // Rubber-band lightly at ends; otherwise 1:1 follow
  let offset = slideOffsetPx(opt2Page) + dx;
  const min = slideOffsetPx(OPT2_PAGES - 1);
  const max = 0;
  if (offset > max) offset = max + (offset - max) * 0.25;
  if (offset < min) offset = min + (offset - min) * 0.25;
  opt2Track.style.transform = `translate3d(${offset}px, 0, 0)`;
}

function onPointerUp(e) {
  if (!drag || e.pointerId !== drag.id) return;
  const dx = (e.clientX - drag.startX) / drag.fit;
  const wasLocked = drag.locked;
  opt2Slider.classList.remove("is-dragging");
  opt2Track.classList.remove("is-dragging");
  drag = null;
  if (!wasLocked) {
    setOpt2Page(opt2Page);
    return;
  }
  const threshold = Math.min(56, opt2Slider.clientWidth * 0.15);
  if (dx < -threshold) setOpt2Page(opt2Page + 1);
  else if (dx > threshold) setOpt2Page(opt2Page - 1);
  else setOpt2Page(opt2Page);
}

const opt2Home = opt2.querySelector(".opt2-home");
if (opt2Home) {
  opt2Home.addEventListener("pointerdown", onPointerDown);
  opt2Home.addEventListener("pointermove", onPointerMove);
  opt2Home.addEventListener("pointerup", onPointerUp);
  opt2Home.addEventListener("pointercancel", onPointerUp);
}
if (opt2Pager) {
  opt2Pager.addEventListener("click", (e) => {
    const dot = e.target.closest("[data-page]");
    if (!dot) return;
    setOpt2Page(Number(dot.dataset.page));
  });
}


function fit() {
  const pad = 48;
  const s = Math.min(1, (window.innerHeight - pad) / 874);
  document.documentElement.style.setProperty("--fit", s.toFixed(3));
  setupSwashCanvas();
  // Pixel-based slide offsets need a re-snap after zoom/width changes
  if (opt2Track && opt2.classList.contains("is-home")) {
    opt2Track.classList.add("is-dragging");
    opt2Track.style.transform = `translate3d(${slideOffsetPx(opt2Page)}px, 0, 0)`;
    void opt2Track.offsetWidth;
    opt2Track.classList.remove("is-dragging");
  }
  if (perms && !perms.hidden) renderPermTrack({ animate: false });
}
window.addEventListener("resize", fit);

/* ------------------------------------------------------------------ */
/* High-DPI canvas swashes — cubic paths, drawn from off-screen       */
/* ------------------------------------------------------------------ */
const SWATCH_BY_PAGE = [
  "rgba(75, 27, 49, 0.5)", /* page 1 — maroon #4B1B31 at 50% */
  "#2B3534",               /* page 2 — teal-charcoal */
  "rgba(75, 27, 49, 0.55)", /* page 3 — maroon again */
];
function swashColor() {
  return SWATCH_BY_PAGE[opt2Page] || SWATCH_BY_PAGE[0];
}

// Per-page swash shapes (402×874). Each page is a distinct full-frame set
// that fills left / center / right behind the content — not right-biased.
const SWASH_PAGES = [
  // Page 1 — maroon; enters top, fills left mid, bottoms out left + right
  [
    {
      width: 36, delay: 750, duration: 2400,
      d: [
        ["M", 250, -60],
        ["C", 240, 80, 200, 140, 130, 110],
        ["C", 40, 70, 10, 150, 55, 210],
        ["C", 100, 270, 180, 250, 200, 200],
        ["C", 230, 130, 280, 180, 250, 280],
        ["C", 220, 380, 150, 430, 180, 480],
        ["C", 210, 530, 300, 510, 380, 480],
        ["C", 430, 460, 480, 450, 450, 430],
      ],
    },
    {
      width: 36, delay: 1050, duration: 2000,
      d: [
        ["M", -70, 630],
        ["C", 40, 650, 100, 710, 90, 780],
        ["C", 80, 850, 40, 890, 100, 910],
        ["C", 170, 935, 230, 870, 280, 850],
        ["C", 340, 825, 370, 870, 385, 940],
        ["C", 395, 980, 400, 1020, 405, 1060],
      ],
    },
    {
      width: 36, delay: 1350, duration: 1600,
      d: [
        ["M", 480, 640],
        ["C", 410, 690, 380, 760, 395, 830],
        ["C", 410, 900, 450, 960, 475, 1020],
      ],
    },
  ],
  // Page 2 — teal; easy-flow ribbons, spaced so they rarely cross
  [
    {
      width: 36, delay: 0, duration: 1800,
      d: [
        // Left → center → bottom-right: one continuous S, no self-loop
        ["M", -40, 60],
        ["C", 70, 30, 150, 90, 130, 200],
        ["C", 105, 340, 50, 420, 80, 520],
        ["C", 120, 640, 220, 700, 320, 740],
        ["C", 420, 780, 470, 840, 440, 940],
      ],
    },
    {
      width: 36, delay: 200, duration: 1500,
      d: [
        // Right descending ribbon — stays on the right half
        ["M", 460, -40],
        ["C", 420, 70, 400, 160, 360, 250],
        ["C", 310, 370, 340, 470, 390, 560],
        ["C", 450, 670, 470, 760, 430, 880],
        ["C", 410, 940, 380, 990, 340, 1040],
      ],
    },
    {
      width: 34, delay: 360, duration: 1300,
      d: [
        // Soft bottom arc — sits under the main S
        ["M", -50, 760],
        ["C", 50, 720, 150, 740, 230, 800],
        ["C", 320, 870, 300, 960, 220, 1010],
        ["C", 160, 1045, 90, 1030, 40, 980],
      ],
    },
  ],
  // Page 3 — maroon; top loop around hero zone, left ribbon, bottom arc
  [
    {
      width: 36, delay: 0, duration: 1800,
      d: [
        ["M", 80, -50],
        ["C", 40, 60, 20, 160, 70, 240],
        ["C", 130, 340, 240, 300, 280, 220],
        ["C", 330, 120, 280, 40, 180, 50],
        ["C", 60, 60, -10, 140, 20, 240],
        ["C", 60, 380, 160, 440, 260, 400],
        ["C", 380, 350, 440, 280, 400, 180],
        ["C", 350, 60, 420, -20, 480, 40],
      ],
    },
    {
      width: 36, delay: 200, duration: 1500,
      d: [
        ["M", -50, 480],
        ["C", 40, 450, 120, 500, 140, 580],
        ["C", 170, 700, 100, 780, 160, 860],
        ["C", 230, 960, 340, 920, 400, 840],
        ["C", 460, 760, 420, 660, 340, 640],
        ["C", 240, 610, 180, 700, 220, 800],
      ],
    },
    {
      width: 34, delay: 360, duration: 1200,
      d: [
        ["M", 480, 620],
        ["C", 400, 660, 300, 700, 220, 740],
        ["C", 120, 790, 60, 860, 100, 940],
        ["C", 140, 1020, 240, 1040, 320, 980],
      ],
    },
  ],
];

function setupSwashCanvas() {
  if (!swashCanvas) return;
  // Always paint at least 2× so curves stay anti-aliased when the stage is zoomed to fit
  const dpr = Math.max(2, Math.min(window.devicePixelRatio || 1, 3));
  const w = 402;
  const h = 874;
  swashCanvas.width = Math.round(w * dpr);
  swashCanvas.height = Math.round(h * dpr);
  const ctx = swashCanvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, w, h);
}

function clearSwashes() {
  if (!swashCanvas) return;
  const ctx = swashCanvas.getContext("2d");
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, swashCanvas.width, swashCanvas.height);
  ctx.restore();
}

function buildPath(cmds) {
  const p = new Path2D();
  for (const c of cmds) {
    if (c[0] === "M") p.moveTo(c[1], c[2]);
    else if (c[0] === "C") p.bezierCurveTo(c[1], c[2], c[3], c[4], c[5], c[6]);
  }
  return p;
}

function cubicLen(x0, y0, x1, y1, x2, y2, x3, y3, samples = 24) {
  let len = 0;
  let px = x0;
  let py = y0;
  for (let i = 1; i <= samples; i++) {
    const t = i / samples;
    const u = 1 - t;
    const x = u * u * u * x0 + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * x3;
    const y = u * u * u * y0 + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y3;
    len += Math.hypot(x - px, y - py);
    px = x;
    py = y;
  }
  return len;
}

function pathLength(cmds) {
  let len = 0;
  let x = 0;
  let y = 0;
  for (const c of cmds) {
    if (c[0] === "M") {
      x = c[1];
      y = c[2];
    } else if (c[0] === "C") {
      len += cubicLen(x, y, c[1], c[2], c[3], c[4], c[5], c[6]);
      x = c[5];
      y = c[6];
    }
  }
  return len;
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

function playSwashes({ fast = false } = {}) {
  if (!swashCanvas) return;
  setupSwashCanvas();
  const ctx = swashCanvas.getContext("2d");
  const speed = fast ? 0.55 : 1;
  const pagePaths = SWASH_PAGES[opt2Page] || SWASH_PAGES[0];
  const prepared = pagePaths.map((s) => {
    const cmds = s.d;
    return {
      ...s,
      delay: s.delay * speed,
      duration: s.duration * speed,
      path: buildPath(cmds),
      length: pathLength(cmds),
    };
  });
  const start = performance.now();
  const total = Math.max(...prepared.map((s) => s.delay + s.duration)) + 40;

  const frame = (now) => {
    const t = now - start;
    ctx.clearRect(0, 0, 402, 874);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const s of prepared) {
      const local = t - s.delay;
      if (local < 0) continue;
      const p = Math.min(1, local / s.duration);
      const drawn = s.length * easeOutCubic(p);
      ctx.strokeStyle = swashColor();
      ctx.lineWidth = s.width;
      ctx.setLineDash([drawn, Math.max(0, s.length - drawn + 1)]);
      ctx.lineDashOffset = 0;
      ctx.stroke(s.path);
    }
    ctx.setLineDash([]);

    if (t < total) {
      swashRaf = requestAnimationFrame(frame);
    } else {
      // Keep swashes alive: gentle vertical drift + opacity breathe
      idleSwashes(prepared, ctx);
    }
  };
  swashRaf = requestAnimationFrame(frame);
}

function idleSwashes(prepared, ctx) {
  const idleStart = performance.now();
  const tick = (now) => {
    if (!opt2.classList.contains("is-home")) return;
    const t = (now - idleStart) / 1000;
    ctx.clearRect(0, 0, 402, 874);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = swashColor();
    // opacity breathes between ~40–60% of full stroke color
    const breathe = 0.85 + Math.sin(t * 0.7) * 0.15;
    ctx.globalAlpha = breathe;
    prepared.forEach((s, i) => {
      const yOff = Math.sin(t * 0.55 + i * 1.1) * 7;
      ctx.save();
      ctx.translate(0, yOff);
      ctx.lineWidth = s.width;
      ctx.setLineDash([]);
      ctx.stroke(s.path);
      ctx.restore();
    });
    ctx.globalAlpha = 1;
    swashRaf = requestAnimationFrame(tick);
  };
  swashRaf = requestAnimationFrame(tick);
}

fit();
optBtns.forEach((b) => b.addEventListener("click", () => setOption(Number(b.dataset.opt))));
partBtns.forEach((b) => {
  b.addEventListener("click", () => {
    const raw = b.dataset.part;
    setFlowPart(raw === "1" ? 1 : raw);
  });
});
replay.addEventListener("click", () => {
  if (flowPart === "welcome") startTunoCycle();
  else if (flowPart === "perms") resetPerms();
  else if (flowPart === "optional") resetOptional();
  else if (flowPart === "basics") resetBasics();
  else if (flowPart === "reveal") showReveal();
  else play();
});
document.querySelectorAll("[data-go-perms]").forEach((btn) => {
  btn.addEventListener("click", showPerms);
});

/* ------------------------------------------------------------------ */
/* Legal tray (Terms of Service + Privacy Policy)                     */
/* ------------------------------------------------------------------ */
const legalTray = document.getElementById("legal-tray");
const legalTraySheet = legalTray?.querySelector(".legal-tray-sheet");
let legalTrayOpener = null;
let legalTrayPanel = "terms";

function showLegalPanel(panel) {
  if (!legalTray) return;
  legalTrayPanel = panel === "privacy" ? "privacy" : "terms";
  legalTray.querySelectorAll(".legal-tray-panel").forEach((el) => {
    const on = el.dataset.panel === legalTrayPanel;
    el.hidden = !on;
    if (on) el.scrollTop = 0;
  });
  const titleId =
    legalTrayPanel === "privacy" ? "legal-tray-title-privacy" : "legal-tray-title";
  legalTraySheet?.setAttribute("aria-labelledby", titleId);
}

function openLegalTray(panel = "terms") {
  if (!legalTray) return;
  showLegalPanel(panel);
  legalTrayOpener = document.activeElement;
  legalTray.hidden = false;
  void legalTray.offsetWidth;
  legalTray.classList.add("is-open");
  legalTraySheet?.focus({ preventScroll: true });
}

function closeLegalTray() {
  if (!legalTray || legalTray.hidden) return;
  legalTray.classList.remove("is-open");
  const finish = () => {
    if (legalTray.classList.contains("is-open")) return;
    legalTray.hidden = true;
    legalTray.querySelectorAll(".legal-tray-panel").forEach((el) => {
      el.scrollTop = 0;
    });
    if (legalTrayOpener && typeof legalTrayOpener.focus === "function") {
      legalTrayOpener.focus({ preventScroll: true });
    }
    legalTrayOpener = null;
  };
  legalTraySheet?.addEventListener("transitionend", finish, { once: true });
  setTimeout(finish, 480);
}

function wireLegalTray() {
  if (!legalTray) return;

  document.querySelectorAll("[data-tray]").forEach((link) => {
    link.addEventListener("click", (e) => {
      const panel = link.getAttribute("data-tray");
      if (panel !== "terms" && panel !== "privacy") return;
      e.preventDefault();
      // Switch panel if tray already open (e.g. cross-link inside doc)
      if (legalTray.classList.contains("is-open")) {
        showLegalPanel(panel);
        return;
      }
      openLegalTray(panel);
    });
  });

  legalTray.querySelectorAll("[data-tray-close]").forEach((el) => {
    el.addEventListener("click", () => closeLegalTray());
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && legalTray.classList.contains("is-open")) {
      closeLegalTray();
    }
  });
}

wireWelcome();
wirePerms();
wireOptional();
wireBasics();
wireLegalTray();
setFlowPart(1);

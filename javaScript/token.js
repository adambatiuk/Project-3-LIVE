console.log("Token script loaded.");

const TOKEN_SPRITE_FRAME_SIZE = 16;
const TOKEN_ANIMATION_FRAME_DURATION = 80;
const TOKEN_SPRITE_FRAME_COUNT = 7;
const TOKEN_IDLE_BOB_STEP_DURATION = 250;
const TOKEN_IDLE_BOB_OFFSETS = [0, -1, -2, -1];

const tokenSprite = new Image();
tokenSprite.src = "assets/sprites/tokenSheetBW.png";
let tintedTokenSprite = null;
let tintedTokenSpriteColour = null;

const tokens = {
  width: TOKEN_SPRITE_FRAME_SIZE,
  height: TOKEN_SPRITE_FRAME_SIZE,
};

const TOKEN_SCALE = [444.33, 498.75, 559.83, 666.5, 748.12, 888.67, 1333.0];
const LEVEL_COMPLETE_CHIME = [
  { freq: 1333.0, delay: 0.08, duration: 0.14 },
  { freq: 1777.33, delay: 0.2, duration: 0.14 },
  { freq: 2239.3, delay: 0.32, duration: 0.45 },
];
const AudioContextConstructor =
  window.AudioContext || window.webkitAudioContext;
let audioCtx = null;

let tokenCount = 0;
let totalTokens = 0;
const collectedTokens = new Set();
const tokenCollectionAnimations = [];

// Returns a cached token sprite tinted to match the platforms.
function getTintedTokenSprite() {
  const tintColour = complementaryPlatformColour();
  if (tintedTokenSprite && tintedTokenSpriteColour === tintColour) {
    return tintedTokenSprite;
  }

  const tintCanvas = document.createElement("canvas");
  tintCanvas.width = tokenSprite.naturalWidth;
  tintCanvas.height = tokenSprite.naturalHeight;

  const tintContext = tintCanvas.getContext("2d");
  if (!tintContext) {
    throw new Error(
      "Unable to create a canvas context for tinting the token sprite.",
    );
  }

  tintContext.drawImage(tokenSprite, 0, 0);
  tintContext.globalCompositeOperation = "multiply";
  tintContext.fillStyle = tintColour;
  tintContext.fillRect(0, 0, tintCanvas.width, tintCanvas.height);
  tintContext.globalCompositeOperation = "destination-in";
  tintContext.drawImage(tokenSprite, 0, 0);

  tintedTokenSprite = tintCanvas;
  tintedTokenSpriteColour = tintColour;
  return tintedTokenSprite;
}

// Calculates the small vertical idle bob for a token.
function getTokenIdleBobOffset(timestamp) {
  const step =
    Math.floor(timestamp / TOKEN_IDLE_BOB_STEP_DURATION) %
    TOKEN_IDLE_BOB_OFFSETS.length;
  return TOKEN_IDLE_BOB_OFFSETS[step];
}

// Plays a musical tone based on the collected token position.
function playTokenSound(tokenIndex, totalTokens) {
  if (!AudioContextConstructor) {
    console.error("Web Audio API is not supported by this browser.");
    return;
  }

  if (!audioCtx) {
    audioCtx = new AudioContextConstructor();
  }
  if (audioCtx.state === "suspended") {
    audioCtx.resume().catch((error) => {
      console.error("Unable to resume the game audio context.", error);
    });
  }

  const maxScaleIndex = TOKEN_SCALE.length - 1;
  const scaleIndex =
    totalTokens === 1
      ? maxScaleIndex
      : Math.round((tokenIndex / (totalTokens - 1)) * maxScaleIndex);
  const frequency = TOKEN_SCALE[scaleIndex];

  const oscillator = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  const now = audioCtx.currentTime;

  oscillator.type = "triangle";
  oscillator.frequency.setValueAtTime(frequency, now);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.25, now + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.25);

  oscillator.connect(gain);
  gain.connect(audioCtx.destination);
  oscillator.start(now);
  oscillator.stop(now + 0.25);
}

// Plays the three-note sound for completing a level.
function playLevelCompleteChime() {
  const now = audioCtx.currentTime;
  for (const note of LEVEL_COMPLETE_CHIME) {
    const start = now + note.delay;
    const oscillator = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    oscillator.type = "triangle";
    oscillator.frequency.setValueAtTime(note.freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(0.25, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + note.duration);

    oscillator.connect(gain);
    gain.connect(audioCtx.destination);
    oscillator.start(start);
    oscillator.stop(start + note.duration);
  }
}

// Resets token progress for the newly generated platform layout.
function resetTokens() {
  collectedTokens.clear();
  tokenCollectionAnimations.length = 0;
  totalTokens = platforms.filter(
    (platform) => platform.active && !tokenBlockedPlatforms.has(platform),
  ).length;
  tokenCount = totalTokens;
  countTokens();
}

// Draws remaining tokens and their collection animations.
function drawTokens(ctx) {
  const now = performance.now();
  const tintedSprite = getTintedTokenSprite();
  const bobOffset = getTokenIdleBobOffset(now);
  for (const platform of platforms) {
    if (
      !platform.active ||
      tokenBlockedPlatforms.has(platform) ||
      collectedTokens.has(platform)
    )
      continue;
    const tokenX = platform.x + (platform.width - tokens.width) / 2;
    const tokenY = platform.y - tokens.height + bobOffset;
    ctx.drawImage(
      tintedSprite,
      0,
      0,
      TOKEN_SPRITE_FRAME_SIZE,
      TOKEN_SPRITE_FRAME_SIZE,
      tokenX,
      tokenY,
      tokens.width,
      tokens.height,
    );
  }

  for (let i = tokenCollectionAnimations.length - 1; i >= 0; i--) {
    const animation = tokenCollectionAnimations[i];
    const elapsed = now - animation.startedAt;
    const frame = 1 + Math.floor(elapsed / TOKEN_ANIMATION_FRAME_DURATION);
    if (frame >= TOKEN_SPRITE_FRAME_COUNT) {
      tokenCollectionAnimations.splice(i, 1);
      continue;
    }

    ctx.drawImage(
      tintedSprite,
      frame * TOKEN_SPRITE_FRAME_SIZE,
      0,
      TOKEN_SPRITE_FRAME_SIZE,
      TOKEN_SPRITE_FRAME_SIZE,
      animation.x,
      animation.y - frame,
      tokens.width,
      tokens.height,
    );
  }
}

// Checks for token collection and updates the level timer.
function checkTokenCollisions(player) {
  const bobOffset = getTokenIdleBobOffset(performance.now());
  for (const platform of platforms) {
    if (
      !platform.active ||
      tokenBlockedPlatforms.has(platform) ||
      collectedTokens.has(platform)
    )
      continue;

    const token = {
      x: platform.x + (platform.width - tokens.width) / 2,
      y: platform.y - tokens.height + bobOffset,
      width: tokens.width,
      height: tokens.height,
    };
    if (isTouchingPlayer(player, token)) {
      playTokenSound(collectedTokens.size, totalTokens);
      collectedTokens.add(platform);
      tokenCollectionAnimations.push({
        x: token.x,
        y: token.y,
        startedAt: performance.now(),
      });
      tokenCount--;
      countTokens();
      if (tokenCount === 0) {
        playLevelCompleteChime();
        addTime(2);
      }
    }
  }
}

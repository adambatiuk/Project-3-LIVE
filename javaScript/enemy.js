console.log("Enemy script loaded.");

const ENEMY_SPRITE_FRAME_SIZE = 32;
const ENEMY_IDLE_MIN_DELAY = 250;
const ENEMY_IDLE_MAX_DELAY = 1500;
const ENEMY_ANIMATION_FRAME_DURATION = 100;
const ENEMY_ANIMATION_LAST_FRAME = 6;
const ENEMY_ATTACK_FRAME = 7;
const ENEMY_PROJECTILE_FRAME = 8;
const ENEMY_PROJECTILE_IMPACT_FRAME = 9;
const ENEMY_PROJECTILE_SPEED = 100;
const ENEMY_PROJECTILE_HITBOX_SIZE = 8;
const ENEMY_PROJECTILE_IMPACT_DURATION = 200;
const ENEMY_SPRITE_FRAMES_PER_ROW = 8;
const ENEMY_HITBOX_WIDTH = 14;
const ENEMY_HITBOX_HEIGHT = 27;
const ENEMY_SPRITE_OFFSET_X =
  (ENEMY_SPRITE_FRAME_SIZE - ENEMY_HITBOX_WIDTH) / 2;
const ENEMY_SPRITE_OFFSET_Y = ENEMY_SPRITE_FRAME_SIZE - ENEMY_HITBOX_HEIGHT;

const enemySprite = new Image();
enemySprite.src = "assets/sprites/enemySheetBW.png";

const enemyKillSound = new Audio("assets/audio/enemyKill.mp3");
enemyKillSound.preload = "auto";
enemyKillSound.volume = 0.75;
const playerHitSound = new Audio("assets/audio/playerHit.mp3");
playerHitSound.preload = "auto";
playerHitSound.volume = 0.3;

let tintedEnemySprite = null;
let tintedEnemySpriteColour = null;

// Restarts an enemy sound and handles playback errors.
function playEnemySound(sound) {
  sound.currentTime = 0;
  sound.play().catch((error) => {
    console.warn("Unable to play enemy audio.", error);
  });
}

const enemies = {
  width: ENEMY_HITBOX_WIDTH,
  height: ENEMY_HITBOX_HEIGHT,
};

const tokenBlockedPlatforms = new Set();
const activeEnemies = [];
const enemyDefeatEffects = [];
const ENEMY_ATTACK_RANGE = 30;
const ENEMY_ATTACK_VERTICAL_RANGE = 10;

// Returns the random delay before an enemy begins an attack.
function randomEnemyIdleDelay() {
  return (
    ENEMY_IDLE_MIN_DELAY +
    Math.random() * (ENEMY_IDLE_MAX_DELAY - ENEMY_IDLE_MIN_DELAY)
  );
}

function complementaryPlatformColour() {
  const hslMatch =
    /^hsl\(\s*([\d.]+)\s*,\s*([\d.]+)%\s*,\s*([\d.]+)%\s*\)$/i.exec(
      platformColour,
    );
  if (hslMatch) {
    const hue = (Number(hslMatch[1]) + 180) % 360;
    const saturation = hslMatch[2];
    const lightness = 100 - Number(hslMatch[3]);
    return `hsl(${hue}, ${saturation}%, ${lightness}%)`;
  }

  const hexMatch = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(platformColour);
  if (hexMatch) {
    const shortOrFullHex = hexMatch[1];
    const hex =
      shortOrFullHex.length === 3
        ? shortOrFullHex
            .split("")
            .map((channel) => channel + channel)
            .join("")
        : shortOrFullHex;
    const channels = hex
      .match(/../g)
      .map((channel) => 255 - parseInt(channel, 16));
    return `#${channels.map((channel) => channel.toString(16).padStart(2, "0")).join("")}`;
  }

  throw new Error(`Unsupported platform color format: ${platformColour}`);
}

// Creates the coloured particles shown when an enemy projectile hits.
function spawnEnemyParticleBurst(x, y, count = 6) {
  const color = complementaryPlatformColour();
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.5 + Math.random() * 0.7;
    const size = Math.random() + 0.5;
    addParticle({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 0.2,
      size,
      alpha: 1,
      color,
      bouncesRemaining: 2,
      landed: false,
    });
  }
}

// Returns a cached enemy sprite tinted to match the platforms.
function getTintedEnemySprite() {
  const tintColour = complementaryPlatformColour();
  if (tintedEnemySprite && tintedEnemySpriteColour === tintColour) {
    return tintedEnemySprite;
  }

  const tintCanvas = document.createElement("canvas");
  tintCanvas.width = enemySprite.naturalWidth;
  tintCanvas.height = enemySprite.naturalHeight;

  const tintContext = tintCanvas.getContext("2d");
  if (!tintContext) {
    throw new Error(
      "Unable to create a canvas context for tinting the enemy sprite.",
    );
  }

  tintContext.drawImage(enemySprite, 0, 0);
  tintContext.globalCompositeOperation = "multiply";
  tintContext.fillStyle = tintColour;
  tintContext.fillRect(0, 0, tintCanvas.width, tintCanvas.height);
  tintContext.globalCompositeOperation = "destination-in";
  tintContext.drawImage(enemySprite, 0, 0);

  tintedEnemySprite = tintCanvas;
  tintedEnemySpriteColour = tintColour;
  return tintedEnemySprite;
}

// Places enemies on random active platforms.
function spawnEnemies() {
  tokenBlockedPlatforms.clear();
  activeEnemies.length = 0;
  enemyDefeatEffects.length = 0;

  const availablePlatforms = platforms.filter((platform) => platform.active);
  const enemyCount = Math.floor(Math.random() * 2) + 1;

  while (activeEnemies.length < enemyCount && availablePlatforms.length > 0) {
    const platformIndex = Math.floor(Math.random() * availablePlatforms.length);
    const platform = availablePlatforms.splice(platformIndex, 1)[0];
    tokenBlockedPlatforms.add(platform);
    activeEnemies.push({
      x: platform.x + (platform.width - enemies.width) / 2,
      y: platform.y - enemies.height,
      platform,
      frame: 0,
      animationState: "idle",
      idleTimer: randomEnemyIdleDelay(),
      animationFrameTimer: 0,
      projectile: null,
    });
  }
}

// Aims a projectile toward the player's current position.
function spawnEnemyProjectile(enemy) {
  const startX = enemy.x + enemies.width / 2;
  const startY = enemy.y - ENEMY_SPRITE_OFFSET_Y;
  const targetX = player.x + player.width / 2;
  const targetY = player.y + player.height / 2;
  const directionX = targetX - startX;
  const directionY = targetY - startY;
  const distance = Math.hypot(directionX, directionY) || 1;

  enemy.projectile = {
    x: startX,
    y: startY,
    vx: (directionX / distance) * ENEMY_PROJECTILE_SPEED,
    vy: (directionY / distance) * ENEMY_PROJECTILE_SPEED,
    state: "moving",
    impactTimer: 0,
  };
}

// Reports whether a projectile hit the player or a canvas boundary.
function getProjectileCollision(projectile) {
  const halfSize = ENEMY_PROJECTILE_HITBOX_SIZE / 2;
  const left = projectile.x - halfSize;
  const top = projectile.y - halfSize;
  const right = projectile.x + halfSize;
  const bottom = projectile.y + halfSize;

  const hitsPlayer =
    left < player.x + player.width &&
    right > player.x &&
    top < player.y + player.height &&
    bottom > player.y;
  if (hitsPlayer) return "player";

  if (
    left <= 0 ||
    top <= 0 ||
    right >= canvas.width ||
    bottom >= canvas.height
  ) {
    projectile.x = Math.min(
      Math.max(projectile.x, halfSize),
      canvas.width - halfSize,
    );
    projectile.y = Math.min(
      Math.max(projectile.y, halfSize),
      canvas.height - halfSize,
    );
    return "boundary";
  }

  return null;
}

// Moves and updates an enemy projectile.
function updateEnemyProjectile(enemy) {
  const projectile = enemy.projectile;
  if (!projectile) return;

  if (projectile.state === "impact") {
    projectile.impactTimer -= FIXED_TIMESTEP;
    projectile.alpha -= 0.02;
    if (projectile.impactTimer <= 0) {
      enemy.projectile = null;
    }
    return;
  }

  projectile.x += (projectile.vx * FIXED_TIMESTEP) / 1000;
  projectile.y += (projectile.vy * FIXED_TIMESTEP) / 1000;

  const collision = getProjectileCollision(projectile);
  if (collision) {
    spawnEnemyParticleBurst(projectile.x, projectile.y);
    if (collision === "player") {
      playEnemySound(playerHitSound);
      removeTime(5);
    }
    projectile.state = "impact";
    projectile.impactTimer = ENEMY_PROJECTILE_IMPACT_DURATION;
    projectile.alpha = 0.98;
  }
}

// Advances enemy animations, attacks, projectiles, and defeat effects.
function updateEnemies() {
  for (const enemy of activeEnemies) {
    if (enemy.animationState === "idle") {
      const projectileIsMoving =
        enemy.projectile && enemy.projectile.state === "moving";
      if (!projectileIsMoving) {
        enemy.idleTimer -= FIXED_TIMESTEP;
        if (enemy.idleTimer <= 0) {
          enemy.animationState = "windup";
          enemy.frame = 0;
          enemy.animationFrameTimer = 0;
        }
      }
    } else if (enemy.animationState === "windup") {
      enemy.animationFrameTimer += FIXED_TIMESTEP;
      if (enemy.animationFrameTimer >= ENEMY_ANIMATION_FRAME_DURATION) {
        enemy.animationFrameTimer -= ENEMY_ANIMATION_FRAME_DURATION;
        enemy.frame++;
        if (enemy.frame >= ENEMY_ANIMATION_LAST_FRAME) {
          enemy.frame = ENEMY_ANIMATION_LAST_FRAME;
          enemy.animationState = "aiming";
          enemy.idleTimer = randomEnemyIdleDelay();
        }
      }
    } else if (enemy.animationState === "aiming") {
      enemy.idleTimer -= FIXED_TIMESTEP;
      if (enemy.idleTimer <= 0) {
        enemy.frame = ENEMY_ATTACK_FRAME;
        enemy.animationState = "attack";
        enemy.animationFrameTimer = 0;
        spawnEnemyProjectile(enemy);
      }
    } else if (enemy.animationState === "attack") {
      enemy.animationFrameTimer += FIXED_TIMESTEP;
      if (enemy.animationFrameTimer >= ENEMY_ANIMATION_FRAME_DURATION) {
        enemy.frame = 0;
        enemy.animationState = "idle";
        enemy.idleTimer = randomEnemyIdleDelay();
      }
    }

    updateEnemyProjectile(enemy);
  }

  for (let i = enemyDefeatEffects.length - 1; i >= 0; i--) {
    enemyDefeatEffects[i].timer -= FIXED_TIMESTEP;
    enemyDefeatEffects[i].alpha -= 0.02;
    if (enemyDefeatEffects[i].timer <= 0) {
      enemyDefeatEffects.splice(i, 1);
    }
  }
}

// Draws one frame from the enemy sprite sheet.
function drawEnemySpriteFrame(ctx, frame, x, y, alpha = 1) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.drawImage(
    getTintedEnemySprite(),
    (frame % ENEMY_SPRITE_FRAMES_PER_ROW) * ENEMY_SPRITE_FRAME_SIZE,
    Math.floor(frame / ENEMY_SPRITE_FRAMES_PER_ROW) * ENEMY_SPRITE_FRAME_SIZE,
    ENEMY_SPRITE_FRAME_SIZE,
    ENEMY_SPRITE_FRAME_SIZE,
    Math.round(x),
    Math.round(y),
    ENEMY_SPRITE_FRAME_SIZE,
    ENEMY_SPRITE_FRAME_SIZE,
  );
  ctx.restore();
}

// Draws enemies, projectiles, and defeat effects.
function drawEnemies(ctx) {
  for (const enemy of activeEnemies) {
    drawEnemySpriteFrame(
      ctx,
      enemy.frame,
      enemy.x - ENEMY_SPRITE_OFFSET_X,
      enemy.y - ENEMY_SPRITE_OFFSET_Y,
    );

    const projectile = enemy.projectile;
    if (!projectile) continue;

    const projectileFrame =
      projectile.state === "impact"
        ? ENEMY_PROJECTILE_IMPACT_FRAME
        : ENEMY_PROJECTILE_FRAME;
    drawEnemySpriteFrame(
      ctx,
      projectileFrame,
      projectile.x - ENEMY_SPRITE_FRAME_SIZE / 2,
      projectile.y - ENEMY_SPRITE_FRAME_SIZE / 2,
      projectile.state === "impact" ? projectile.alpha : 1,
    );
  }

  for (const effect of enemyDefeatEffects) {
    drawEnemySpriteFrame(
      ctx,
      ENEMY_PROJECTILE_IMPACT_FRAME,
      effect.x,
      effect.y,
      effect.alpha,
    );
  }
}

// Defeats the first enemy inside the player's attack area.
function attackEnemy() {
  const attackBox = {
    x:
      player.facingDirection > 0
        ? player.x + player.width
        : player.x - ENEMY_ATTACK_RANGE,
    y: player.y,
    width: ENEMY_ATTACK_RANGE,
    height: player.height,
  };
  const downwardAttackBox = {
    x: player.x,
    y: player.y + player.height,
    width: player.width,
    height: ENEMY_ATTACK_VERTICAL_RANGE,
  };
  const enemyIndex = activeEnemies.findIndex((enemy) => {
    const overlapsForwardAttack =
      attackBox.x < enemy.x + enemies.width &&
      attackBox.x + attackBox.width > enemy.x &&
      attackBox.y < enemy.y + enemies.height &&
      attackBox.y + attackBox.height > enemy.y;
    const overlapsDownwardAttack =
      downwardAttackBox.x < enemy.x + enemies.width &&
      downwardAttackBox.x + downwardAttackBox.width > enemy.x &&
      downwardAttackBox.y < enemy.y + enemies.height &&
      downwardAttackBox.y + downwardAttackBox.height > enemy.y;

    return overlapsForwardAttack || overlapsDownwardAttack;
  });

  if (enemyIndex === -1) {
    return false;
  }

  const defeatedEnemy = activeEnemies[enemyIndex];
  spawnEnemyParticleBurst(
    defeatedEnemy.x + enemies.width / 2,
    defeatedEnemy.y + enemies.height / 2,
  );
  enemyDefeatEffects.push({
    x: defeatedEnemy.x - ENEMY_SPRITE_OFFSET_X,
    y: defeatedEnemy.y - ENEMY_SPRITE_OFFSET_Y,
    alpha: 1,
    timer: ENEMY_PROJECTILE_IMPACT_DURATION,
  });
  activeEnemies.splice(enemyIndex, 1);
  playEnemySound(enemyKillSound);
  addTime(3);
  return true;
}

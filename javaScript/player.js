console.log("Main script loaded.");

const PLAYER_SPRITE_FRAME_SIZE = 32;
const PLAYER_IDLE_FRAME = 0;
const PLAYER_WALK_FIRST_FRAME = PLAYER_IDLE_FRAME;
const PLAYER_WALK_FRAME_COUNT = 4;
const PLAYER_WALK_FRAME_DURATION = 100;
const PLAYER_ATTACK_FIRST_FRAME = 4;
const PLAYER_ATTACK_FRAME_COUNT = 3;
const PLAYER_ATTACK_FRAME_DURATION = 100;
const PLAYER_JUMP_FRAME = 7;
const PLAYER_AIR_ATTACK_FIRST_FRAME = 8;
const PLAYER_AIR_SPRITE_OFFSET_Y = 8;
const PLAYER_HITBOX_WIDTH = 10;
const PLAYER_HITBOX_HEIGHT = 15;
const PLAYER_SPRITE_OFFSET_X =
  (PLAYER_SPRITE_FRAME_SIZE - PLAYER_HITBOX_WIDTH) / 2;
const PLAYER_SPRITE_OFFSET_Y = PLAYER_SPRITE_FRAME_SIZE - PLAYER_HITBOX_HEIGHT;

// Load the player sprite.
const playerSprite = new Image();
playerSprite.src = "assets/sprites/characterSpriteSheet.png";

const punchSound = new Audio("assets/audio/punch-sound.mp3");
punchSound.preload = "auto";
punchSound.volume = 0.315;

// Keep footstep timing independent from the walking animation frame timing.
const WALK_FOOTSTEP_FRAME_DURATION = 12;
const FOOTSTEP_SOUND_PATHS = [
  "assets/audio/grass-footsteps.mp3",
  "assets/audio/gravel-footsteps.mp3",
];
const footstepSoundPools = FOOTSTEP_SOUND_PATHS.map((path) =>
  Array.from({ length: 3 }, () => {
    const sound = new Audio(path);
    sound.preload = "auto";
    sound.volume = 0.1125;
    return sound;
  }),
);
let footstepAudioUnlocked = false;

window.addEventListener("blur", () => {
  footstepSoundPools.forEach((pool) => {
    pool.forEach((sound) => {
      sound.pause();
      sound.currentTime = 0;
    });
  });
});

// Player state and movement settings.
const player = {
  x: 0,
  y: 0,
  facingDirection: 1,
  vx: 0,
  vy: 0,
  ax: 0.7,
  gravity: 0.4,
  horizontalFriction: 0.8,
  friction: 0.99,
  jumpVelocity: -7.5,
  jumpBufferDuration: 150,
  jumpBufferTimer: 0,
  walkFrame: 0,
  walkFrameTimer: 0,
  isAttacking: false,
  attackFrame: 0,
  attackFrameTimer: 0,
  dropThroughDuration: 150,
  dropThroughTimer: 0,
  coyoteDuration: 60,
  coyoteTimer: 0,
  cornerCorrectionDistance: 8,
  width: PLAYER_HITBOX_WIDTH,
  height: PLAYER_HITBOX_HEIGHT,
  onGround: false,
  dropThroughRequested: false,
  dropThroughPlatform: null,
  footstepTimer: WALK_FOOTSTEP_FRAME_DURATION,
  footstepSoundIndex: 0,
  walkParticleStepCount: 0,
  image: playerSprite,
};

const walkParticles = [];

// Adds a particle to the player particle list.
function addParticle(particle) {
  walkParticles.push(particle);
}

// Removes all active particles.
function clearParticles() {
  walkParticles.length = 0;
}

// Reports whether the player is standing on an active platform.
function isPlayerOnPlatform(player) {
  return platforms.some(
    (platform) =>
      platform.active &&
      Math.abs(player.y + player.height - platform.y) < 1 &&
      player.x + player.width > platform.x &&
      player.x < platform.x + platform.width,
  );
}

// Creates a dust particle behind a moving player.
function spawnWalkParticle(player) {
  const offsetX = player.facingDirection === -1 ? player.width : -4;
  walkParticles.push({
    x: player.x + offsetX,
    y: player.y + player.height * 0.75,
    vx: player.facingDirection === -1 ? 0.75 : -0.75,
    vy: (Math.random() - 0.5) * 0.6,
    size: Math.random() + 0.5,
    alpha: 1,
    bouncesRemaining: 2,
    landed: false,
  });
}

// Creates particles when the player lands.
function spawnLandingBurst(player) {
  const particlesPerSide = isPlayerOnPlatform(player) ? 1 : 3;
  for (const direction of [-1, 1]) {
    for (let i = 0; i < particlesPerSide; i++) {
      const size = Math.random() + 0.5;
      walkParticles.push({
        x: direction < 0 ? player.x : player.x + player.width,
        y: player.y + player.height - size,
        vx: direction * (0.5 + Math.random() * 0.4),
        vy: -(0.5 + Math.random() * 0.5),
        size,
        alpha: 1,
        bouncesRemaining: 2,
        landed: false,
      });
    }
  }
}

// Moves, collides, fades, and removes walk particles.
function updateWalkParticles() {
  for (let i = walkParticles.length - 1; i >= 0; i--) {
    const particle = walkParticles[i];
    if (!particle.landed) {
      const previousBottom = particle.y + particle.size;
      particle.x += particle.vx;
      particle.vy += 0.12;
      particle.y += particle.vy;

      let landingY = null;
      if (particle.vy >= 0) {
        for (const platform of platforms) {
          if (
            !platform.active ||
            particle.x + particle.size < platform.x ||
            particle.x - particle.size > platform.x + platform.width ||
            previousBottom > platform.y ||
            particle.y + particle.size < platform.y
          ) {
            continue;
          }

          if (landingY === null || platform.y < landingY) {
            landingY = platform.y;
          }
        }

        if (
          previousBottom <= canvas.height &&
          particle.y + particle.size >= canvas.height
        ) {
          landingY =
            landingY === null
              ? canvas.height
              : Math.min(landingY, canvas.height);
        }
      }

      if (landingY !== null) {
        particle.y = landingY - particle.size;
        if (particle.bouncesRemaining > 0) {
          particle.vy = -Math.max(Math.abs(particle.vy) * 0.35, 0.35);
          particle.bouncesRemaining--;
        } else {
          particle.vy = 0;
          particle.landed = true;
        }
      }
    }

    particle.alpha -= 0.02;
    particle.size *= 0.98;

    if (particle.alpha <= 0.2 || particle.size <= 0.25) {
      walkParticles.splice(i, 1);
    }
  }
}

// Draws active walk particles.
function drawWalkParticles(ctx) {
  for (const particle of walkParticles) {
    ctx.save();
    ctx.globalAlpha = particle.alpha;
    ctx.fillStyle = particle.color || platformColour;
    ctx.beginPath();
    ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Unlocks footstep audio after browser user interaction.
function unlockFootstepAudio() {
  if (footstepAudioUnlocked) return;

  footstepAudioUnlocked = true;
  footstepSoundPools.forEach((pool) => {
    const sound = pool[0];
    sound
      .play()
      .then(() => {
        sound.pause();
        sound.currentTime = 0;
      })
      .catch(() => {
        footstepAudioUnlocked = false;
      });
  });
}

// Plays the next available footstep sound.
function playNextFootstep() {
  const pool = footstepSoundPools[player.footstepSoundIndex];
  const sound =
    pool.find((candidate) => candidate.paused || candidate.ended) || pool[0];
  player.footstepSoundIndex =
    (player.footstepSoundIndex + 1) % footstepSoundPools.length;
  sound.currentTime = 0;
  sound.play().catch((error) => {
    console.warn("Unable to play footstep audio.", error);
  });
}

// Restarts and plays the punch sound.
function playPunchSound() {
  punchSound.currentTime = 0;
  punchSound.play().catch((error) => {
    console.warn("Unable to play punch audio.", error);
  });
}

// Reports whether the player is moving horizontally on the ground.
function isPlayerWalking(horizontalInput) {
  return player.onGround && horizontalInput !== 0 && Math.abs(player.vx) > 0.15;
}

// Advances the player's walking animation.
function updateWalkAnimation(horizontalInput) {
  if (!isPlayerWalking(horizontalInput)) {
    player.walkFrame = 0;
    player.walkFrameTimer = 0;
    return;
  }

  player.walkFrameTimer += FIXED_TIMESTEP;
  if (player.walkFrameTimer >= PLAYER_WALK_FRAME_DURATION) {
    player.walkFrameTimer -= PLAYER_WALK_FRAME_DURATION;
    player.walkFrame = (player.walkFrame + 1) % PLAYER_WALK_FRAME_COUNT;
  }
}

// Updates footstep timing and spawn timing for dust particles.
function updateFootsteps(horizontalInput) {
  const isWalkingOnGround = isPlayerWalking(horizontalInput);

  if (!isWalkingOnGround) {
    player.footstepTimer = WALK_FOOTSTEP_FRAME_DURATION;
    return;
  }

  player.footstepTimer++;
  if (player.footstepTimer >= WALK_FOOTSTEP_FRAME_DURATION) {
    player.footstepTimer = 0;
    player.walkParticleStepCount++;
    if (!isPlayerOnPlatform(player) || player.walkParticleStepCount % 2 === 0) {
      spawnWalkParticle(player);
    }
    playNextFootstep();
  }
}

window.addEventListener("keydown", (event) => {
  if (
    !event.repeat &&
    ["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(event.code)
  ) {
    unlockFootstepAudio();
  }
});

// Checks whether two rectangular objects overlap.
function isTouchingPlayer(a, b) {
  return (
    a.x < b.x + b.width &&
    a.x + a.width >= b.x &&
    a.y <= b.y + b.height &&
    a.y + a.height >= b.y
  );
}

// Update movement and collisions.
// Updates player movement, platform collisions, attacks, and interactions.
function updatePlayer() {
  if (player.isAttacking) {
    player.attackFrameTimer += FIXED_TIMESTEP;
    if (player.attackFrameTimer >= PLAYER_ATTACK_FRAME_DURATION) {
      player.attackFrameTimer -= PLAYER_ATTACK_FRAME_DURATION;
      player.attackFrame++;

      if (player.attackFrame >= PLAYER_ATTACK_FRAME_COUNT) {
        player.isAttacking = false;
        player.attackFrame = 0;
        player.attackFrameTimer = 0;
      }
    }
  }

  // Ignore the platform while dropping through it.
  if (player.dropThroughPlatform && player.y >= player.dropThroughPlatform.y) {
    player.dropThroughPlatform = null;
  }

  if (player.dropThroughTimer > 0 && player.onGround) {
    const standingPlatform = platforms.find(
      (platform) =>
        platform.active &&
        Math.abs(player.y + player.height - platform.y) < 1 &&
        player.x + player.width > platform.x &&
        player.x < platform.x + platform.width,
    );
    if (standingPlatform) {
      player.dropThroughPlatform = standingPlatform;
      player.onGround = false;
      player.coyoteTimer = 0;
      player.dropThroughTimer = 0;
    }
  }
  player.dropThroughTimer = Math.max(
    0,
    player.dropThroughTimer - FIXED_TIMESTEP,
  );

  const wasGrounded = player.onGround;
  const previousBottom = player.y + player.height;
  const horizontalInput =
    Number(pressedKeys.has("KeyD") || pressedKeys.has("ArrowRight")) -
    Number(pressedKeys.has("KeyA") || pressedKeys.has("ArrowLeft"));
  if (horizontalInput !== 0) {
    player.facingDirection = Math.sign(horizontalInput);
  }

  player.vx += horizontalInput * player.ax;
  player.vy += player.gravity;
  player.vx *= player.horizontalFriction;
  player.vy *= player.friction;
  player.x += player.vx;
  player.y += player.vy;

  player.onGround = false;

  // Check for landings from above.
  if (player.vy >= 0) {
    const currentBottom = player.y + player.height;

    for (const platform of platforms) {
      if (!platform.active || platform === player.dropThroughPlatform) continue;

      const overlapsHorizontally =
        player.x + player.width > platform.x &&
        player.x < platform.x + platform.width;
      const crossesPlatformTop =
        previousBottom <= platform.y && currentBottom >= platform.y;

      if (crossesPlatformTop) {
        if (!overlapsHorizontally) {
          const leftEdgeDistance =
            player.x + player.width < platform.x
              ? platform.x - (player.x + player.width)
              : Infinity;
          const rightEdgeDistance =
            player.x > platform.x + platform.width
              ? player.x - (platform.x + platform.width)
              : Infinity;

          if (leftEdgeDistance <= player.cornerCorrectionDistance) {
            player.x = platform.x - player.width;
          } else if (rightEdgeDistance <= player.cornerCorrectionDistance) {
            player.x = platform.x + platform.width;
          }
        }

        const correctedOverlap =
          player.x + player.width > platform.x &&
          player.x < platform.x + platform.width;

        if (!correctedOverlap) continue;

        player.y = platform.y - player.height;
        player.vy = 0;
        player.onGround = true;
        break;
      }
    }
  }

  // Keep the player on the floor.
  if (player.y + player.height >= canvas.height) {
    player.y = canvas.height - player.height;
    player.vy = 0;
    player.onGround = true;
  }

  // Keep the player inside the canvas.
  if (player.x < 0) {
    player.x = 0;
    player.vx = 0;
  } else if (player.x + player.width > canvas.width) {
    player.x = canvas.width - player.width;
    player.vx = 0;
  }

  if (!wasGrounded && player.onGround) {
    spawnLandingBurst(player);
  }

  // Update coyote time.
  if (player.onGround) {
    player.coyoteTimer = player.coyoteDuration;
  } else if (wasGrounded) {
    player.coyoteTimer = player.coyoteDuration;
  } else {
    player.coyoteTimer = Math.max(0, player.coyoteTimer - FIXED_TIMESTEP);
  }

  updateFootsteps(horizontalInput);
  updateWalkAnimation(horizontalInput);

  // Apply a buffered jump.
  if (
    (player.onGround || player.coyoteTimer > 0) &&
    player.jumpBufferTimer > 0
  ) {
    player.vy = player.jumpVelocity;
    player.onGround = false;
    player.coyoteTimer = 0;
    player.jumpBufferTimer = 0;
  } else {
    player.jumpBufferTimer = Math.max(
      0,
      player.jumpBufferTimer - FIXED_TIMESTEP,
    );
  }

  checkTokenCollisions(player);

  // this is where the game will check for the win condition, if it is met and the plaeyer touches the door, it will redirect to the next level (right now it reloads html page)
  if (
    player.onGround == true &&
    isTouchingPlayer(player, door) &&
    tokenCount == 0
  ) {
    countCompletedLevels();
    startGame();
  }
}

console.log("Game loop script loaded.");

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
ctx.imageSmoothingEnabled = false;

const backgroundSources = [
  //"assets/backgrounds/background1.png",
  "assets/backgrounds/backgroun2.png",
  "assets/backgrounds/background3.png",
  "assets/backgrounds/background4.png",
];

const backgroundImages = backgroundSources.map((source) => {
  const image = new Image();
  image.onerror = () =>
    console.error(`Failed to load the game background image: ${source}`);
  image.src = source;
  return image;
});

let activeBackgroundImage = backgroundImages[0];

// Selects a loaded random background image.
function selectRandomBackground() {
  const randomIndex = Math.floor(Math.random() * backgroundImages.length);
  const selectedImage = backgroundImages[randomIndex];

  if (selectedImage.complete && selectedImage.naturalWidth !== 0) {
    activeBackgroundImage = selectedImage;
  }
}

const FIXED_TIMESTEP = 1000 / 60;
const MAX_FRAME_TIME = 50;

let previousFrameTime = null;
let accumulator = 0;
let isPaused = false;

// Draws and colours the active background.
function drawBackground() {
  if (
    !activeBackgroundImage.complete ||
    activeBackgroundImage.naturalWidth === 0
  )
    return;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    activeBackgroundImage,
    0,
    0,
    activeBackgroundImage.naturalWidth,
    activeBackgroundImage.naturalHeight,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  ctx.globalCompositeOperation = "multiply";
  ctx.fillStyle = platformColour;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = "rgba(255, 255, 255, 1)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

// Draws the scene.
function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  drawBackground();
  drawPlatforms(ctx, activeBackgroundImage === backgroundImages[1]);
  drawTokens(ctx);
  drawEnemies(ctx);
  drawDoor(ctx);
  if (tokenCount !== 0) {
    drawlock(ctx);
  }
  drawWalkParticles(ctx);

  const isAirborne = !player.onGround;
  const spriteX = Math.round(player.x - PLAYER_SPRITE_OFFSET_X);
  const spriteY = Math.round(
    player.y -
      PLAYER_SPRITE_OFFSET_Y +
      (isAirborne ? PLAYER_AIR_SPRITE_OFFSET_Y : 0),
  );
  const playerSpriteFrame = player.isAttacking
    ? (isAirborne ? PLAYER_AIR_ATTACK_FIRST_FRAME : PLAYER_ATTACK_FIRST_FRAME) +
      player.attackFrame
    : isAirborne
      ? PLAYER_JUMP_FRAME
      : PLAYER_WALK_FIRST_FRAME + player.walkFrame;

  ctx.save();
  if (player.facingDirection < 0) {
    ctx.translate(spriteX * 2 + PLAYER_SPRITE_FRAME_SIZE, 0);
    ctx.scale(-1, 1);
  }

  ctx.drawImage(
    player.image,
    playerSpriteFrame * PLAYER_SPRITE_FRAME_SIZE,
    0,
    PLAYER_SPRITE_FRAME_SIZE,
    PLAYER_SPRITE_FRAME_SIZE,
    spriteX,
    spriteY,
    PLAYER_SPRITE_FRAME_SIZE,
    PLAYER_SPRITE_FRAME_SIZE,
  );
  ctx.restore();
}

// Runs fixed-timestep updates and renders each frame.
function gameLoop(timestamp) {
  if (isPaused) {
    previousFrameTime = timestamp;
    accumulator = 0;
    requestAnimationFrame(gameLoop);
    return;
  }

  if (previousFrameTime === null) previousFrameTime = timestamp;

  const elapsed = Math.min(timestamp - previousFrameTime, MAX_FRAME_TIME);
  previousFrameTime = timestamp;
  accumulator += elapsed;

  while (accumulator >= FIXED_TIMESTEP) {
    updateEnemies();
    updatePlayer();
    updateWalkParticles();
    accumulator -= FIXED_TIMESTEP;
  }

  draw();
  requestAnimationFrame(gameLoop);
}

// counting completed levels and displaying it on the screen
const completedLevelsCounter = document.getElementById(
  "completedLevelsCounter",
);

let completedLevels = 0;

// Adds one to the completed-level counter.
function countCompletedLevels() {
  completedLevels++;
  completedLevelsCounter.textContent = `Completed Levels: ${completedLevels}`;
}

const tokenCounter = document.getElementById("tokenCounter");

// Updates the token counter text.
function countTokens() {
  tokenCounter.textContent = `${tokenCount}`;
}

// Starts a new level and resets the game state.
function startGame() {
  selectRandomBackground();
  clearParticles();
  randomizePlatforms();
  spawnEnemies();
  resetTokens();
  player.x = 0;
  player.y = canvas.height - player.height;
  player.onGround = true;
  platformColour = randomPlatformColour();
  document
    .getElementById("gameBody")
    .style.setProperty("--game-ui-color", "#fff");
  requestAnimationFrame(gameLoop);
}

window.addEventListener("load", () => {
  const requiredSprites = [
    playerSprite,
    enemySprite,
    doorSprite,
    lockSprite,
    tokenSprite,
    platformSprite,
  ];
  const failedSprite = requiredSprites.find(
    (sprite) => sprite.naturalWidth === 0,
  );
  if (failedSprite) {
    console.error(`Failed to load required game sprite: ${failedSprite.src}`);
    return;
  }

  startGame();
});

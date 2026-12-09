console.log("Platforms script loaded.");

const platformCanvas = document.getElementById("gameCanvas");

// Platform dimensions.
const PLATFORM_WIDTH = 52;
const PLATFORM_GAP = 40;
const PLATFORM_HEIGHT = 10;

const platformSprite = new Image();
platformSprite.src = "assets/sprites/platformSprite.png";
const platformSpriteBG3 = new Image();
platformSpriteBG3.onerror = () =>
  console.error("Failed to load the background 3 platform sprite.");
platformSpriteBG3.src = "assets/sprites/platformSpriteBG3.png";
let tintedPlatformSprite = null;
let tintedPlatformSpriteColour = null;
let tintedPlatformSpriteSource = null;

// Center the platform columns.
const leftPlatformX =
  (platformCanvas.width - (3 * PLATFORM_WIDTH + 2 * PLATFORM_GAP)) / 2;
const centerPlatformX = leftPlatformX + PLATFORM_WIDTH + PLATFORM_GAP;
const rightPlatformX = centerPlatformX + PLATFORM_WIDTH + PLATFORM_GAP;

const leftPlatforms = {
  leftPlatform1x: leftPlatformX,
  leftPlatform1y: platformCanvas.height - 50,
  leftPlatform1Width: PLATFORM_WIDTH,
  leftPlatform1Height: PLATFORM_HEIGHT,

  leftPlatform2x: leftPlatformX,
  leftPlatform2y: platformCanvas.height - 90,
  leftPlatform2Width: PLATFORM_WIDTH,
  leftPlatform2Height: PLATFORM_HEIGHT,

  leftPlatform3x: leftPlatformX,
  leftPlatform3y: platformCanvas.height - 130,
  leftPlatform3Width: PLATFORM_WIDTH,
  leftPlatform3Height: PLATFORM_HEIGHT,
};

const centerPlatforms = {
  centerPlatform1x: centerPlatformX,
  centerPlatform1y: platformCanvas.height - 50,
  centerPlatform1Width: PLATFORM_WIDTH,
  centerPlatform1Height: PLATFORM_HEIGHT,

  centerPlatform2x: centerPlatformX,
  centerPlatform2y: platformCanvas.height - 90,
  centerPlatform2Width: PLATFORM_WIDTH,
  centerPlatform2Height: PLATFORM_HEIGHT,

  centerPlatform3x: centerPlatformX,
  centerPlatform3y: platformCanvas.height - 130,
  centerPlatform3Width: PLATFORM_WIDTH,
  centerPlatform3Height: PLATFORM_HEIGHT,
};

const rightPlatforms = {
  rightPlatform1x: rightPlatformX,
  rightPlatform1y: platformCanvas.height - 50,
  rightPlatform1Width: PLATFORM_WIDTH,
  rightPlatform1Height: PLATFORM_HEIGHT,

  rightPlatform2x: rightPlatformX,
  rightPlatform2y: platformCanvas.height - 90,
  rightPlatform2Width: PLATFORM_WIDTH,
  rightPlatform2Height: PLATFORM_HEIGHT,

  rightPlatform3x: rightPlatformX,
  rightPlatform3y: platformCanvas.height - 130,
  rightPlatform3Width: PLATFORM_WIDTH,
  rightPlatform3Height: PLATFORM_HEIGHT,
};

// Platforms used for collision checks.
const platforms = [
  {
    x: leftPlatforms.leftPlatform1x,
    y: leftPlatforms.leftPlatform1y,
    width: leftPlatforms.leftPlatform1Width,
    height: leftPlatforms.leftPlatform1Height,
    active: true,
  },
  {
    x: leftPlatforms.leftPlatform2x,
    y: leftPlatforms.leftPlatform2y,
    width: leftPlatforms.leftPlatform2Width,
    height: leftPlatforms.leftPlatform2Height,
    active: true,
  },
  {
    x: leftPlatforms.leftPlatform3x,
    y: leftPlatforms.leftPlatform3y,
    width: leftPlatforms.leftPlatform3Width,
    height: leftPlatforms.leftPlatform3Height,
    active: true,
  },

  {
    x: centerPlatforms.centerPlatform1x,
    y: centerPlatforms.centerPlatform1y,
    width: centerPlatforms.centerPlatform1Width,
    height: centerPlatforms.centerPlatform1Height,
    active: true,
  },
  {
    x: centerPlatforms.centerPlatform2x,
    y: centerPlatforms.centerPlatform2y,
    width: centerPlatforms.centerPlatform2Width,
    height: centerPlatforms.centerPlatform2Height,
    active: true,
  },
  {
    x: centerPlatforms.centerPlatform3x,
    y: centerPlatforms.centerPlatform3y,
    width: centerPlatforms.centerPlatform3Width,
    height: centerPlatforms.centerPlatform3Height,
    active: true,
  },

  {
    x: rightPlatforms.rightPlatform1x,
    y: rightPlatforms.rightPlatform1y,
    width: rightPlatforms.rightPlatform1Width,
    height: rightPlatforms.rightPlatform1Height,
    active: true,
  },
  {
    x: rightPlatforms.rightPlatform2x,
    y: rightPlatforms.rightPlatform2y,
    width: rightPlatforms.rightPlatform2Width,
    height: rightPlatforms.rightPlatform2Height,
    active: true,
  },
  {
    x: rightPlatforms.rightPlatform3x,
    y: rightPlatforms.rightPlatform3y,
    width: rightPlatforms.rightPlatform3Width,
    height: rightPlatforms.rightPlatform3Height,
    active: true,
  },
];

// Layout order is bottom, center, top.
const PLATFORM_LAYOUTS = [
  [true, true, true],
  [true, false, false],
  [true, false, true],
  [true, true, false],
  [false, true, true],
  [false, true, false],
  [false, false, true],
];

// Each layout marks which levels are active in one column, from bottom to top.
// Start with the bottom platforms (reachable from the floor), then check whethereach active platform can be reached by jumping at most one column and level.
// Checks whether every active platform can be reached from the floor.
function arePlatformsReachable(layouts) {
  const activePlatforms = [];
  layouts.forEach((layout, column) => {
    layout.forEach((active, level) => {
      if (active) activePlatforms.push({ column, level });
    });
  });

  const reachable = new Set();
  const queue = [];
  activePlatforms.forEach((platform) => {
    if (platform.level === 0) {
      const key = `${platform.column},${platform.level}`;
      reachable.add(key);
      queue.push(platform);
    }
  });

  for (let index = 0; index < queue.length; index++) {
    const current = queue[index];
    activePlatforms.forEach((candidate) => {
      if (
        Math.abs(current.column - candidate.column) > 1 ||
        Math.abs(current.level - candidate.level) > 1
      )
        return;

      const key = `${candidate.column},${candidate.level}`;
      if (reachable.has(key)) return;
      reachable.add(key);
      queue.push(candidate);
    });
  }

  return reachable.size === activePlatforms.length;
}

const SAFE_PLATFORM_COMBINATIONS = [];
// Precompute every combination of column layouts so randomization can only choose arrangements where all active platforms are reachable.
// A safe platform needs to have a platform below it, a platform down and to the side of it, ground directly below it, or a platform next to it with one or more of the previous conditions satisfied.
for (const leftLayout of PLATFORM_LAYOUTS) {
  for (const centerLayout of PLATFORM_LAYOUTS) {
    for (const rightLayout of PLATFORM_LAYOUTS) {
      const combination = [leftLayout, centerLayout, rightLayout];
      if (arePlatformsReachable(combination)) {
        SAFE_PLATFORM_COMBINATIONS.push(combination);
      }
    }
  }
}

// Chooses and applies a reachable platform layout.
function randomizePlatforms() {
  // Choose one reachable arrangement at random, then apply its three column
  // layouts to the platform objects in bottom-to-top order.
  const combination =
    SAFE_PLATFORM_COMBINATIONS[
      Math.floor(Math.random() * SAFE_PLATFORM_COMBINATIONS.length)
    ];
  for (let groupStart = 0; groupStart < platforms.length; groupStart += 3) {
    const layout = combination[groupStart / 3];
    for (let level = 0; level < layout.length; level++) {
      platforms[groupStart + level].active = layout[level];
    }
  }
}

// Platform color.
let platformColour = "#555";

// Pick a random color.
// Creates a random HSL platform colour.
function randomPlatformColour() {
  const hue = Math.floor(Math.random() * 360);
  return `hsl(${hue}, 70%, 40%)`;
}

// Returns a cached platform sprite tinted with the current platform colour.
function getTintedPlatformSprite(sourceSprite) {
  if (
    tintedPlatformSprite &&
    tintedPlatformSpriteColour === platformColour &&
    tintedPlatformSpriteSource === sourceSprite
  ) {
    return tintedPlatformSprite;
  }

  const tintCanvas = document.createElement("canvas");
  tintCanvas.width = sourceSprite.naturalWidth;
  tintCanvas.height = sourceSprite.naturalHeight;

  const tintContext = tintCanvas.getContext("2d");
  if (!tintContext) {
    throw new Error("Unable to create a canvas context for tinting platforms.");
  }

  tintContext.drawImage(sourceSprite, 0, 0);
  tintContext.globalCompositeOperation = "multiply";
  tintContext.fillStyle = platformColour;
  tintContext.fillRect(0, 0, tintCanvas.width, tintCanvas.height);
  tintContext.globalCompositeOperation = "destination-in";
  tintContext.drawImage(sourceSprite, 0, 0);

  tintedPlatformSprite = tintCanvas;
  tintedPlatformSpriteColour = platformColour;
  tintedPlatformSpriteSource = sourceSprite;
  return tintedPlatformSprite;
}

// Draw all platforms.
// Draws all active platforms.
function drawPlatforms(ctx, useBackground3Sprite) {
  const sourceSprite = useBackground3Sprite
    ? platformSpriteBG3
    : platformSprite;
  if (!sourceSprite.complete || sourceSprite.naturalWidth === 0) return;

  const sprite = getTintedPlatformSprite(sourceSprite);
  ctx.imageSmoothingEnabled = false;
  for (const platform of platforms) {
    if (!platform.active) continue;
    ctx.drawImage(
      sprite,
      0,
      0,
      sprite.width,
      sprite.height,
      platform.x,
      platform.y,
      platform.width,
      platform.height,
    );
  }
}

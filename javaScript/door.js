console.log("Door script loaded.");

const doorSprite = new Image();
doorSprite.src = "assets/sprites/doorSprite.png";

const lockSprite = new Image();
lockSprite.src = "assets/sprites/lockSprite.png";

const door = {
  x: 0,
  y: 0,
  width: 16,
  height: 24,
};

let tintedDoorSprite = null;
let tintedDoorSpriteColour = null;

// Returns a cached door sprite tinted to match the platform colour.
function getTintedDoorSprite() {
  const tintColour = complementaryPlatformColour();
  if (tintedDoorSprite && tintedDoorSpriteColour === tintColour) {
    return tintedDoorSprite;
  }

  const tintCanvas = document.createElement("canvas");
  tintCanvas.width = doorSprite.naturalWidth;
  tintCanvas.height = doorSprite.naturalHeight;

  const tintContext = tintCanvas.getContext("2d");
  if (!tintContext) {
    throw new Error("Unable to create a canvas context for tinting the door.");
  }

  tintContext.drawImage(doorSprite, 0, 0);
  tintContext.globalCompositeOperation = "multiply";
  tintContext.fillStyle = tintColour;
  tintContext.fillRect(0, 0, tintCanvas.width, tintCanvas.height);
  tintContext.globalCompositeOperation = "destination-in";
  tintContext.drawImage(doorSprite, 0, 0);

  tintedDoorSprite = tintCanvas;
  tintedDoorSpriteColour = tintColour;
  return tintCanvas;
}

// Draws the door.
function drawDoor(ctx) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.drawImage(
    getTintedDoorSprite(),
    0,
    0,
    door.width,
    door.height,
    door.x,
    door.y,
    door.width,
    door.height,
  );
  ctx.restore();
}

// Draws the lock over the door.
function drawlock(ctx) {
  ctx.save();
  ctx.globalAlpha = 1;
  ctx.drawImage(lockSprite, door.x + 1, door.y + 1);
  ctx.restore();
}

const doorCanvas = document.getElementById("gameCanvas");
door.x = doorCanvas.width - door.width;
door.y = doorCanvas.height - door.height;

console.log("Input handler script loaded.");

// Track held keys.
const pressedKeys = new Set();
const pauseMenu = document.getElementById("pauseMenu");

// Handle key presses.
window.addEventListener("keydown", function (event) {
  if (event.code === "Escape" || event.code === "KeyP") {
    event.preventDefault();

    if (!document.getElementById("gameOverMenu").hidden) {
      return;
    }

    if (!event.repeat) {
      isPaused = !isPaused;
      pauseMenu.hidden = !isPaused;

      if (isPaused) {
        pressedKeys.clear();
      }
    }

    return;
  }

  if (
    ["KeyA", "KeyD", "KeyW", "ArrowLeft", "ArrowRight", "ArrowUp"].includes(
      event.code,
    )
  ) {
    event.preventDefault();
    if (!isPaused) {
      pressedKeys.add(event.code);
    }
  }

  if (event.code === "Space") {
    event.preventDefault();
    if (!isPaused && !event.repeat) {
      player.isAttacking = true;
      player.attackFrame = 0;
      player.attackFrameTimer = 0;
      playPunchSound();
      attackEnemy();
    }
  }

  if (event.code === "KeyS" || event.code === "ArrowDown") {
    event.preventDefault();
    if (!isPaused && !event.repeat) {
      player.dropThroughTimer = player.dropThroughDuration;
    }
  }

  if (
    !isPaused &&
    (event.code === "KeyW" || event.code === "ArrowUp") &&
    !event.repeat
  ) {
    player.jumpBufferTimer = player.jumpBufferDuration;
  }
});

// Clear released keys.
window.addEventListener("keyup", function (event) {
  pressedKeys.delete(event.code);
});

// Clear held keys when the window loses focus.
window.addEventListener("blur", function () {
  pressedKeys.clear();
});

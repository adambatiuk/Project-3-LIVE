console.log("Timer script loaded.");

const timerDisplay = document.getElementById("timer");
const timerChangesDisplay = document.getElementById("timerChanges");
const countdownDurationMs = 60 * 1000;
const gameOverMenu = document.getElementById("gameOverMenu");
const gameOverLevelCount = document.getElementById("gameOverLevelCount");

let countdownDeadline = Date.now() + countdownDurationMs;
let pauseStartedAt = null;

timerDisplay.setAttribute("role", "timer");
timerDisplay.setAttribute("aria-live", "polite");

// Formats seconds as a minutes-and-seconds timer value.
function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

// Adds seconds to the countdown and shows the change.
function addTime(seconds) {
  countdownDeadline += seconds * 1000;
  showTimeChange(seconds, "added");
  updateTimer();
}

// Removes seconds from the countdown and shows the change.
function removeTime(seconds) {
  countdownDeadline -= seconds * 1000;
  showTimeChange(seconds, "removed");
  updateTimer();
}

// Creates a temporary on-screen message for a timer change.
function showTimeChange(seconds, action) {
  const message = document.createElement("p");
  const sign = action === "added" ? "+" : "-";
  message.className = "timer-change-message";
  message.textContent = `${sign}${Math.abs(seconds)}`;
  message.classList.toggle("time-removed", action === "removed");
  timerChangesDisplay.append(message);
  timerChangesDisplay.hidden = false;

  window.setTimeout(function () {
    message.classList.add("fade-out");
    window.setTimeout(function () {
      message.remove();
      if (timerChangesDisplay.childElementCount === 0) {
        timerChangesDisplay.hidden = true;
      }
    }, 500);
  }, 1000);
}

// Updates the countdown while accounting for paused time.
function updateTimer() {
  if (isPaused) {
    if (pauseStartedAt === null) {
      pauseStartedAt = Date.now();
    }
    return;
  }

  if (pauseStartedAt !== null) {
    countdownDeadline += Date.now() - pauseStartedAt;
    pauseStartedAt = null;
  }

  const remainingSeconds = Math.max(
    0,
    Math.ceil((countdownDeadline - Date.now()) / 1000),
  );
  timerDisplay.textContent = formatTime(remainingSeconds);

  if (remainingSeconds === 0) {
    window.clearInterval(timerInterval);
    window.dispatchEvent(new CustomEvent("timerExpired"));
  }
}

timerDisplay.textContent = formatTime(60);
const timerInterval = window.setInterval(updateTimer, 250);

window.addEventListener("timerExpired", function () {
  isPaused = true;
  pressedKeys.clear();
  const completedLevels = document
    .getElementById("completedLevelsCounter")
    .textContent.match(/\d+/);
  const levelNumber = completedLevels ? Number(completedLevels[0]) : 1;

  gameOverLevelCount.textContent = `Completed Levels: ${Math.max(0, levelNumber)}`;
  gameOverMenu.hidden = false;
});

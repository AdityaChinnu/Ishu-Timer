const STORAGE_KEY = "ishu-cute-focus-timer";

const state = {
  durationSeconds: 25 * 60,
  remainingSeconds: 25 * 60,
  pointsPerCycle: 10,
  totalPoints: 0,
  completedCycles: 0,
  pagesCompleted: 0,
  questionsCompleted: 0,
  lastResultText: "No cycle completed yet. Rooting for her! 🫶",
  isRunning: false,
  mode: "focus",
  // The mode that is not showing keeps its length and time left here.
  otherMode: { durationSeconds: 5 * 60, remainingSeconds: 5 * 60 },
  intervalId: null,
  bundledAudioLibrary: Array.isArray(window.BUNDLED_AUDIO_LIBRARY) ? window.BUNDLED_AUDIO_LIBRARY : [],
  celebrationMediaLibrary: Array.isArray(window.BUNDLED_CELEBRATION_MEDIA) ? window.BUNDLED_CELEBRATION_MEDIA : [],
  silentMode: false,
  randomAudio: false,
  selectedBundledAudioPath: "",
  selectedBundledAudioName: "",
  lastPlayedAudioName: "",
  lastCelebrationMediaPath: "",
  lastCelebrationMediaName: "",
  pendingCycleResult: null,
  audio: null,
};

const focusMessages = {
  ready: "Ready for a lovely focused session? 🌸",
  running: "You got this, sweetheart — one tiny step at a time 💪💖",
  paused: "Paused for a moment. Deep breath, then back to it ✨",
  finished: "Time is up! Let the celebration audio do its magic 🎉",
};

const breakMessages = {
  ready: "Time for a little break? Stretch, sip some water 🍵",
  running: "Relax, love. You earned this break 🌿",
  paused: "Break paused. Take your time 🌸",
  finished: "Break's over! Ready for the next focus cycle? 💪",
};

const elements = {
  timerDisplay: document.getElementById("timerDisplay"),
  timerStateBadge: document.getElementById("timerStateBadge"),
  minutesInput: document.getElementById("minutesInput"),
  secondsInput: document.getElementById("secondsInput"),
  pointsInput: document.getElementById("pointsInput"),
  startPauseButton: document.getElementById("startPauseButton"),
  resetButton: document.getElementById("resetButton"),
  focusTab: document.getElementById("focusTab"),
  breakTab: document.getElementById("breakTab"),
  pointsField: document.getElementById("pointsField"),
  addFiveButton: document.getElementById("addFiveButton"),
  encouragementText: document.getElementById("encouragementText"),
  audioSelect: document.getElementById("audioSelect"),
  audioLibraryInfo: document.getElementById("audioLibraryInfo"),
  silentModeInput: document.getElementById("silentModeInput"),
  randomAudioInput: document.getElementById("randomAudioInput"),
  audioFileName: document.getElementById("audioFileName"),
  testAudioButton: document.getElementById("testAudioButton"),
  stopAudioButton: document.getElementById("stopAudioButton"),
  celebrationLibraryInfo: document.getElementById("celebrationLibraryInfo"),
  celebrationMediaText: document.getElementById("celebrationMediaText"),
  celebrationMediaContainer: document.getElementById("celebrationMediaContainer"),
  celebrationImage: document.getElementById("celebrationImage"),
  celebrationVideo: document.getElementById("celebrationVideo"),
  successQuestionView: document.getElementById("successQuestionView"),
  resultMediaView: document.getElementById("resultMediaView"),
  resultMediaTitle: document.getElementById("resultMediaTitle"),
  resultMediaCaption: document.getElementById("resultMediaCaption"),
  closeResultMediaButton: document.getElementById("closeResultMediaButton"),
  pointsValue: document.getElementById("pointsValue"),
  cyclesValue: document.getElementById("cyclesValue"),
  rewardValue: document.getElementById("rewardValue"),
  pagesValue: document.getElementById("pagesValue"),
  addPageButton: document.getElementById("addPageButton"),
  removePageButton: document.getElementById("removePageButton"),
  questionsValue: document.getElementById("questionsValue"),
  addQuestionButton: document.getElementById("addQuestionButton"),
  removeQuestionButton: document.getElementById("removeQuestionButton"),
  lastResultText: document.getElementById("lastResultText"),
  resetStatsButton: document.getElementById("resetStatsButton"),
  successModal: document.getElementById("successModal"),
  breakDoneModal: document.getElementById("breakDoneModal"),
  breakDoneButton: document.getElementById("breakDoneButton"),
  successYesButton: document.getElementById("successYesButton"),
  successNoButton: document.getElementById("successNoButton"),
};

function formatTime(totalSeconds) {
  const minutes = Math.floor(totalSeconds / 60)
    .toString()
    .padStart(2, "0");
  const seconds = (totalSeconds % 60).toString().padStart(2, "0");
  return `${minutes}:${seconds}`;
}

function clampNumber(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return;
    }

    const parsed = JSON.parse(raw);
    const minutes = clampNumber(Number(parsed.minutes) || 25, 0, 180);
    const seconds = clampNumber(Number(parsed.seconds) || 0, 0, 59);

    state.durationSeconds = minutes * 60 + seconds;
    state.remainingSeconds = state.durationSeconds;

    if (parsed.breakMinutes !== undefined) {
      const breakMinutes = clampNumber(Number(parsed.breakMinutes) || 0, 0, 180);
      const breakSeconds = clampNumber(Number(parsed.breakSeconds) || 0, 0, 59);
      const breakDuration = breakMinutes * 60 + breakSeconds || 5 * 60;
      state.otherMode = { durationSeconds: breakDuration, remainingSeconds: breakDuration };
    }
    state.pointsPerCycle = clampNumber(Number(parsed.pointsPerCycle) || 10, 1, 1000);
    state.totalPoints = Math.max(Number(parsed.totalPoints) || 0, 0);
    state.completedCycles = Math.max(Number(parsed.completedCycles) || 0, 0);
    state.pagesCompleted = Math.max(Number(parsed.pagesCompleted) || 0, 0);
    state.questionsCompleted = Math.max(Number(parsed.questionsCompleted) || 0, 0);
    state.lastResultText = parsed.lastResultText || state.lastResultText;
    state.silentMode = Boolean(parsed.silentMode);
    state.randomAudio = Boolean(parsed.randomAudio);
    state.selectedBundledAudioPath = parsed.selectedBundledAudioPath || "";
  } catch (error) {
    console.warn("Could not load saved timer state.", error);
  }
}

function getModeDurations() {
  return state.mode === "focus"
    ? { focus: state.durationSeconds, break: state.otherMode.durationSeconds }
    : { focus: state.otherMode.durationSeconds, break: state.durationSeconds };
}

function saveState() {
  const durations = getModeDurations();
  const minutes = Math.floor(durations.focus / 60);
  const seconds = durations.focus % 60;

  const serializableState = {
    minutes,
    seconds,
    breakMinutes: Math.floor(durations.break / 60),
    breakSeconds: durations.break % 60,
    pointsPerCycle: state.pointsPerCycle,
    totalPoints: state.totalPoints,
    completedCycles: state.completedCycles,
    pagesCompleted: state.pagesCompleted,
    questionsCompleted: state.questionsCompleted,
    lastResultText: state.lastResultText,
    silentMode: state.silentMode,
    randomAudio: state.randomAudio,
    selectedBundledAudioPath: state.selectedBundledAudioPath,
  };

  localStorage.setItem(STORAGE_KEY, JSON.stringify(serializableState));
}

function syncInputsFromState() {
  elements.minutesInput.value = Math.floor(state.durationSeconds / 60);
  elements.secondsInput.value = state.durationSeconds % 60;
  elements.pointsInput.value = state.pointsPerCycle;
  elements.silentModeInput.checked = state.silentMode;
  elements.randomAudioInput.checked = state.randomAudio;
}

function getBundledAudioByPath(path) {
  return state.bundledAudioLibrary.find((item) => item.path === path) || null;
}

function getRandomCelebrationMedia(resultType) {
  const filteredByResult = state.celebrationMediaLibrary.filter((item) => item.result === resultType);

  if (filteredByResult.length === 0) {
    return null;
  }

  if (filteredByResult.length === 1) {
    return filteredByResult[0];
  }

  const filteredLibrary = filteredByResult.filter(
    (item) => item.path !== state.lastCelebrationMediaPath,
  );
  const pool = filteredLibrary.length > 0 ? filteredLibrary : filteredByResult;
  const randomIndex = Math.floor(Math.random() * pool.length);
  return pool[randomIndex];
}

function ensureSelectedBundledAudio() {
  if (state.bundledAudioLibrary.length === 0) {
    state.selectedBundledAudioPath = "";
    state.selectedBundledAudioName = "";
    return;
  }

  const existingSelection = getBundledAudioByPath(state.selectedBundledAudioPath);
  if (existingSelection) {
    state.selectedBundledAudioName = existingSelection.name;
    return;
  }

  state.selectedBundledAudioPath = state.bundledAudioLibrary[0].path;
  state.selectedBundledAudioName = state.bundledAudioLibrary[0].name;
}

function populateAudioSelect() {
  elements.audioSelect.innerHTML = "";

  if (state.bundledAudioLibrary.length === 0) {
    const option = document.createElement("option");
    option.value = "";
    option.textContent = "No audio files found";
    elements.audioSelect.append(option);
    elements.audioSelect.disabled = true;
    return;
  }

  elements.audioSelect.disabled = false;

  state.bundledAudioLibrary.forEach((audioItem) => {
    const option = document.createElement("option");
    option.value = audioItem.path;
    option.textContent = audioItem.name;
    elements.audioSelect.append(option);
  });

  ensureSelectedBundledAudio();
  elements.audioSelect.value = state.selectedBundledAudioPath;
}

function updateStatsUI() {
  elements.pointsValue.textContent = state.totalPoints;
  elements.cyclesValue.textContent = state.completedCycles;
  elements.rewardValue.textContent = `${state.pointsPerCycle} pts`;
  elements.pagesValue.textContent = state.pagesCompleted;
  elements.questionsValue.textContent = state.questionsCompleted;
  elements.lastResultText.textContent = state.lastResultText;
}

function updateTimerUI() {
  const encouragementMessages = state.mode === "break" ? breakMessages : focusMessages;
  elements.timerDisplay.textContent = formatTime(state.remainingSeconds);
  elements.startPauseButton.textContent = state.isRunning ? "Pause" : "Start";

  if (state.isRunning) {
    elements.timerStateBadge.textContent = "Running";
    elements.encouragementText.textContent = encouragementMessages.running;
  } else if (state.remainingSeconds === 0) {
    elements.timerStateBadge.textContent = "Finished";
    elements.encouragementText.textContent = encouragementMessages.finished;
  } else if (state.remainingSeconds !== state.durationSeconds) {
    elements.timerStateBadge.textContent = "Paused";
    elements.encouragementText.textContent = encouragementMessages.paused;
  } else {
    elements.timerStateBadge.textContent = "Ready";
    elements.encouragementText.textContent = encouragementMessages.ready;
  }
}

function updateAudioUI() {
  const bundledCount = state.bundledAudioLibrary.length;
  if (bundledCount > 0) {
    elements.audioLibraryInfo.textContent = `${bundledCount} bundled audio clip${bundledCount === 1 ? "" : "s"} loaded from assets/audio 💿`;
  } else {
    elements.audioLibraryInfo.textContent = "No bundled audio clips found yet. Add some to assets/audio and refresh the manifest.";
  }

  if (state.silentMode) {
    elements.audioFileName.textContent = "Silent mode is ON. The timer will finish quietly 🤍";
  } else if (state.randomAudio) {
    elements.audioFileName.textContent = state.lastPlayedAudioName
      ? `Random mode is ON 🔀 Last played: ${state.lastPlayedAudioName}`
      : "Random mode is ON 🔀 A surprise audio plays after every cycle.";
  } else if (state.selectedBundledAudioName) {
    elements.audioFileName.textContent = `Selected looping audio: ${state.selectedBundledAudioName}`;
  } else if (state.lastPlayedAudioName) {
    elements.audioFileName.textContent = `Last played audio: ${state.lastPlayedAudioName}`;
  } else {
    elements.audioFileName.textContent = "Select an audio to preview and loop when the timer ends.";
  }
}

function updateCelebrationMediaUI() {
  const mediaCount = state.celebrationMediaLibrary.length;

  if (mediaCount > 0) {
    const yesCount = state.celebrationMediaLibrary.filter((item) => item.result === "yes").length;
    const noCount = state.celebrationMediaLibrary.filter((item) => item.result === "no").length;
    elements.celebrationLibraryInfo.textContent = `${mediaCount} total result media file${mediaCount === 1 ? "" : "s"} loaded (${yesCount} Yes, ${noCount} No) 🎞️`;
  } else {
    elements.celebrationLibraryInfo.textContent = "No result image/video found yet. Add some to assets/celebration-media/Yes or assets/celebration-media/No and refresh manifests.";
  }

  if (state.lastCelebrationMediaName) {
    elements.celebrationMediaText.innerHTML = `Last completion visual shown: <strong>${state.lastCelebrationMediaName}</strong>`;
  } else {
    elements.celebrationMediaText.innerHTML = "After choosing <strong>Yes</strong> or <strong>No</strong>, the app will show a random image or short video from <strong>assets/celebration-media/Yes</strong> or <strong>assets/celebration-media/No</strong>.";
  }
}

function hideCelebrationMedia() {
  elements.celebrationMediaContainer.classList.add("hidden");
  elements.celebrationMediaContainer.setAttribute("aria-hidden", "true");
  elements.celebrationImage.classList.add("hidden");
  elements.celebrationImage.removeAttribute("src");
  elements.celebrationVideo.pause();
  elements.celebrationVideo.classList.add("hidden");
  elements.celebrationVideo.removeAttribute("src");
  elements.celebrationVideo.load();
}

function showQuestionView() {
  elements.successQuestionView.classList.remove("hidden");
  elements.resultMediaView.classList.add("hidden");
  elements.resultMediaView.setAttribute("aria-hidden", "true");
}

function showResultMediaView() {
  elements.successQuestionView.classList.add("hidden");
  elements.resultMediaView.classList.remove("hidden");
  elements.resultMediaView.setAttribute("aria-hidden", "false");
}

function renderCelebrationMedia(resultType) {
  hideCelebrationMedia();
  const selectedMedia = getRandomCelebrationMedia(resultType);

  if (!selectedMedia) {
    elements.resultMediaTitle.textContent = resultType === "yes" ? "Yay, love! 💖" : "It’s okay, sweetheart 🌷";
    elements.resultMediaCaption.textContent = resultType === "yes"
      ? "No Yes-media found yet, but the points were still updated beautifully."
      : "No No-media found yet, but tomorrow is another lovely chance.";
    updateCelebrationMediaUI();
    showResultMediaView();
    return;
  }

  state.lastCelebrationMediaPath = selectedMedia.path;
  state.lastCelebrationMediaName = selectedMedia.name;
  updateCelebrationMediaUI();
  elements.resultMediaTitle.textContent = resultType === "yes" ? "Yay, love! 💖" : "It’s okay, sweetheart 🌷";
  elements.resultMediaCaption.textContent = `Showing: ${selectedMedia.name}`;
  showResultMediaView();

  const mediaPath = encodeURI(selectedMedia.path);
  elements.celebrationMediaContainer.classList.remove("hidden");
  elements.celebrationMediaContainer.setAttribute("aria-hidden", "false");

  if (selectedMedia.type === "video") {
    elements.celebrationVideo.src = mediaPath;
    elements.celebrationVideo.classList.remove("hidden");
    elements.celebrationVideo.play().catch((error) => {
      console.warn("Celebration video could not autoplay.", error);
    });
    return;
  }

  elements.celebrationImage.src = mediaPath;
  elements.celebrationImage.classList.remove("hidden");
}

function defaultDuration() {
  return state.mode === "break" ? 5 * 60 : 25 * 60;
}

function getConfiguredDuration() {
  const minutes = clampNumber(Number(elements.minutesInput.value) || 0, 0, 180);
  const seconds = clampNumber(Number(elements.secondsInput.value) || 0, 0, 59);
  return minutes * 60 + seconds;
}

function applyConfiguredDuration() {
  const configuredDuration = getConfiguredDuration();
  state.durationSeconds = configuredDuration > 0 ? configuredDuration : defaultDuration();
  state.remainingSeconds = state.durationSeconds;
  syncInputsFromState();
  saveState();
  updateTimerUI();
}

function updatePointsPerCycle() {
  state.pointsPerCycle = clampNumber(Number(elements.pointsInput.value) || 10, 1, 1000);
  elements.pointsInput.value = state.pointsPerCycle;
  saveState();
  updateStatsUI();
}

// The countdown is worked out from a fixed end time (state.endsAt), not by
// subtracting 1 each tick. Browsers slow timers down in background tabs, so a
// counter would fall behind; the end time keeps it correct whenever it runs.
// Ticks come from a small Web Worker, which browsers slow down far less.
let tickWorker = null;

function startTicking(onTick) {
  try {
    if (!tickWorker) {
      const code = "let id=null;onmessage=e=>{clearInterval(id);if(e.data==='start')id=setInterval(()=>postMessage('tick'),250);};";
      tickWorker = new Worker(URL.createObjectURL(new Blob([code], { type: "text/javascript" })));
    }
    tickWorker.onmessage = onTick;
    tickWorker.postMessage("start");
    state.intervalId = "worker";
  } catch {
    state.intervalId = window.setInterval(onTick, 250);
  }
}

function stopTicking() {
  if (state.intervalId === "worker") {
    tickWorker.postMessage("stop");
  } else if (state.intervalId) {
    clearInterval(state.intervalId);
  }
  state.intervalId = null;
}

function syncRemainingFromClock() {
  if (state.isRunning && state.endsAt) {
    state.remainingSeconds = Math.max(0, Math.ceil((state.endsAt - Date.now()) / 1000));
  }
}

function timerTick() {
  const before = state.remainingSeconds;
  syncRemainingFromClock();
  if (state.remainingSeconds !== before) {
    updateTimerUI();
  }
  if (state.isRunning && state.remainingSeconds <= 0) {
    state.remainingSeconds = 0;
    onTimerFinished();
  }
}

function stopTimer() {
  syncRemainingFromClock();
  stopTicking();
  state.isRunning = false;
  state.endsAt = null;
  updateTimerUI();
}

function showSuccessModal() {
  state.pendingCycleResult = null;
  showQuestionView();
  hideCelebrationMedia();
  elements.successModal.classList.remove("hidden");
  elements.successModal.setAttribute("aria-hidden", "false");
}

function hideSuccessModal() {
  hideCelebrationMedia();
  state.pendingCycleResult = null;
  elements.successModal.classList.add("hidden");
  elements.successModal.setAttribute("aria-hidden", "true");
}

function resetAfterCompletion() {
  state.remainingSeconds = state.durationSeconds;
  updateTimerUI();
}

// Browsers only let a page play sound by itself (e.g. when the timer ends
// while the tab is in the background) after it has played something during a
// click or key press. So on the first click we "unlock" audio: start the audio
// player silently, pause it, and start the chime's sound engine.
let sharedAudioContext = null;
let audioUnlocked = false;

function getAudioContext() {
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) {
    return null;
  }
  if (!sharedAudioContext) {
    sharedAudioContext = new AudioContextClass();
  }
  if (sharedAudioContext.state === "suspended") {
    sharedAudioContext.resume().catch(() => {});
  }
  return sharedAudioContext;
}

function unlockAudio() {
  getAudioContext();
  if (audioUnlocked) {
    return;
  }
  if (!state.audio) {
    state.audio = new Audio();
  }
  const audio = state.audio;
  if (audio.loop || !audio.paused) {
    audioUnlocked = true; // already playing something real
    return;
  }
  ensureSelectedBundledAudio();
  const selected = getBundledAudioByPath(state.selectedBundledAudioPath);
  if (!selected) {
    return;
  }
  audio.src = encodeURI(selected.path); // also preloads the clip
  audio.muted = true;
  audio.play()
    .then(() => {
      audioUnlocked = true;
      if (audio.muted) {
        // Still the silent warm-up (real playback unmutes first): stop it.
        audio.pause();
        audio.currentTime = 0;
      }
    })
    .catch(() => {})
    .finally(() => {
      audio.muted = false;
    });
}

function playFallbackChime() {
  const audioContext = getAudioContext();
  if (!audioContext) {
    return;
  }

  const notes = [523.25, 659.25, 783.99];

  notes.forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const gainNode = audioContext.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = frequency;
    oscillator.connect(gainNode);
    gainNode.connect(audioContext.destination);
    const startTime = audioContext.currentTime + index * 0.18;
    gainNode.gain.setValueAtTime(0.0001, startTime);
    gainNode.gain.exponentialRampToValueAtTime(0.25, startTime + 0.02);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, startTime + 0.25);
    oscillator.start(startTime);
    oscillator.stop(startTime + 0.3);
  });
}

function stopCurrentAudio() {
  if (state.audio) {
    state.audio.loop = false;
    state.audio.pause();
    state.audio.currentTime = 0;
  }
}

async function playSelectedAudio(loopPlayback = false) {
  stopCurrentAudio();

  if (state.silentMode) {
    state.lastPlayedAudioName = "Silent mode";
    updateAudioUI();
    return;
  }

  ensureSelectedBundledAudio();
  const selectedAudio = getBundledAudioByPath(state.selectedBundledAudioPath);
  const playbackUrl = selectedAudio ? encodeURI(selectedAudio.path) : "";
  const playbackName = selectedAudio ? selectedAudio.name : "";

  if (!playbackUrl) {
    state.lastPlayedAudioName = "Fallback chime";
    updateAudioUI();
    playFallbackChime();
    return;
  }

  try {
    if (!state.audio) {
      state.audio = new Audio();
    }
    state.audio.src = playbackUrl;
    state.audio.muted = false;
    state.audio.loop = loopPlayback;
    state.audio.currentTime = 0;
    await state.audio.play();
    state.lastPlayedAudioName = playbackName || "Bundled audio";
    updateAudioUI();
  } catch (error) {
    console.warn("Selected audio could not be played, falling back to chime.", error);
    state.lastPlayedAudioName = "Fallback chime";
    updateAudioUI();
    playFallbackChime();
  }
}

function onTimerFinished() {
  stopTimer();
  updateTimerUI();

  if (state.randomAudio && !state.silentMode) {
    pickRandomAudio();
  }

  if (state.mode === "break") {
    // Breaks earn no points. The audio loops until she acknowledges the
    // break is over; only then does the app go back to the Focus tab.
    playSelectedAudio(true);
    state.remainingSeconds = state.durationSeconds;
    updateTimerUI();
    elements.encouragementText.textContent = breakMessages.finished;
    elements.breakDoneModal.classList.remove("hidden");
    elements.breakDoneModal.setAttribute("aria-hidden", "false");
    return;
  }

  playSelectedAudio(true);
  showSuccessModal();
}

function switchMode(newMode) {
  if (newMode === state.mode) {
    return;
  }

  stopTimer();
  const current = { durationSeconds: state.durationSeconds, remainingSeconds: state.remainingSeconds };
  state.durationSeconds = state.otherMode.durationSeconds;
  state.remainingSeconds = state.otherMode.remainingSeconds;
  state.otherMode = current;
  state.mode = newMode;

  const isBreak = newMode === "break";
  elements.focusTab.classList.toggle("active", !isBreak);
  elements.breakTab.classList.toggle("active", isBreak);
  elements.focusTab.setAttribute("aria-selected", String(!isBreak));
  elements.breakTab.setAttribute("aria-selected", String(isBreak));
  elements.pointsField.classList.toggle("is-hidden", isBreak);
  document.body.classList.toggle("break-mode", isBreak);

  syncInputsFromState();
  updateTimerUI();
}

function startTimer() {
  if (state.isRunning) {
    return;
  }

  if (state.remainingSeconds <= 0) {
    state.remainingSeconds = state.durationSeconds;
  }

  state.isRunning = true;
  state.endsAt = Date.now() + state.remainingSeconds * 1000;
  updateTimerUI();
  startTicking(timerTick);
}

function toggleTimer() {
  if (state.isRunning) {
    stopTimer();
    return;
  }

  const configuredDuration = getConfiguredDuration();
  if (configuredDuration !== state.durationSeconds && state.remainingSeconds === state.durationSeconds) {
    applyConfiguredDuration();
  }

  if (state.durationSeconds <= 0) {
    state.durationSeconds = defaultDuration();
    state.remainingSeconds = state.durationSeconds;
    syncInputsFromState();
  }

  updatePointsPerCycle();
  startTimer();
}

const ADD_TIME_SECONDS = 5 * 60;
const MAX_DURATION_SECONDS = 180 * 60;

// Adds 5 minutes. Before a cycle starts it raises the configured length;
// during a running or paused cycle it extends only this cycle, so the next
// cycle goes back to the normal length.
function addFiveMinutes() {
  const cycleNotStarted = !state.isRunning && state.remainingSeconds === state.durationSeconds;

  if (cycleNotStarted) {
    state.durationSeconds = Math.min(getConfiguredDuration() + ADD_TIME_SECONDS, MAX_DURATION_SECONDS);
    state.remainingSeconds = state.durationSeconds;
    syncInputsFromState();
    saveState();
  } else if (state.remainingSeconds > 0) {
    syncRemainingFromClock();
    state.remainingSeconds = Math.min(state.remainingSeconds + ADD_TIME_SECONDS, MAX_DURATION_SECONDS);
    if (state.isRunning) {
      state.endsAt = Date.now() + state.remainingSeconds * 1000;
    }
  } else {
    return; // cycle already finished; the Yes/No question is showing
  }

  updateTimerUI();
}

function resetTimer() {
  stopTimer();
  stopCurrentAudio();
  applyConfiguredDuration();
}

function handleAudioSelection(event) {
  state.selectedBundledAudioPath = event.target.value;
  const selectedAudio = getBundledAudioByPath(state.selectedBundledAudioPath);
  state.selectedBundledAudioName = selectedAudio ? selectedAudio.name : "";
  saveState();
  updateAudioUI();
}

function stopAudioPlayback() {
  stopCurrentAudio();
  updateAudioUI();
}

function acknowledgeBreakEnd() {
  stopAudioPlayback();
  elements.breakDoneModal.classList.add("hidden");
  elements.breakDoneModal.setAttribute("aria-hidden", "true");
  switchMode("focus");
  elements.encouragementText.textContent = breakMessages.finished;
}

function closeResultMedia() {
  hideSuccessModal();
  resetAfterCompletion();
}

function handleRandomAudioChange(event) {
  state.randomAudio = event.target.checked;
  saveState();
  updateAudioUI();
}

// Picks a random audio for this cycle, avoiding the one that played last time.
function pickRandomAudio() {
  const library = state.bundledAudioLibrary;
  if (library.length === 0) {
    return;
  }
  const choices = library.length > 1
    ? library.filter((item) => item.path !== state.selectedBundledAudioPath)
    : library;
  const pick = choices[Math.floor(Math.random() * choices.length)];
  state.selectedBundledAudioPath = pick.path;
  state.selectedBundledAudioName = pick.name;
  elements.audioSelect.value = pick.path;
  saveState();
}

function handleSilentModeChange(event) {
  state.silentMode = event.target.checked;
  saveState();
  updateAudioUI();
}

function completeCycleSucceeded() {
  stopAudioPlayback();
  state.totalPoints += state.pointsPerCycle;
  state.completedCycles += 1;
  state.lastResultText = `Completed at ${new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })} — earned ${state.pointsPerCycle} sweet points 💖`;
  saveState();
  updateStatsUI();
  renderCelebrationMedia("yes");
}

function completeCycleFailed() {
  stopAudioPlayback();
  state.lastResultText = `Timer ended at ${new Date().toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  })}, but no points were added this time 🌷`;
  saveState();
  updateStatsUI();
  renderCelebrationMedia("no");
}

function resetStats() {
  state.totalPoints = 0;
  state.completedCycles = 0;
  state.pagesCompleted = 0;
  state.questionsCompleted = 0;
  state.lastResultText = "Stats reset. Fresh start, same cuteness 💞";
  saveState();
  updateStatsUI();
}

function addPage() {
  state.pagesCompleted += 1;
  saveState();
  updateStatsUI();
}

function removePage() {
  state.pagesCompleted = Math.max(0, state.pagesCompleted - 1);
  saveState();
  updateStatsUI();
}

function addQuestion() {
  state.questionsCompleted += 1;
  saveState();
  updateStatsUI();
}

function removeQuestion() {
  state.questionsCompleted = Math.max(0, state.questionsCompleted - 1);
  saveState();
  updateStatsUI();
}

function bindEvents() {
  elements.startPauseButton.addEventListener("click", toggleTimer);
  elements.resetButton.addEventListener("click", resetTimer);
  // Any click or key press on the page unlocks sound for later (see unlockAudio).
  document.addEventListener("pointerdown", unlockAudio, { capture: true });
  document.addEventListener("keydown", unlockAudio, { capture: true });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && state.isRunning) {
      timerTick();
    }
  });
  elements.focusTab.addEventListener("click", () => switchMode("focus"));
  elements.breakTab.addEventListener("click", () => switchMode("break"));
  elements.addFiveButton.addEventListener("click", addFiveMinutes);
  elements.minutesInput.addEventListener("change", applyConfiguredDuration);
  elements.secondsInput.addEventListener("change", applyConfiguredDuration);
  elements.pointsInput.addEventListener("change", updatePointsPerCycle);
  elements.silentModeInput.addEventListener("change", handleSilentModeChange);
  elements.randomAudioInput.addEventListener("change", handleRandomAudioChange);
  elements.audioSelect.addEventListener("change", handleAudioSelection);
  elements.testAudioButton.addEventListener("click", () => playSelectedAudio(false));
  elements.stopAudioButton.addEventListener("click", stopAudioPlayback);
  elements.successYesButton.addEventListener("click", completeCycleSucceeded);
  elements.successNoButton.addEventListener("click", completeCycleFailed);
  elements.closeResultMediaButton.addEventListener("click", closeResultMedia);
  elements.addPageButton.addEventListener("click", addPage);
  elements.removePageButton.addEventListener("click", removePage);
  elements.addQuestionButton.addEventListener("click", addQuestion);
  elements.removeQuestionButton.addEventListener("click", removeQuestion);
  elements.resetStatsButton.addEventListener("click", resetStats);

  elements.breakDoneButton.addEventListener("click", acknowledgeBreakEnd);

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !elements.breakDoneModal.classList.contains("hidden")) {
      acknowledgeBreakEnd();
      return;
    }
    if (event.key === "Escape" && !elements.successModal.classList.contains("hidden")) {
      if (!elements.resultMediaView.classList.contains("hidden")) {
        closeResultMedia();
      } else {
        completeCycleFailed();
      }
    }
  });
}

function init() {
  loadState();
  ensureSelectedBundledAudio();
  populateAudioSelect();
  syncInputsFromState();
  updateTimerUI();
  updateStatsUI();
  updateAudioUI();
  updateCelebrationMediaUI();
  bindEvents();
}

init();
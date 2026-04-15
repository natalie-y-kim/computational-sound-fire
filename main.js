let audioCtx = null;

// base layers
let noiseSource = null;
let hissSource = null;
let masterGain = null;
let hissGain = null;

// crackle scheduler
let crackleTimer = null;

const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const statusText = document.getElementById("status");

function createWhiteNoise(audioCtx) {
  const bufferSize = 2 * audioCtx.sampleRate;
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = audioCtx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  return source;
}

// very short noise burst for crackle
function triggerCrackle() {
  if (!audioCtx) return;

  const duration = 0.008 + Math.random() * 0.03; 
  const bufferSize = Math.floor(audioCtx.sampleRate * duration);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = audioCtx.createBufferSource();
  source.buffer = buffer;

  const bandpass = audioCtx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = Math.random() * 1000; // random crackle tone
  bandpass.Q.value = 0.5 + Math.random() * 0.8; // random Q for variation

  const gainNode = audioCtx.createGain();

  const now = audioCtx.currentTime;
  gainNode.gain.setValueAtTime(0, now);
  gainNode.gain.linearRampToValueAtTime(0.18, now + 0.001);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(bandpass);
  bandpass.connect(gainNode);
  gainNode.connect(audioCtx.destination);

  source.start(now);
  source.stop(now + duration + 0.01);
}

function scheduleCrackles() {
  if (!audioCtx) return;

  triggerCrackle();

  const nextTime = 80 + Math.random() * 250; // milliseconds
  crackleTimer = setTimeout(scheduleCrackles, nextTime);
}

function startFire() {
  if (audioCtx) return;

  audioCtx = new (window.AudioContext || window.webkitAudioContext)();

  // -------------------------
  // LAPPING LAYER
  // -------------------------
  noiseSource = createWhiteNoise(audioCtx);

  const lowpass = audioCtx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 500;

  const bandpass = audioCtx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = 180;
  bandpass.Q.value = 1.8;

  const highpass = audioCtx.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 40;

  masterGain = audioCtx.createGain();
  masterGain.gain.value = 0.15;

  noiseSource.connect(lowpass);
  lowpass.connect(bandpass);
  bandpass.connect(highpass);
  highpass.connect(masterGain);
  masterGain.connect(audioCtx.destination);

  // -------------------------
  // HISSING LAYER
  // -------------------------
  hissSource = createWhiteNoise(audioCtx);

  const hissHighpass = audioCtx.createBiquadFilter();
  hissHighpass.type = "highpass";
  hissHighpass.frequency.value = 400;

  const hissBandpass = audioCtx.createBiquadFilter();
  hissBandpass.type = "bandpass";
  hissBandpass.frequency.value = 500;
  hissBandpass.Q.value = 1.7;

  hissGain = audioCtx.createGain();
  hissGain.gain.value = 0.009;

  hissSource.connect(hissHighpass);
  hissHighpass.connect(hissBandpass);
  hissBandpass.connect(hissGain);
  hissGain.connect(audioCtx.destination);

  // -------------------------
  // START
  // -------------------------
  noiseSource.start();
  hissSource.start();
  scheduleCrackles();

  statusText.textContent = "Status: fire running";
  console.log("Fire started");
}

function stopFire() {
  if (crackleTimer) {
    clearTimeout(crackleTimer);
    crackleTimer = null;
  }

  if (noiseSource) {
    noiseSource.stop();
    noiseSource.disconnect();
    noiseSource = null;
  }

  if (hissSource) {
    hissSource.stop();
    hissSource.disconnect();
    hissSource = null;
  }

  if (masterGain) {
    masterGain.disconnect();
    masterGain = null;
  }

  if (hissGain) {
    hissGain.disconnect();
    hissGain = null;
  }

  if (audioCtx) {
    audioCtx.close();
    audioCtx = null;
  }

  statusText.textContent = "Status: stopped";
  console.log("Audio stopped");
}

startBtn.addEventListener("click", startFire);
stopBtn.addEventListener("click", stopFire);
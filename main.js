let fireAudioCtx = null;
let brookAudioCtx = null;

// base layers
let noiseSource = null;
let hissSource = null;
let masterGain = null;
let hissGain = null;

// brook layers
let brookBrown1 = null;
let brookBrown2 = null;
let brookOffset = null;
let brookOutGain = null;

// crackle scheduler
let crackleTimer = null;

const brookStartBtn = document.getElementById("brookStartBtn");
const brookStopBtn = document.getElementById("brookStopBtn");
const brookStatusText = document.getElementById("brookStatus");
const fireStartBtn = document.getElementById("fireStartBtn");
const fireStopBtn = document.getElementById("fireStopBtn");
const fireStatusText = document.getElementById("fireStatus");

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

function createBrownNoise(audioCtx) {
  const bufferSize = 10 * audioCtx.sampleRate;
  const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const output = noiseBuffer.getChannelData(0);

  let lastOut = 0;
  for (let i = 0; i < bufferSize; i++) {
    const brown = Math.random() * 2 - 1;
    output[i] = (lastOut + 0.02 * brown) / 1.02;
    lastOut = output[i];
    output[i] *= 3.5;
  }

  const source = audioCtx.createBufferSource();
  source.buffer = noiseBuffer;
  source.loop = true;
  return source;
}

function startBrook() {
  if (brookAudioCtx) return;

  brookAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  brookStartBtn.disabled = true;
  brookStopBtn.disabled = false;

  // Sound source.
  brookBrown1 = createBrownNoise(brookAudioCtx);
  const lowpass1 = brookAudioCtx.createBiquadFilter();
  lowpass1.type = "lowpass";
  lowpass1.frequency.value = 400;

  // Modulation source.
  brookBrown2 = createBrownNoise(brookAudioCtx);
  const lowpass2 = brookAudioCtx.createBiquadFilter();
  lowpass2.type = "lowpass";
  lowpass2.frequency.value = 30;

  const modGain = brookAudioCtx.createGain();
  modGain.gain.value = 600;

  brookOffset = brookAudioCtx.createConstantSource();
  brookOffset.offset.value = 160;

  const highpass = brookAudioCtx.createBiquadFilter();
  highpass.type = "highpass";
  highpass.Q.value = 50;

  brookOutGain = brookAudioCtx.createGain();
  brookOutGain.gain.value = 0.1;

  // Audio path.
  brookBrown1.connect(lowpass1);
  lowpass1.connect(highpass);
  highpass.connect(brookOutGain);
  brookOutGain.connect(brookAudioCtx.destination);

  // Modulation path.
  brookBrown2.connect(lowpass2);
  lowpass2.connect(modGain);
  modGain.connect(highpass.frequency);
  brookOffset.connect(highpass.frequency);

  brookBrown1.start();
  brookBrown2.start();
  brookOffset.start();

  brookStatusText.textContent = "Status: brook running";
}

function stopBrook() {
  if (brookBrown1) brookBrown1.stop();
  if (brookBrown2) brookBrown2.stop();
  if (brookOffset) brookOffset.stop();
  if (brookAudioCtx) brookAudioCtx.close();

  brookBrown1 = null;
  brookBrown2 = null;
  brookOffset = null;
  brookOutGain = null;
  brookAudioCtx = null;

  brookStartBtn.disabled = false;
  brookStopBtn.disabled = true;
  brookStatusText.textContent = "Status: stopped";
}

// very short noise burst for crackle
function triggerCrackle() {
  if (!fireAudioCtx) return;

  const duration = 0.008 + Math.random() * 0.03; 
  const bufferSize = Math.floor(fireAudioCtx.sampleRate * duration);
  const buffer = fireAudioCtx.createBuffer(1, bufferSize, fireAudioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  const source = fireAudioCtx.createBufferSource();
  source.buffer = buffer;

  const bandpass = fireAudioCtx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = Math.random() * 1000; // random crackle tone
  bandpass.Q.value = 0.5 + Math.random() * 0.8; // random Q for variation

  const gainNode = fireAudioCtx.createGain();

  const now = fireAudioCtx.currentTime;
  gainNode.gain.setValueAtTime(0, now);
  gainNode.gain.linearRampToValueAtTime(0.18, now + 0.001);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(bandpass);
  bandpass.connect(gainNode);
  gainNode.connect(fireAudioCtx.destination);

  source.start(now);
  source.stop(now + duration + 0.01);
}

function scheduleCrackles() {
  if (!fireAudioCtx) return;

  triggerCrackle();

  const nextTime = 80 + Math.random() * 250; // milliseconds
  crackleTimer = setTimeout(scheduleCrackles, nextTime);
}

function startFire() {
  if (fireAudioCtx) return;

  fireAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  fireStartBtn.disabled = true;
  fireStopBtn.disabled = false;

  // -------------------------
  // LAPPING LAYER
  // -------------------------
  noiseSource = createWhiteNoise(fireAudioCtx);

  const lowpass = fireAudioCtx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 500;

  const bandpass = fireAudioCtx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = 180;
  bandpass.Q.value = 1.8;

  const highpass = fireAudioCtx.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 40;

  masterGain = fireAudioCtx.createGain();
  masterGain.gain.value = 0.15;

  noiseSource.connect(lowpass);
  lowpass.connect(bandpass);
  bandpass.connect(highpass);
  highpass.connect(masterGain);
  masterGain.connect(fireAudioCtx.destination);

  // -------------------------
  // HISSING LAYER
  // -------------------------
  hissSource = createWhiteNoise(fireAudioCtx);

  const hissHighpass = fireAudioCtx.createBiquadFilter();
  hissHighpass.type = "highpass";
  hissHighpass.frequency.value = 400;

  const hissBandpass = fireAudioCtx.createBiquadFilter();
  hissBandpass.type = "bandpass";
  hissBandpass.frequency.value = 500;
  hissBandpass.Q.value = 1.7;

  hissGain = fireAudioCtx.createGain();
  hissGain.gain.value = 0.009;

  hissSource.connect(hissHighpass);
  hissHighpass.connect(hissBandpass);
  hissBandpass.connect(hissGain);
  hissGain.connect(fireAudioCtx.destination);

  // -------------------------
  // START
  // -------------------------
  noiseSource.start();
  hissSource.start();
  scheduleCrackles();

  fireStatusText.textContent = "Status: fire running";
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

  if (fireAudioCtx) {
    fireAudioCtx.close();
    fireAudioCtx = null;
  }

  fireStartBtn.disabled = false;
  fireStopBtn.disabled = true;
  fireStatusText.textContent = "Status: stopped";
  console.log("Audio stopped");
}

brookStartBtn.addEventListener("click", startBrook);
brookStopBtn.addEventListener("click", stopBrook);
fireStartBtn.addEventListener("click", startFire);
fireStopBtn.addEventListener("click", stopFire);

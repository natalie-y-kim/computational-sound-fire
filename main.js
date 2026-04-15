let fireAudioCtx = null;
let brookAudioCtx = null;

// fire base layers
let noiseSource = null;
let hissSource = null;
let masterGain = null;
let hissGain = null;

// brook layers
let brookBrown1 = null;
let brookBrown2 = null;
let brookOffset = null;
let brookOutGain = null;

// crackle scheduler + reusable crackle buffer
let crackleTimer = null;
let crackleBuffer = null;

const brookStartBtn = document.getElementById("brookStartBtn");
const brookStopBtn = document.getElementById("brookStopBtn");
const brookStatusText = document.getElementById("brookStatus");

const fireStartBtn = document.getElementById("fireStartBtn");
const fireStopBtn = document.getElementById("fireStopBtn");
const fireStatusText = document.getElementById("fireStatus");


// NOISE HELPERS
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

// reusable short noise burst for crackles
function createCrackleBuffer(audioCtx, maxDuration = 0.04) {
  const bufferSize = Math.floor(audioCtx.sampleRate * maxDuration);
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);

  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }

  return buffer;
}


// Part I: Babbling Brook

function startBrook() {
  if (brookAudioCtx) return;

  brookAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  brookStartBtn.disabled = true;
  brookStopBtn.disabled = false;

  // Main brook source
  brookBrown1 = createBrownNoise(brookAudioCtx);
  const lowpass1 = brookAudioCtx.createBiquadFilter();
  lowpass1.type = "lowpass";
  lowpass1.frequency.value = 400;

  // Modulation source
  brookBrown2 = createBrownNoise(brookAudioCtx);
  const lowpass2 = brookAudioCtx.createBiquadFilter();
  lowpass2.type = "lowpass";
  lowpass2.frequency.value = 25;

  const modGain = brookAudioCtx.createGain();
  modGain.gain.value = 700;

  brookOffset = brookAudioCtx.createConstantSource();
  brookOffset.offset.value = 100;

  const highpass = brookAudioCtx.createBiquadFilter();
  highpass.type = "highpass";
  highpass.Q.value = 30;

  brookOutGain = brookAudioCtx.createGain();
  brookOutGain.gain.value = 0.3;

  // Audio path
  brookBrown1.connect(lowpass1);
  lowpass1.connect(highpass);
  highpass.connect(brookOutGain);
  brookOutGain.connect(brookAudioCtx.destination);

  // Modulation path
  brookBrown2.connect(lowpass2);
  lowpass2.connect(modGain);
  modGain.connect(highpass.frequency);
  brookOffset.connect(highpass.frequency);

  brookBrown1.start();
  brookBrown2.start();
  brookOffset.start();

  brookStatusText.textContent = "Status: babbling brook running";
}

function stopBrook() {
  if (brookBrown1) {
    try { brookBrown1.stop(); } catch (e) {}
    brookBrown1.disconnect();
    brookBrown1 = null;
  }

  if (brookBrown2) {
    try { brookBrown2.stop(); } catch (e) {}
    brookBrown2.disconnect();
    brookBrown2 = null;
  }

  if (brookOffset) {
    try { brookOffset.stop(); } catch (e) {}
    brookOffset.disconnect();
    brookOffset = null;
  }

  if (brookOutGain) {
    brookOutGain.disconnect();
    brookOutGain = null;
  }

  if (brookAudioCtx) {
    const ctx = brookAudioCtx;
    brookAudioCtx = null;
    ctx.close();
  }

  brookStartBtn.disabled = false;
  brookStopBtn.disabled = true;
  brookStatusText.textContent = "Status: stopped";
}


// FIRE CRACKLES
function triggerCrackle() {
  if (!fireAudioCtx || !crackleBuffer) return;

  const duration = 0.008 + Math.random() * 0.03;

  const source = fireAudioCtx.createBufferSource();
  source.buffer = crackleBuffer;

  const bandpass = fireAudioCtx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = 10 + Math.random() * 1000;
  bandpass.Q.value = 0.05 + Math.random() * 0.95;

  const gainNode = fireAudioCtx.createGain();
  const now = fireAudioCtx.currentTime;

  gainNode.gain.setValueAtTime(0.0001, now);
  gainNode.gain.linearRampToValueAtTime(0.09 + Math.random()*0.05, now + 0.001);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  source.connect(bandpass);
  bandpass.connect(gainNode);
  gainNode.connect(fireAudioCtx.destination);

  source.start(now, 0, duration);
  source.stop(now + duration + 0.01);

  source.onended = () => {
    source.disconnect();
    bandpass.disconnect();
    gainNode.disconnect();
  };
}

function scheduleCrackles() {
  if (!fireAudioCtx) return;

  triggerCrackle();

  const nextTime = 80 + Math.random() * 450;
  crackleTimer = setTimeout(scheduleCrackles, nextTime);
}


// FIRE
function startFire() {
  if (fireAudioCtx) return;

  fireAudioCtx = new (window.AudioContext || window.webkitAudioContext)();
  crackleBuffer = createCrackleBuffer(fireAudioCtx, 0.04);

  fireStartBtn.disabled = true;
  fireStopBtn.disabled = false;


  // LAPPING
  noiseSource = createWhiteNoise(fireAudioCtx);

  const lowpass = fireAudioCtx.createBiquadFilter();
  lowpass.type = "lowpass";
  lowpass.frequency.value = 250;

  const bandpass = fireAudioCtx.createBiquadFilter();
  bandpass.type = "bandpass";
  bandpass.frequency.value = 100;
  bandpass.Q.value = 5;

  const highpass = fireAudioCtx.createBiquadFilter();
  highpass.type = "highpass";
  highpass.frequency.value = 40;

  masterGain = fireAudioCtx.createGain();
  masterGain.gain.value = 0.5;

  noiseSource.connect(lowpass);
  lowpass.connect(bandpass);
  bandpass.connect(highpass);
  highpass.connect(masterGain);
  masterGain.connect(fireAudioCtx.destination);


  // HISSING 
  hissSource = createWhiteNoise(fireAudioCtx);

  const hissHighpass = fireAudioCtx.createBiquadFilter();
  hissHighpass.type = "highpass";
  hissHighpass.frequency.value = 400;

  const hissBandpass = fireAudioCtx.createBiquadFilter();
  hissBandpass.type = "bandpass";
  hissBandpass.frequency.value = 500;
  hissBandpass.Q.value = 1.7;

  hissGain = fireAudioCtx.createGain();
  hissGain.gain.value = 0.013;

  hissSource.connect(hissHighpass);
  hissHighpass.connect(hissBandpass);
  hissBandpass.connect(hissGain);
  hissGain.connect(fireAudioCtx.destination);

  // Start looping layers
  noiseSource.start();
  hissSource.start();

  // Start random crackles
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
    try { noiseSource.stop(); } catch (e) {}
    noiseSource.disconnect();
    noiseSource = null;
  }

  if (hissSource) {
    try { hissSource.stop(); } catch (e) {}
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

  crackleBuffer = null;

  if (fireAudioCtx) {
    const ctx = fireAudioCtx;
    fireAudioCtx = null;
    ctx.close();
  }

  fireStartBtn.disabled = false;
  fireStopBtn.disabled = true;
  fireStatusText.textContent = "Status: stopped";
  console.log("Audio stopped");
}


// UI
brookStartBtn.addEventListener("click", startBrook);
brookStopBtn.addEventListener("click", stopBrook);
fireStartBtn.addEventListener("click", startFire);
fireStopBtn.addEventListener("click", stopFire);
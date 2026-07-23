/**
 * Video Converter Module
 * Re-encode WebM/MP4, extract audio from video, extract frame snapshots (PNG/JPG)
 */

export async function convertVideoFile(file, targetFormat, options = {}) {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.src = url;
  video.muted = true;
  video.playsInline = true;

  await new Promise((resolve, reject) => {
    video.onloadedmetadata = () => resolve();
    video.onerror = () => reject(new Error('Konnte Videodatei nicht laden.'));
  });

  targetFormat = targetFormat.toLowerCase();

  // 1. Audio Extraction from Video
  if (targetFormat === 'wav' || targetFormat === 'audio-webm') {
    return await extractAudioFromVideo(file, targetFormat);
  }

  // 2. Video Frame Extraction (Snapshot PNG/JPG)
  if (targetFormat === 'png' || targetFormat === 'jpg' || targetFormat === 'jpeg') {
    return await captureVideoFrame(video, targetFormat, options.time || 1);
  }

  // 3. Video Recording / Format Re-encoding (e.g. WebM video)
  return await reencodeVideo(video, targetFormat);
}

async function captureVideoFrame(video, format, timeSec = 1) {
  video.currentTime = Math.min(timeSec, video.duration || 1);
  await new Promise(r => video.onseeked = r);

  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 360;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

  const mime = (format === 'jpg' || format === 'jpeg') ? 'image/jpeg' : 'image/png';
  return new Promise(resolve => {
    canvas.toBlob(blob => resolve(blob), mime, 0.9);
  });
}

async function extractAudioFromVideo(file, targetFormat) {
  const arrayBuffer = await file.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  
  try {
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    const numOfChan = audioBuffer.numberOfChannels;
    const length = audioBuffer.length * numOfChan * 2 + 44;
    const out = new DataView(new ArrayBuffer(length));
    
    let channels = [], i, sample, offset = 0, pos = 0;

    function writeString(str) {
      for (let i = 0; i < str.length; i++) out.setUint8(offset++, str.charCodeAt(i));
    }
    function setUint16(data) { out.setUint16(offset, data, true); offset += 2; }
    function setUint32(data) { out.setUint32(offset, data, true); offset += 4; }

    writeString('RIFF'); setUint32(length - 8); writeString('WAVE');
    writeString('fmt '); setUint32(16); setUint16(1); setUint16(numOfChan);
    setUint32(audioBuffer.sampleRate);
    setUint32(audioBuffer.sampleRate * 2 * numOfChan);
    setUint16(numOfChan * 2); setUint16(16);
    writeString('data'); setUint32(length - offset - 4);

    for (i = 0; i < numOfChan; i++) channels.push(audioBuffer.getChannelData(i));

    while (pos < audioBuffer.length) {
      for (i = 0; i < numOfChan; i++) {
        sample = Math.max(-1, Math.min(1, channels[i][pos]));
        sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0;
        out.setInt16(offset, sample, true);
        offset += 2;
      }
      pos++;
    }
    return new Blob([out.buffer], { type: 'audio/wav' });
  } finally {
    audioCtx.close();
  }
}

async function reencodeVideo(video, targetFormat) {
  const canvas = document.createElement('canvas');
  canvas.width = video.videoWidth || 640;
  canvas.height = video.videoHeight || 360;
  const ctx = canvas.getContext('2d');

  const stream = canvas.captureStream(30);
  let mimeType = 'video/webm;codecs=vp9';
  if (!MediaRecorder.isTypeSupported(mimeType)) mimeType = 'video/webm';

  const recorder = new MediaRecorder(stream, { mimeType });
  const chunks = [];

  recorder.ondataavailable = e => chunks.push(e.data);

  return new Promise((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: 'video/webm' }));

    recorder.start();
    video.currentTime = 0;
    video.play();

    function drawFrame() {
      if (!video.paused && !video.ended) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        requestAnimationFrame(drawFrame);
      } else {
        recorder.stop();
      }
    }
    drawFrame();
  });
}

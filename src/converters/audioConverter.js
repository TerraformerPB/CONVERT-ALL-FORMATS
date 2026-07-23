/**
 * Audio Converter & Processor Module
 * Conversions between Audio Buffer, WAV, WebM, OGG
 */

export async function convertAudioFile(file, targetFormat = 'wav') {
  const arrayBuffer = await file.arrayBuffer();
  const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  
  try {
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    
    if (targetFormat.toLowerCase() === 'wav') {
      const wavBlob = audioBufferToWav(audioBuffer);
      return wavBlob;
    } else {
      // Re-encode via MediaRecorder if supported
      return await reencodeAudioBuffer(audioCtx, audioBuffer, targetFormat);
    }
  } catch (err) {
    throw new Error(`Audio-Konvertierungsfehler: ${err.message}`);
  } finally {
    audioCtx.close();
  }
}

// Convert AudioBuffer to PCM WAV Blob
export function audioBufferToWav(buffer) {
  const numOfChan = buffer.numberOfChannels;
  const length = buffer.length * numOfChan * 2 + 44;
  const out = new DataView(new ArrayBuffer(length));
  let channels = [], i, sample;
  let offset = 0;
  let pos = 0;

  function writeString(str) {
    for (let i = 0; i < str.length; i++) {
      out.setUint8(offset++, str.charCodeAt(i));
    }
  }

  function setUint16(data) {
    out.setUint16(offset, data, true);
    offset += 2;
  }

  function setUint32(data) {
    out.setUint32(offset, data, true);
    offset += 4;
  }

  // RIFF chunk descriptor
  writeString('RIFF');
  setUint32(length - 8);
  writeString('WAVE');

  // FMT sub-chunk
  writeString('fmt ');
  setUint32(16); // SubChunk1Size (16 for PCM)
  setUint16(1);  // AudioFormat (1 for PCM)
  setUint16(numOfChan);
  setUint32(buffer.sampleRate);
  setUint32(buffer.sampleRate * 2 * numOfChan); // ByteRate
  setUint16(numOfChan * 2); // BlockAlign
  setUint16(16); // BitsPerSample

  // DATA sub-chunk
  writeString('data');
  setUint32(length - offset - 4);

  for (i = 0; i < buffer.numberOfChannels; i++) {
    channels.push(buffer.getChannelData(i));
  }

  while (pos < buffer.length) {
    for (i = 0; i < numOfChan; i++) {
      sample = Math.max(-1, Math.min(1, channels[i][pos]));
      sample = (0.5 + sample < 0 ? sample * 32768 : sample * 32767) | 0;
      out.setInt16(offset, sample, true);
      offset += 2;
    }
    pos++;
  }

  return new Blob([out.buffer], { type: 'audio/wav' });
}

async function reencodeAudioBuffer(audioCtx, buffer, targetFormat) {
  return new Promise((resolve, reject) => {
    const dest = audioCtx.createMediaStreamDestination();
    const source = audioCtx.createBufferSource();
    source.buffer = buffer;
    source.connect(dest);

    let mimeType = 'audio/webm';
    if (targetFormat === 'ogg') mimeType = 'audio/ogg';
    if (targetFormat === 'mp3' && MediaRecorder.isTypeSupported('audio/mp3')) mimeType = 'audio/mp3';

    const recorder = new MediaRecorder(dest.stream, { mimeType: MediaRecorder.isTypeSupported(mimeType) ? mimeType : 'audio/webm' });
    const chunks = [];

    recorder.ondataavailable = (e) => chunks.push(e.data);
    recorder.onstop = () => {
      resolve(new Blob(chunks, { type: mimeType }));
    };

    recorder.start();
    source.start(0);

    source.onended = () => {
      recorder.stop();
    };
  });
}

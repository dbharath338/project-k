const API_BASE = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

async function requestJson(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, options);
  const data = await res.json().catch(() => ({}));
  if (!res.ok && !data.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const checkHealth = () => requestJson('/api/health');
export const getDemoImages = () => requestJson('/api/demo-images');
export const getSchemesAndMandi = () => requestJson('/api/schemes');

export async function predictLeaf(file, cropHint = '') {
  const form = new FormData();
  form.append('image', file);
  if (cropHint) form.append('crop_hint', cropHint);
  return requestJson('/api/predict', { method: 'POST', body: form });
}

export const askVoice = (text, context) =>
  requestJson('/api/voice/ask', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, context }),
  });

export const speakText = (text, language = 'te-IN') =>
  requestJson('/api/voice/speak', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ text, language }),
  });

export async function transcribeAudioBlob(blob, language = 'te-IN') {
  const form = new FormData();
  form.append('audio', blob, 'recording.webm');
  form.append('language', language);
  return requestJson('/api/voice/transcribe', { method: 'POST', body: form });
}

export async function speechToSpeech(blob, language = 'te-IN', context = {}) {
  const form = new FormData();
  form.append('audio', blob, 'recording.webm');
  form.append('language', language);
  form.append('context', JSON.stringify(context));
  return requestJson('/api/voice/speech-to-speech', { method: 'POST', body: form });
}

export const callInbound = (language = 'te') =>
  requestJson('/api/call/inbound', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language }),
  });

export const callUtterance = (callId, text) =>
  requestJson('/api/call/utterance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ call_id: callId, text }),
  });

export const callPhotoLink = (callId) =>
  requestJson('/api/call/photo-link', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ call_id: callId }),
  });

export const callResultReady = (callId, prediction) =>
  requestJson('/api/call/result-ready', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ call_id: callId, prediction }),
  });

export const adviseIrrigation = (payload) =>
  requestJson('/api/irrigation/advise', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

export const saveHistory = (item) =>
  requestJson('/api/history', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(item),
  });

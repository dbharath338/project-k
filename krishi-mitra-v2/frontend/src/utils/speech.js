import { speakText } from '../services/api';

let currentAudio = null;

export function stopSpeaking() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    window.speechSynthesis.cancel();
  }
  if (currentAudio) {
    currentAudio.pause();
    currentAudio = null;
  }
}

export async function speakOut(text, lang = 'te', onStart, onEnd, onError) {
  if (!text) return;
  stopSpeaking();
  const bcp47 = lang === 'te' ? 'te-IN' : 'en-IN';
  try {
    onStart?.();
    const res = await speakText(text, bcp47).catch(() => ({ provider: 'browser_fallback' }));
    if (res?.provider === 'sarvam' && res.audio_base64) {
      currentAudio = new Audio(`data:audio/wav;base64,${res.audio_base64}`);
      currentAudio.onended = () => onEnd?.();
      currentAudio.onerror = () => onError?.('Audio playback failed');
      await currentAudio.play();
      return;
    }
  } catch {
    // browser fallback
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    onEnd?.();
    return;
  }
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = bcp47;
  utter.rate = 0.95;
  utter.onend = () => onEnd?.();
  utter.onerror = () => onEnd?.();
  window.speechSynthesis.speak(utter);
}

export function getSpeechRecognition() {
  if (typeof window === 'undefined') return null;
  return window.SpeechRecognition || window.webkitSpeechRecognition || null;
}

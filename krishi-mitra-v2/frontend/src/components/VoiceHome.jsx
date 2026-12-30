import React, { useState, useRef } from 'react';
import {
  Mic,
  Square,
  RotateCcw,
  Send,
  Camera,
  AlertCircle,
  Volume2,
  CheckCircle2,
  PhoneCall,
  RefreshCw,
} from 'lucide-react';
import { askVoice, speechToSpeech } from '../services/api';
import { getSpeechRecognition, speakOut, stopSpeaking } from '../utils/speech';

const SAMPLE_PHRASES = {
  te: [
    'నా టమాటా ఆకులపై పసుపు మచ్చలు ఉన్నాయి',
    'మూడు రోజులుగా క్రింది ఆకులపై ఉన్నాయి',
    'వేగంగా వ్యాపిస్తున్నాయి, వర్షం పడింది',
    'ఫోటో తీస్తాను',
  ],
  en: [
    'My tomato crop has a problem',
    'Yellow spots on leaves',
    '3 days on lower older leaves',
    'Spreading fast after rain',
  ],
};

export default function VoiceHome({ lang, context, setContext, onNavigate, onPipelineStage }) {
  const [voiceState, setVoiceState] = useState('Ready'); // Ready | Listening | Processing | Speaking | Error
  const [transcript, setTranscript] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [pulseScan, setPulseScan] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'agent',
      text:
        lang === 'te'
          ? 'నమస్కారం! నేను కృషి మిత్ర. మీ పంట సమస్యను చెప్పండి — నేను చిన్న ప్రశ్నలు అడిగి పూర్తి వివరాలు తెలుసుకుంటాను.'
          : 'Namaskaram! I am Krishi Mitra. Describe your crop problem — I will ask brief follow-up questions to get the full picture.',
    },
  ]);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);

  const handleStopAll = () => {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore
      }
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      try {
        mediaRecorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    stopSpeaking();
    setVoiceState('Ready');
  };

  const handleResetProblem = () => {
    handleStopAll();
    setPulseScan(false);
    setContext({
      language: lang,
      crop_hint: '',
      symptom_text: '',
      duration_text: '',
      affected_part: '',
      spread_rate: '',
      field_condition: '',
      awaiting_followup: false,
      last_prediction: null,
    });
    setMessages([
      {
        role: 'agent',
        text:
          lang === 'te'
            ? 'సరే, కొత్త సమస్యను చెప్పండి. ఏ పంటలో సమస్య ఉంది?'
            : 'Okay, starting fresh. Which crop has the problem?',
      },
    ]);
  };

  const handleSendText = async (inputText) => {
    const clean = (inputText ?? transcript).trim();
    if (!clean) return;

    setErrorMsg('');
    setVoiceState('Processing');
    onPipelineStage?.('voice_nlu');
    setMessages((prev) => [...prev, { role: 'farmer', text: clean }]);
    setTranscript('');

    try {
      const res = await askVoice(clean, { ...context, language: lang });
      if (res.context) setContext(res.context);

      const reply = res.reply || '';
      setMessages((prev) => [...prev, { role: 'agent', text: reply }]);
      setPulseScan(res.action === 'pulse_scan');

      if (res.action === 'navigate_scan') {
        setTimeout(() => onNavigate('scan'), 900);
      } else if (res.action === 'navigate_3d') {
        setTimeout(() => onNavigate('learn'), 900);
      } else if (res.action === 'navigate_tools') {
        setTimeout(() => onNavigate('tools'), 900);
      } else if (res.action === 'stop_tts') {
        handleStopAll();
        return;
      }

      onPipelineStage?.('voice_tts');
      await speakOut(
        reply,
        res.context?.language || lang,
        () => setVoiceState('Speaking'),
        () => setVoiceState('Ready'),
        () => setVoiceState('Ready')
      );
    } catch (err) {
      setVoiceState('Error');
      setErrorMsg(err.message || 'Could not reach backend.');
    }
  };

  // 1-hop Speech-to-Speech: record -> Sarvam STT -> brief-questioning -> Sarvam TTS
  const startSarvamRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        if (blob.size < 500) {
          setVoiceState('Ready');
          return;
        }
        setVoiceState('Processing');
        onPipelineStage?.('voice_nlu');
        try {
          const res = await speechToSpeech(blob, lang === 'te' ? 'te-IN' : 'en-IN', { ...context, language: lang });
          if (res.context) setContext(res.context);
          setMessages((prev) => [
            ...prev,
            { role: 'farmer', text: res.transcript },
            { role: 'agent', text: res.reply },
          ]);
          setPulseScan(res.action === 'pulse_scan');
          onPipelineStage?.('voice_tts');

          if (res.audio_base64) {
            setVoiceState('Speaking');
            const audio = new Audio(`data:audio/wav;base64,${res.audio_base64}`);
            audio.onended = () => setVoiceState('Ready');
            audio.onerror = () => setVoiceState('Ready');
            await audio.play();
          } else {
            await speakOut(res.reply, res.context?.language || lang, () => setVoiceState('Speaking'), () => setVoiceState('Ready'));
          }
        } catch (err) {
          setVoiceState('Error');
          setErrorMsg(err.message || 'Speech-to-Speech failed.');
        }
      };

      recorder.start();
      setVoiceState('Listening');
      onPipelineStage?.('voice_nlu');
    } catch (err) {
      setVoiceState('Error');
      setErrorMsg(
        lang === 'te'
          ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి అనుమతి ఇవ్వండి లేదా టైప్ చేయండి.'
          : `Microphone permission error: ${err.message}`
      );
    }
  };

  const handleStartListening = () => {
    setErrorMsg('');
    stopSpeaking();
    const SpeechRec = getSpeechRecognition();

    // If browser SpeechRecognition is unavailable, use Sarvam AI MediaRecorder STT
    if (!SpeechRec) {
      startSarvamRecording();
      return;
    }

    try {
      const rec = new SpeechRec();
      rec.lang = lang === 'te' ? 'te-IN' : 'en-IN';
      rec.interimResults = true;
      rec.maxAlternatives = 1;
      recognitionRef.current = rec;

      rec.onstart = () => {
        setVoiceState('Listening');
        onPipelineStage?.('voice_nlu');
      };

      rec.onresult = (event) => {
        const text = Array.from(event.results)
          .map((r) => r[0].transcript)
          .join(' ');
        setTranscript(text);
        if (event.results[0]?.isFinal) {
          handleSendText(text);
        }
      };

      rec.onerror = (event) => {
        if (event.error === 'network' || event.error === 'service-not-allowed' || event.error === 'language-not-supported') {
          // Automatically fall back to Sarvam AI backend STT
          startSarvamRecording();
          return;
        }
        setVoiceState('Error');
        setErrorMsg(
          event.error === 'not-allowed'
            ? lang === 'te'
              ? 'మైక్రోఫోన్ అనుమతి నిరాకరించబడింది. దయచేసి అనుమతి ఇవ్వండి లేదా టైప్ చేయండి.'
              : 'Microphone permission denied. Please allow mic access or type below.'
            : `Mic error: ${event.error}`
        );
      };

      rec.onend = () => {
        setVoiceState((prev) => (prev === 'Listening' ? 'Ready' : prev));
      };

      rec.start();
    } catch {
      startSarvamRecording();
    }
  };

  const lastAgentMsg = [...messages].reverse().find((m) => m.role === 'agent')?.text || '';

  return (
    <div className="mx-auto max-w-6xl space-y-4 px-3 py-4 sm:px-6">
      {/* Obvious 3-Action Farmer Strip + Live vs Future Clarity */}
      <div className="rounded-3xl border border-[#C7D8C3] bg-white p-4 shadow-xs sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-[#1B5E20]">
            {lang === 'te'
              ? 'ప్రస్తుతం పనిచేసేవి: తెలుగు వాయిస్ (Sarvam AI) · ఆకు ఫోటో స్కాన్ (Gemini Vision + 3-గేట్ భద్రత) · సురక్షిత సలహాలు'
              : 'Live Now: Telugu/EN Speech-to-Speech (Sarvam AI) · Leaf Scan (Gemini Vision + 3-Gate Safety) · Safe Next Steps'}
          </p>
          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-bold text-amber-900">
            {lang === 'te' ? 'భవిష్యత్తు: లోకల్ .h5 మోడల్ & PSTN కాల్' : 'Roadmap: Local .h5 TF & PSTN Call'}
          </span>
        </div>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
          <button
            type="button"
            onClick={handleStartListening}
            className="min-touch flex items-center justify-center gap-2 rounded-2xl bg-[#1B5E20] px-4 py-3.5 text-sm font-extrabold text-white shadow-sm hover:bg-[#144718]"
          >
            <Mic className="h-5 w-5" />
            <span>{lang === 'te' ? '1. తెలుగులో మాట్లాడండి' : '1. Talk in Telugu / EN'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            className="min-touch flex items-center justify-center gap-2 rounded-2xl border-2 border-[#1B5E20] bg-[#E9F3E7] px-4 py-3.5 text-sm font-extrabold text-[#1B5E20] hover:bg-[#dcecd8]"
          >
            <Camera className="h-5 w-5" />
            <span>{lang === 'te' ? '2. ఆకు ఫోటో అప్‌లోడ్ చేయండి' : '2. Upload Leaf Photo'}</span>
          </button>
          <button
            type="button"
            onClick={() => onNavigate(context.last_prediction ? 'scan' : 'about')}
            className="min-touch flex items-center justify-center gap-2 rounded-2xl border border-[#CBD8C7] bg-[#FAF6EE] px-4 py-3.5 text-sm font-extrabold text-[#2D472D] hover:bg-[#EEF4EC]"
          >
            <CheckCircle2 className="h-5 w-5 text-[#1B5E20]" />
            <span>{lang === 'te' ? '3. సురక్షిత తదుపరి చర్యలు' : '3. View Safe Next Steps'}</span>
          </button>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
      <section className="space-y-4 lg:col-span-7">
        <div className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E9F3E7] px-3 py-1 text-xs font-bold text-[#1B5E20]">
                <Mic className="h-3.5 w-3.5" />
                {lang === 'te' ? 'వాయిస్-ఫస్ట్ సహాయకుడు (Sarvam AI)' : 'Voice-First Assistant (Sarvam AI)'}
              </span>
              <h1 className="mt-2 text-xl font-extrabold text-[#152815] sm:text-2xl">
                {lang === 'te' ? 'మీ పంట సమస్యను చెప్పండి' : 'Describe your crop problem'}
              </h1>
            </div>

            <span
              className={`rounded-full px-3 py-1 text-xs font-bold ${
                voiceState === 'Listening'
                  ? 'bg-red-100 text-red-700'
                  : voiceState === 'Processing'
                  ? 'bg-amber-100 text-amber-800'
                  : voiceState === 'Speaking'
                  ? 'bg-emerald-100 text-emerald-800'
                  : voiceState === 'Error'
                  ? 'bg-rose-100 text-rose-700'
                  : 'bg-[#EEF4EC] text-[#2D472D]'
              }`}
            >
              {voiceState}
            </span>
          </div>

          <div className="my-6 flex flex-col items-center justify-center gap-3">
            <button
              type="button"
              onClick={voiceState === 'Listening' ? handleStopAll : handleStartListening}
              aria-label={voiceState === 'Listening' ? 'Stop listening' : 'Tap to speak'}
              className={`flex h-24 w-24 items-center justify-center rounded-full text-white shadow-lg transition focus:outline-none focus:ring-4 focus:ring-emerald-300 ${
                voiceState === 'Listening' ? 'animate-pulse-ring bg-red-600 hover:bg-red-700' : 'bg-[#1B5E20] hover:bg-[#144718]'
              }`}
            >
              {voiceState === 'Listening' ? <Square className="h-9 w-9 fill-current" /> : <Mic className="h-10 w-10" />}
            </button>
            <p className="text-center text-xs font-medium text-[#4A634A]">
              {voiceState === 'Listening'
                ? lang === 'te'
                  ? 'వింటున్నాము... మాట్లాడి ఆపడానికి మళ్ళీ నొక్కండి'
                  : 'Listening... speak and tap to stop'
                : lang === 'te'
                ? 'మాట్లాడటానికి మైక్ నొక్కండి (Sarvam AI తెలుగు వాయిస్ సిద్ధం)'
                : 'Tap mic to speak (Sarvam AI Telugu/English voice active)'}
            </p>

            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={handleStopAll}
                className="min-touch inline-flex items-center gap-1.5 rounded-xl border border-[#CBD8C7] bg-[#FAF6EE] px-4 py-2 text-xs font-bold text-[#2D472D] hover:bg-[#EEF4EC]"
              >
                <Square className="h-3.5 w-3.5" />
                {lang === 'te' ? 'ఆపు' : 'Stop'}
              </button>
              <button
                type="button"
                onClick={() => speakOut(lastAgentMsg, lang, () => setVoiceState('Speaking'), () => setVoiceState('Ready'))}
                className="min-touch inline-flex items-center gap-1.5 rounded-xl border border-[#CBD8C7] bg-[#FAF6EE] px-4 py-2 text-xs font-bold text-[#2D472D] hover:bg-[#EEF4EC]"
              >
                <Volume2 className="h-3.5 w-3.5" />
                {lang === 'te' ? 'మళ్ళీ విను' : 'Replay'}
              </button>
              <button
                type="button"
                onClick={handleStartListening}
                className="min-touch inline-flex items-center gap-1.5 rounded-xl border border-[#CBD8C7] bg-[#FAF6EE] px-4 py-2 text-xs font-bold text-[#2D472D] hover:bg-[#EEF4EC]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                {lang === 'te' ? 'మళ్ళీ ప్రయత్నించు' : 'Retry'}
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendText();
            }}
            className="space-y-2"
          >
            <label className="block text-xs font-bold text-[#355235]">
              {lang === 'te' ? 'ట్రాన్స్‌క్రిప్ట్ (ఇక్కడ సవరించవచ్చు లేదా టైప్ చేయవచ్చు)' : 'Transcript (edit or type here)'}
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={transcript}
                onChange={(e) => setTranscript(e.target.value)}
                placeholder={lang === 'te' ? 'ఉదా: నా టమాటా ఆకులపై పసుపు మచ్చలు ఉన్నాయి...' : 'e.g. Yellow spots on tomato leaves for 3 days...'}
                className="min-touch w-full rounded-xl border border-[#C6D5C2] bg-[#FAF6EE] px-3.5 py-2.5 text-sm focus:border-[#1B5E20] focus:outline-none"
              />
              <button
                type="submit"
                disabled={voiceState === 'Processing'}
                className="min-touch inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[#1B5E20] px-4 text-sm font-bold text-white hover:bg-[#144718] disabled:opacity-50"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">{lang === 'te' ? 'పంపు' : 'Ask'}</span>
              </button>
            </div>
          </form>

          <div className="mt-3 flex flex-wrap gap-2">
            {SAMPLE_PHRASES[lang].map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => handleSendText(phrase)}
                className="rounded-full border border-[#D4E2D0] bg-[#FAF6EE] px-3 py-1.5 text-xs font-medium text-[#2D472D] hover:bg-[#E9F3E7]"
              >
                “{phrase}”
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm">
          <h2 className="mb-3 text-sm font-extrabold text-[#1B5E20]">
            {lang === 'te' ? 'సంభాషణ (టెక్స్ట్ ఎప్పుడూ కనిపిస్తుంది)' : 'Conversation (Text Always Visible)'}
          </h2>
          <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`rounded-2xl px-4 py-2.5 text-sm ${
                  m.role === 'farmer' ? 'ml-8 bg-[#E9F3E7] text-[#152815]' : 'mr-8 border border-[#E5ECE2] bg-[#FAF6EE] text-[#1A2E1A]'
                }`}
              >
                <div className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-[#5A755A]">
                  {m.role === 'farmer' ? (lang === 'te' ? 'రైతు' : 'Farmer') : 'Krishi Mitra'}
                </div>
                {m.text}
              </div>
            ))}
          </div>
        </div>
      </section>

      <aside className="space-y-4 lg:col-span-5">
        <div className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-[#1B5E20]">
              {lang === 'te' ? 'మీ సమస్య కార్డు' : 'Your Problem Card'}
            </h2>
            <div className="flex items-center gap-2">
              {context.crop_hint && context.symptom_text && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {lang === 'te' ? 'నమోదైంది' : 'Captured'}
                </span>
              )}
              <button
                type="button"
                onClick={handleResetProblem}
                className="inline-flex items-center gap-1 rounded-lg border border-[#CBD8C7] px-2 py-1 text-[11px] font-bold text-[#355235] hover:bg-[#EEF4EC]"
                title="Start new problem"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{lang === 'te' ? 'కొత్తది' : 'Reset'}</span>
              </button>
            </div>
          </div>

          <dl className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-[#FAF6EE] p-3">
              <dt className="text-xs font-bold text-[#5A755A]">{lang === 'te' ? 'పంట (Crop)' : 'Crop'}</dt>
              <dd className="mt-1 font-bold capitalize text-[#152815]">{context.crop_hint || '—'}</dd>
            </div>
            <div className="rounded-2xl bg-[#FAF6EE] p-3">
              <dt className="text-xs font-bold text-[#5A755A]">{lang === 'te' ? 'లక్షణం (Symptom)' : 'Symptom'}</dt>
              <dd className="mt-1 font-bold capitalize text-[#152815]">{context.symptom_text || '—'}</dd>
            </div>
            <div className="rounded-2xl bg-[#FAF6EE] p-3">
              <dt className="text-xs font-bold text-[#5A755A]">{lang === 'te' ? 'రోజులు (Duration)' : 'Duration'}</dt>
              <dd className="mt-1 font-bold text-[#152815]">{context.duration_text || '—'}</dd>
            </div>
            <div className="rounded-2xl bg-[#FAF6EE] p-3">
              <dt className="text-xs font-bold text-[#5A755A]">{lang === 'te' ? 'భాగం (Part)' : 'Affected Part'}</dt>
              <dd className="mt-1 font-bold capitalize text-[#152815]">{context.affected_part || '—'}</dd>
            </div>
            <div className="col-span-2 rounded-2xl bg-[#FAF6EE] p-3">
              <dt className="text-xs font-bold text-[#5A755A]">
                {lang === 'te' ? 'వ్యాప్తి & వాతావరణం (Spread & Field)' : 'Spread & Field Condition'}
              </dt>
              <dd className="mt-1 font-bold capitalize text-[#152815]">
                {[context.spread_rate, context.field_condition].filter(Boolean).join(' · ') || '—'}
              </dd>
            </div>
          </dl>

          <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3 text-xs font-medium text-amber-900">
            {lang === 'te'
              ? 'గమనిక: మాటల ద్వారా మాత్రమే వ్యాధిని నిర్ధారించము. పూర్తి వివరాలు తీసుకున్న తర్వాత ఆకు ఫోటో స్కాన్ చేయండి.'
              : 'Safety rule: Voice alone never diagnoses. Once brief questions are complete, scan a leaf photo.'}
          </div>
        </div>

        <div className="grid gap-3">
          <button
            type="button"
            onClick={() => onNavigate('scan')}
            className={`min-touch flex items-center justify-center gap-2 rounded-2xl bg-[#1B5E20] px-5 py-4 text-base font-extrabold text-white shadow-md transition hover:bg-[#144718] ${
              pulseScan ? 'animate-pulse-ring' : ''
            }`}
          >
            <Camera className="h-5 w-5" />
            {lang === 'te' ? 'ఆకు ఫోటో స్కాన్ చేయండి' : 'Scan Leaf Photo'}
          </button>
          <button
            type="button"
            onClick={() => onNavigate('call')}
            className="min-touch flex items-center justify-center gap-2 rounded-2xl border-2 border-[#1B5E20] bg-white px-5 py-3.5 text-sm font-bold text-[#1B5E20] hover:bg-[#E9F3E7]"
          >
            <PhoneCall className="h-4 w-4" />
            {lang === 'te' ? 'కాల్ ప్రోటోటైప్ తెరవండి' : 'Open Call Krishi Mitra (Prototype)'}
          </button>
        </div>
      </aside>
      </div>
    </div>
  );
}

import React, { useState, useEffect, useRef } from 'react';
import {
  PhoneCall,
  PhoneOff,
  Mic,
  MicOff,
  Volume2,
  Send,
  Camera,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { callInbound, callUtterance, callPhotoLink, callResultReady } from '../services/api';
import { getSpeechRecognition, speakOut, stopSpeaking } from '../utils/speech';

export default function CallPrototype({ lang, setLang, context, setContext, onNavigate }) {
  const [callId, setCallId] = useState(null);
  const [callActive, setCallActive] = useState(false);
  const [muted, setMuted] = useState(false);
  const [speakerOn, setSpeakerOn] = useState(true);
  const [seconds, setSeconds] = useState(0);
  const [inputText, setInputText] = useState('');
  const [listening, setListening] = useState(false);
  const [readyForPhoto, setReadyForPhoto] = useState(false);
  const [transcriptLog, setTranscriptLog] = useState([]);
  const [callContext, setCallContext] = useState(context || {});
  const recRef = useRef(null);

  useEffect(() => {
    if (!callActive) return;
    const id = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [callActive]);

  const formatTime = (s) => `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  const handleStartCall = async (selectedLang) => {
    setLang(selectedLang);
    setSeconds(0);
    setReadyForPhoto(false);
    const res = await callInbound(selectedLang);
    setCallId(res.call_id);
    setCallActive(true);
    setCallContext(res.session.context);
    setTranscriptLog(res.session.transcript_log || []);
    if (speakerOn) {
      speakOut(res.greeting, selectedLang);
    }
  };

  const handleEndCall = () => {
    stopSpeaking();
    try {
      recRef.current?.stop();
    } catch {
      // ignore
    }
    setCallActive(false);
    setListening(false);
  };

  const handleSendUtterance = async (textOverride) => {
    const text = (textOverride ?? inputText).trim();
    if (!text || !callId) return;
    setInputText('');

    const res = await callUtterance(callId, text);
    setTranscriptLog(res.transcript_log || []);
    setCallContext(res.context || {});
    setContext((prev) => ({ ...prev, ...res.context }));
    setReadyForPhoto(Boolean(res.ready_for_photo));

    if (speakerOn) {
      speakOut(res.reply, res.context?.language || lang);
    }
  };

  const handleMicInCall = () => {
    if (muted) return;
    const SpeechRec = getSpeechRecognition();
    if (!SpeechRec) return;

    const rec = new SpeechRec();
    rec.lang = lang === 'te' ? 'te-IN' : 'en-IN';
    recRef.current = rec;
    rec.onstart = () => setListening(true);
    rec.onresult = (e) => {
      const spoken = e.results[0]?.[0]?.transcript || '';
      if (spoken) handleSendUtterance(spoken);
    };
    rec.onend = () => setListening(false);
    rec.start();
  };

  const handleSendPhotoLink = async () => {
    if (!callId) return;
    const res = await callPhotoLink(callId);
    setTranscriptLog((prev) => [...prev, { role: 'agent', text: res.message }]);
    onNavigate('scan');
  };

  const handleReadResultOnCall = async () => {
    if (!callId || !context?.last_prediction) return;
    const res = await callResultReady(callId, context.last_prediction);
    setTranscriptLog(res.session?.transcript_log || []);
    if (speakerOn) {
      speakOut(res.message, lang);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-3 py-5 sm:px-6">
      {/* Mandatory Prototype Banner (PDF §7) */}
      <div className="mb-5 flex items-start gap-2.5 rounded-2xl border border-amber-300 bg-amber-50 p-3.5 text-xs font-bold text-amber-950">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
        <span>
          {lang === 'te'
            ? 'వెబ్-కాల్ ప్రోటోటైప్ — ఇది నిజమైన PSTN ఫోన్ కాల్ కాదు. రైతు సమస్యను చిన్న ప్రశ్నల ద్వారా అడిగి, ఫోటో లింక్ పంపే విధానాన్ని ఇక్కడ పరీక్షించవచ్చు.'
            : 'Web-Call Prototype — Not a Live PSTN Phone Call. Simulates the ₹0 missed-call callback, brief repeated questioning, SMS/WhatsApp photo link, and result callback.'}
        </span>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Phone Call Simulator */}
        <section className="rounded-3xl border border-[#2D472D] bg-[#142614] p-5 text-white shadow-xl lg:col-span-6">
          <div className="flex items-center justify-between border-b border-white/15 pb-3">
            <div>
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                Call Krishi Mitra · Prototype
              </div>
              <div className="text-lg font-extrabold">
                {callActive ? formatTime(seconds) : lang === 'te' ? 'కాల్ ప్రారంభించండి' : 'Ready to Call'}
              </div>
            </div>
            <span className="rounded-full bg-white/10 px-3 py-1 text-xs font-bold">
              {callActive ? 'Active' : 'Idle'}
            </span>
          </div>

          {!callActive ? (
            <div className="my-8 space-y-4 text-center">
              <p className="text-sm text-emerald-100">
                {lang === 'te'
                  ? 'భాషను ఎంచుకుని ఉచిత కాల్‌బ్యాక్ ప్రోటోటైప్ ప్రారంభించండి:'
                  : 'Select language keypress to start the missed-call callback prototype:'}
              </p>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => handleStartCall('te')}
                  className="min-touch rounded-2xl bg-emerald-600 px-4 py-4 text-sm font-extrabold text-white hover:bg-emerald-500"
                >
                  Press 1 · తెలుగు
                </button>
                <button
                  type="button"
                  onClick={() => handleStartCall('en')}
                  className="min-touch rounded-2xl bg-emerald-700 px-4 py-4 text-sm font-extrabold text-white hover:bg-emerald-600"
                >
                  Press 2 · English
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-4 space-y-4">
              {/* Live Call Transcript */}
              <div className="h-60 space-y-2 overflow-y-auto rounded-2xl bg-black/25 p-3">
                {transcriptLog.map((item, idx) => (
                  <div
                    key={idx}
                    className={`rounded-xl px-3 py-2 text-xs ${
                      item.role === 'farmer'
                        ? 'ml-6 bg-emerald-700/70 text-white'
                        : 'mr-6 bg-white/10 text-emerald-50'
                    }`}
                  >
                    <span className="mr-1.5 font-bold uppercase opacity-75">
                      {item.role === 'farmer' ? 'Farmer:' : 'Agent:'}
                    </span>
                    {item.text}
                  </div>
                ))}
              </div>

              {/* Quick Voice / Text Answer */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendUtterance();
                }}
                className="flex gap-2"
              >
                <button
                  type="button"
                  onClick={handleMicInCall}
                  disabled={muted}
                  className={`min-touch flex shrink-0 items-center justify-center rounded-xl px-3.5 ${
                    listening ? 'bg-red-600' : 'bg-emerald-600 hover:bg-emerald-500'
                  } disabled:opacity-40`}
                  title="Speak on call"
                >
                  <Mic className="h-5 w-5" />
                </button>
                <input
                  type="text"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  placeholder={lang === 'te' ? 'సమాధానం చెప్పండి లేదా టైప్ చేయండి...' : 'Answer briefly...'}
                  className="min-touch w-full rounded-xl bg-white/10 px-3 text-sm text-white placeholder-emerald-200/60 focus:outline-none focus:ring-2 focus:ring-emerald-400"
                />
                <button
                  type="submit"
                  className="min-touch rounded-xl bg-amber-500 px-3.5 font-bold text-black hover:bg-amber-400"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>

              {/* Call Controls */}
              <div className="grid grid-cols-3 gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMuted((m) => !m)}
                  className="min-touch flex flex-col items-center justify-center gap-1 rounded-2xl bg-white/10 py-2 text-xs font-bold hover:bg-white/20"
                >
                  {muted ? <MicOff className="h-4 w-4 text-rose-400" /> : <Mic className="h-4 w-4" />}
                  <span>{muted ? 'Muted' : 'Mute'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSpeakerOn((s) => !s)}
                  className="min-touch flex flex-col items-center justify-center gap-1 rounded-2xl bg-white/10 py-2 text-xs font-bold hover:bg-white/20"
                >
                  <Volume2 className={`h-4 w-4 ${speakerOn ? 'text-emerald-400' : 'text-white/50'}`} />
                  <span>{speakerOn ? 'Speaker On' : 'Speaker Off'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleEndCall}
                  className="min-touch flex flex-col items-center justify-center gap-1 rounded-2xl bg-red-600 py-2 text-xs font-bold hover:bg-red-700"
                >
                  <PhoneOff className="h-4 w-4" />
                  <span>End Call</span>
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Right: Structured Problem Card & Photo Link Flow */}
        <section className="space-y-4 rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm lg:col-span-6">
          <h2 className="text-base font-extrabold text-[#1B5E20]">
            {lang === 'te' ? 'కాల్ ద్వారా సేకరించిన వివరాలు' : 'Brief Questioning Summary'}
          </h2>
          <p className="text-xs text-[#4A634A]">
            {lang === 'te'
              ? 'రైతు సమస్య పూర్తిగా అర్థమయ్యే వరకు ఏజెంట్ ఒక్కో చిన్న ప్రశ్న అడుగుతుంది.'
              : 'The call agent asks brief, one-at-a-time questions (crop → symptom → duration → affected part) before requesting a leaf photo.'}
          </p>

          <dl className="grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-[#FAF6EE] p-3">
              <dt className="text-xs font-bold text-[#5A755A]">Crop</dt>
              <dd className="mt-1 font-bold capitalize">{callContext.crop_hint || '—'}</dd>
            </div>
            <div className="rounded-2xl bg-[#FAF6EE] p-3">
              <dt className="text-xs font-bold text-[#5A755A]">Symptom</dt>
              <dd className="mt-1 font-bold capitalize">{callContext.symptom_text || '—'}</dd>
            </div>
            <div className="rounded-2xl bg-[#FAF6EE] p-3">
              <dt className="text-xs font-bold text-[#5A755A]">Duration</dt>
              <dd className="mt-1 font-bold">{callContext.duration_text || '—'}</dd>
            </div>
            <div className="rounded-2xl bg-[#FAF6EE] p-3">
              <dt className="text-xs font-bold text-[#5A755A]">Affected Part</dt>
              <dd className="mt-1 font-bold capitalize">{callContext.affected_part || '—'}</dd>
            </div>
          </dl>

          {readyForPhoto && (
            <div className="flex items-center gap-2 rounded-2xl bg-emerald-50 p-3 text-xs font-bold text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                {lang === 'te'
                  ? 'సమస్య వివరాలు పూర్తయ్యాయి! ఇప్పుడు ఫోటో లింక్ పంపండి.'
                  : 'Problem picture complete! Trigger the photo upload link below.'}
              </span>
            </div>
          )}

          <div className="grid gap-3 pt-2">
            <button
              type="button"
              disabled={!callActive}
              onClick={handleSendPhotoLink}
              className="min-touch flex items-center justify-center gap-2 rounded-2xl bg-[#1B5E20] px-4 py-3.5 text-sm font-extrabold text-white hover:bg-[#144718] disabled:opacity-40"
            >
              <Camera className="h-4 w-4" />
              <span>{lang === 'te' ? 'ఫోటో లింక్ పంపి స్కాన్ చేయండి' : 'Send Photo Link & Open Scan'}</span>
            </button>

            <button
              type="button"
              disabled={!callActive || !context?.last_prediction}
              onClick={handleReadResultOnCall}
              className="min-touch flex items-center justify-center gap-2 rounded-2xl border border-[#1B5E20] bg-[#E9F3E7] px-4 py-3 text-sm font-bold text-[#1B5E20] hover:bg-[#dcecd8] disabled:opacity-40"
            >
              <PhoneCall className="h-4 w-4" />
              <span>{lang === 'te' ? 'కాల్‌లో ఫలితం వినిపించండి' : 'Read Scan Result on Call'}</span>
            </button>
          </div>
        </section>
      </div>
    </div>
  );
}

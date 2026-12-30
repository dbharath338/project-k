import React, { useState, useEffect, Suspense, lazy } from 'react';
import { Play, Square, Volume2, Layers, Sparkles } from 'lucide-react';
import { MODEL_STAGES } from '../data/modelRegistry';
import { speakOut, stopSpeaking } from '../utils/speech';

const Pipeline3D = lazy(() => import('./Pipeline3D'));

function hasWebGL() {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(window.WebGLRenderingContext && (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')));
  } catch {
    return false;
  }
}

export default function Explorer3D({ lang, liveStageId }) {
  const [mode, setMode] = useState('free'); // tour | free | live
  const [activeId, setActiveId] = useState(MODEL_STAGES[0].id);
  const [use2D, setUse2D] = useState(() => !hasWebGL());
  const [tourRunning, setTourRunning] = useState(false);

  const activeStage = MODEL_STAGES.find((s) => s.id === activeId) || MODEL_STAGES[0];

  // Live Sync mode reflects real app state (never fake progress)
  useEffect(() => {
    if (mode === 'live' && liveStageId) {
      setActiveId(liveStageId);
    }
  }, [mode, liveStageId]);

  // Guided Tour (auto 1 -> 7, ~70s total = 10s/stage)
  useEffect(() => {
    if (!tourRunning) return;
    let idx = MODEL_STAGES.findIndex((s) => s.id === activeId);
    const timer = setInterval(() => {
      idx += 1;
      if (idx >= MODEL_STAGES.length) {
        setTourRunning(false);
        return;
      }
      setActiveId(MODEL_STAGES[idx].id);
    }, 9000);
    return () => clearInterval(timer);
  }, [tourRunning, activeId]);

  const startTour = () => {
    setMode('tour');
    setActiveId(MODEL_STAGES[0].id);
    setTourRunning(true);
  };

  const stopTour = () => {
    setTourRunning(false);
    stopSpeaking();
  };

  const handleListenStage = () => {
    const s = activeStage;
    const text = `${s.title[lang]}. ${s.whatItDoes[lang]} ${s.limitation[lang]}`;
    speakOut(text, lang);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-5 px-3 py-5 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-[#D4E2D0] bg-white p-4 shadow-sm sm:p-5">
        <div>
          <h1 className="text-xl font-extrabold text-[#152815]">
            {lang === 'te' ? '3D పైప్‌లైన్ ఎక్స్‌ప్లోరర్ (/learn)' : '3D Pipeline Explorer (/learn)'}
          </h1>
          <p className="text-xs text-[#4A634A]">
            {lang === 'te'
              ? 'ప్రతి దశ ఎలా పనిచేస్తుందో చూడండి — ఇది వివరణ కోసం మాత్రమే, స్కాన్ లేదా వాయిస్‌ను ఎప్పుడూ అడ్డుకోదు.'
              : 'Optional explainer of all 7 stages from modelRegistry.js. Never blocks Scan or Voice.'}
          </p>
        </div>

        {/* Mode Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={tourRunning ? stopTour : startTour}
            className="min-touch inline-flex items-center gap-1.5 rounded-xl bg-[#1B5E20] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#144718]"
          >
            {tourRunning ? <Square className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            <span>{tourRunning ? 'Stop Tour' : 'Guided Tour (~63s)'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTourRunning(false);
              setMode('free');
            }}
            className={`min-touch rounded-xl px-3.5 py-2 text-xs font-bold ${
              mode === 'free' ? 'bg-[#E9F3E7] text-[#1B5E20]' : 'border border-[#CBD8C7] text-[#2D472D]'
            }`}
          >
            Free Explore
          </button>
          <button
            type="button"
            onClick={() => {
              setTourRunning(false);
              setMode('live');
            }}
            className={`min-touch inline-flex items-center gap-1 rounded-xl px-3.5 py-2 text-xs font-bold ${
              mode === 'live' ? 'bg-amber-100 text-amber-900' : 'border border-[#CBD8C7] text-[#2D472D]'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Live Sync</span>
          </button>
          <button
            type="button"
            onClick={() => setUse2D((v) => !v)}
            className="min-touch inline-flex items-center gap-1 rounded-xl border border-[#CBD8C7] bg-[#FAF6EE] px-3.5 py-2 text-xs font-bold text-[#2D472D]"
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{use2D ? 'Switch to 3D' : '2D Fallback'}</span>
          </button>
        </div>
      </div>

      {/* 3D Canvas or 2D Pipeline Fallback */}
      {!use2D ? (
        <Suspense
          fallback={
            <div className="flex h-72 items-center justify-center rounded-2xl bg-[#0F1F0F] text-sm font-bold text-emerald-200">
              Loading 3D Explorer...
            </div>
          }
        >
          <Pipeline3D
            activeStageId={activeStage.id}
            onSelectStage={(id) => {
              setTourRunning(false);
              setMode('free');
              setActiveId(id);
            }}
          />
        </Suspense>
      ) : (
        <div className="grid gap-2.5 rounded-3xl border border-[#D4E2D0] bg-white p-4 sm:grid-cols-7">
          {MODEL_STAGES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActiveId(s.id)}
              className={`min-touch rounded-2xl border p-3 text-left text-xs font-bold transition ${
                s.id === activeStage.id
                  ? 'border-[#1B5E20] bg-[#E9F3E7] text-[#1B5E20] shadow-xs'
                  : 'border-[#E4ECE1] bg-[#FAF6EE] text-[#2D472D]'
              }`}
            >
              <div>{s.title[lang]}</div>
            </button>
          ))}
        </div>
      )}

      {/* Accessible Stage Selector Strip + Detail Card */}
      <div className="flex flex-wrap gap-2">
        {MODEL_STAGES.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => {
              setTourRunning(false);
              setActiveId(s.id);
            }}
            className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
              s.id === activeStage.id
                ? 'bg-[#1B5E20] text-white'
                : 'border border-[#CBD8C7] bg-white text-[#2D472D] hover:bg-[#E9F3E7]'
            }`}
          >
            {s.title[lang]}
          </button>
        ))}
      </div>

      <article className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold text-[#152815]">{activeStage.title[lang]}</h2>
          <button
            type="button"
            onClick={handleListenStage}
            className="min-touch inline-flex items-center gap-1.5 rounded-xl bg-[#1B5E20] px-4 py-2 text-xs font-bold text-white hover:bg-[#144718]"
          >
            <Volume2 className="h-4 w-4" />
            <span>{lang === 'te' ? 'వినండి' : 'Listen'}</span>
          </button>
        </div>

        <div className="mt-4 grid gap-3 text-sm sm:grid-cols-2">
          <div className="rounded-2xl bg-[#FAF6EE] p-3.5">
            <div className="text-xs font-extrabold uppercase text-[#1B5E20]">What it does</div>
            <p className="mt-1 text-[#1A2E1A]">{activeStage.whatItDoes[lang]}</p>
          </div>
          <div className="rounded-2xl bg-[#FAF6EE] p-3.5">
            <div className="text-xs font-extrabold uppercase text-[#1B5E20]">Example</div>
            <p className="mt-1 text-[#1A2E1A]">{activeStage.example[lang]}</p>
          </div>
          <div className="rounded-2xl bg-[#FAF6EE] p-3.5">
            <div className="text-xs font-extrabold uppercase text-[#1B5E20]">Input → Output</div>
            <p className="mt-1 text-[#1A2E1A]">
              {activeStage.input[lang]} → {activeStage.output[lang]}
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
            <div className="text-xs font-extrabold uppercase text-amber-900">Limitation</div>
            <p className="mt-1 text-amber-950">{activeStage.limitation[lang]}</p>
          </div>
        </div>
      </article>
    </div>
  );
}

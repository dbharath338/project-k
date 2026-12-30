import React, { useState, useEffect } from 'react';
import {
  Camera,
  Upload,
  ShieldCheck,
  AlertTriangle,
  Volume2,
  Square,
  PhoneForwarded,
  Loader2,
  CheckCircle2,
  XCircle,
  Sparkles,
} from 'lucide-react';
import { getDemoImages, predictLeaf, saveHistory, askVoice } from '../services/api';
import { speakOut, stopSpeaking } from '../utils/speech';

export default function ScanLeaf({ lang, context, setContext, onSaveLocalHistory, onPipelineStage }) {
  const [file, setFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [cropHint, setCropHint] = useState(context?.crop_hint || 'tomato');
  const [demoList, setDemoList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [speaking, setSpeaking] = useState(false);
  const [careQuery, setCareQuery] = useState('');
  const [careReply, setCareReply] = useState('');

  useEffect(() => {
    getDemoImages()
      .then((res) => setDemoList(res.images || []))
      .catch(() => {});
  }, []);

  const handleFileSelect = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    setFile(selected);
    setPreviewUrl(URL.createObjectURL(selected));
    setResult(null);
    setErrorMsg('');
    onPipelineStage?.('leaf_input');
  };

  const handleUseDemoImage = async (filename) => {
    setErrorMsg('');
    setResult(null);
    const url = `/api/demo-images/${encodeURIComponent(filename)}`;
    const blob = await fetch(url).then((r) => r.blob());
    const demoFile = new File([blob], filename, { type: 'image/jpeg' });
    setFile(demoFile);
    setPreviewUrl(url);
    if (filename.toLowerCase().includes('potato')) setCropHint('potato');
    else if (filename.toLowerCase().includes('pepper')) setCropHint('pepper');
    else setCropHint('tomato');
    onPipelineStage?.('leaf_input');
  };

  const handleAnalyze = async () => {
    if (!file) return;
    setLoading(true);
    setErrorMsg('');
    onPipelineStage?.('image_prep');
    try {
      const data = await predictLeaf(file, cropHint);
      setResult(data);
      setContext((prev) => ({ ...prev, crop_hint: cropHint, last_prediction: data }));
      onPipelineStage?.(data.status === 'prediction' ? 'checked_kb' : 'safety_check');
      const record = {
        id: Date.now(),
        crop: data.crop || cropHint,
        status: data.status,
        predicted_class: data.predicted_class,
        confidence: data.confidence,
        display_name: data.advisory?.display_name?.[lang] || data.status,
        created_at: new Date().toISOString(),
      };
      onSaveLocalHistory?.(record);
      saveHistory(record).catch(() => {});
    } catch (err) {
      setErrorMsg(err.message || 'Analysis failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleListen = () => {
    if (!result) return;
    const adv = result.advisory;
    const text =
      lang === 'te'
        ? `${adv?.display_name?.te || ''}. ${result.message?.te || ''} ${adv?.next_steps?.te || ''}`
        : `${adv?.display_name?.en || ''}. ${result.message?.en || ''} ${adv?.next_steps?.en || ''}`;
    onPipelineStage?.('voice_tts');
    speakOut(text, lang, () => setSpeaking(true), () => setSpeaking(false));
  };

  const statusBadge = (status) => {
    if (status === 'prediction') return 'bg-emerald-100 text-emerald-800 border-emerald-200';
    if (status === 'retake') return 'bg-amber-100 text-amber-900 border-amber-200';
    return 'bg-rose-100 text-rose-800 border-rose-200';
  };

  return (
    <div className="mx-auto grid max-w-6xl gap-6 px-3 py-5 sm:px-6 lg:grid-cols-12">
      <section className="space-y-4 lg:col-span-5">
        <div className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm">
          <h1 className="text-xl font-extrabold text-[#152815]">
            {lang === 'te' ? 'ఆకు ఫోటో స్కాన్' : 'Scan Plant Leaf'}
          </h1>
          <p className="mt-1 text-xs text-[#4A634A]">
            {lang === 'te'
              ? 'పగటి వెలుతురులో ఒక ఆకు ఫ్రేమ్ నిండా కనిపించేలా ఫోటో తీయండి (JPG/PNG, max 10MB).'
              : 'Upload or capture a clear daylight leaf photo, or pick a real PlantVillage demo leaf below.'}
          </p>

          <div className="mt-4">
            <label className="block text-xs font-bold text-[#355235]">Crop Hint (Gate 2)</label>
            <select
              value={cropHint}
              onChange={(e) => setCropHint(e.target.value)}
              className="min-touch mt-1 w-full rounded-xl border border-[#C6D5C2] bg-[#FAF6EE] px-3 text-sm font-semibold"
            >
              <option value="tomato">Tomato (టమాటా)</option>
              <option value="potato">Potato (బంగాళాదుంప)</option>
              <option value="pepper">Pepper Bell / Chilli (మిరప)</option>
            </select>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-3">
            <label className="min-touch flex cursor-pointer items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-[#1B5E20] bg-[#E9F3E7] px-3 py-3 text-sm font-bold text-[#1B5E20]">
              <Camera className="h-4 w-4" />
              <span>{lang === 'te' ? 'కెమెరా' : 'Camera'}</span>
              <input type="file" accept="image/jpeg,image/png" capture="environment" onChange={handleFileSelect} className="hidden" />
            </label>
            <label className="min-touch flex cursor-pointer items-center justify-center gap-2 rounded-2xl border border-[#C6D5C2] bg-[#FAF6EE] px-3 py-3 text-sm font-bold text-[#2D472D]">
              <Upload className="h-4 w-4" />
              <span>{lang === 'te' ? 'అప్‌లోడ్' : 'Upload'}</span>
              <input type="file" accept="image/jpeg,image/png" onChange={handleFileSelect} className="hidden" />
            </label>
          </div>

          {/* Demo Leaf Gallery */}
          {demoList.length > 0 && (
            <div className="mt-4">
              <div className="mb-1.5 flex items-center gap-1 text-xs font-bold text-[#355235]">
                <Sparkles className="h-3.5 w-3.5 text-amber-600" />
                <span>{lang === 'te' ? 'ఉదాహరణ ఆకు ఫోటోలు (ఒక క్లిక్‌తో పరీక్షించండి)' : 'Quick Test: Real Demo Leaf Photos'}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {demoList.map((name) => (
                  <button
                    key={name}
                    type="button"
                    onClick={() => handleUseDemoImage(name)}
                    className="rounded-full border border-[#C6D5C2] bg-[#FAF6EE] px-2.5 py-1 text-[11px] font-semibold text-[#2D472D] hover:bg-[#E9F3E7]"
                  >
                    {name.replace('.jpeg', '')}
                  </button>
                ))}
              </div>
            </div>
          )}

          {previewUrl && (
            <div className="mt-4 overflow-hidden rounded-2xl border border-[#D4E2D0] bg-black/5">
              <img src={previewUrl} alt="Leaf preview" className="max-h-60 w-full object-contain" />
            </div>
          )}

          {errorMsg && (
            <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800">{errorMsg}</div>
          )}

          <button
            type="button"
            onClick={handleAnalyze}
            disabled={!file || loading}
            className="min-touch mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[#1B5E20] px-5 py-3.5 text-base font-extrabold text-white shadow-sm hover:bg-[#144718] disabled:opacity-50"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : null}
            <span>{loading ? (lang === 'te' ? 'పరిశీలిస్తున్నాము...' : 'Analyzing...') : lang === 'te' ? 'ఆకును విశ్లేషించండి' : 'Analyze Leaf'}</span>
          </button>
        </div>
      </section>

      <section className="lg:col-span-7">
        {!result ? (
          <div className="flex h-full flex-col items-center justify-center rounded-3xl border border-dashed border-[#C6D5C2] bg-white/70 p-8 text-center">
            <ShieldCheck className="h-12 w-12 text-[#1B5E20]/60" />
            <h2 className="mt-3 text-base font-bold text-[#152815]">3-Gate Safety Screening Result</h2>
            <p className="mt-1 max-w-md text-xs text-[#4A634A]">
              Gate 1 (Quality) → Gate 2 (Crop Match) → Gate 3 (Confidence ≥ 0.60) → Reviewed TE+EN Knowledge Base.
            </p>
          </div>
        ) : (
          <div className="space-y-4 rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`inline-block rounded-full border px-3 py-1 text-xs font-extrabold uppercase ${statusBadge(result.status)}`}>
                    {result.status}
                  </span>
                  {result.severity && (
                    <span className="inline-block rounded-full bg-slate-100 px-3 py-1 text-xs font-bold uppercase text-slate-700">
                      Severity: {result.severity}
                    </span>
                  )}
                </div>
                <h2 className="mt-2 text-xl font-extrabold text-[#152815]">
                  {result.advisory?.display_name?.[lang] || result.status}
                </h2>
                <p className="text-xs font-medium text-[#5A755A]">
                  Model: {result.model_version}
                  {result.confidence != null && ` · Confidence: ${Math.round(result.confidence * 100)}%`}
                </p>
              </div>
              <button
                type="button"
                onClick={speaking ? stopSpeaking : handleListen}
                className="min-touch inline-flex items-center gap-1.5 rounded-xl bg-[#1B5E20] px-4 py-2 text-xs font-bold text-white"
              >
                {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                <span>{speaking ? 'Stop' : lang === 'te' ? 'వినండి' : 'Listen'}</span>
              </button>
            </div>

            <div className="rounded-2xl bg-[#FAF6EE] p-3.5 text-sm font-medium text-[#1A2E1A]">{result.message?.[lang]}</div>

            <div className="grid gap-2.5 sm:grid-cols-3">
              {[
                { label: 'Gate 1: Quality', gate: result.gates?.gate1_quality },
                { label: 'Gate 2: Crop Match', gate: result.gates?.gate2_crop_match },
                { label: 'Gate 3: Confidence', gate: result.gates?.gate3_confidence },
              ].map((g) => (
                <div key={g.label} className="rounded-2xl border border-[#E4ECE1] p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-[#152815]">
                    {g.gate?.passed ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-amber-600" />}
                    <span>{g.label}</span>
                  </div>
                  {g.gate?.metrics && (
                    <div className="mt-1.5 text-[11px] text-[#4A634A]">
                      {g.gate.metrics.width}×{g.gate.metrics.height}px · Luma {g.gate.metrics.brightness} · Sharp {g.gate.metrics.sharpness}
                    </div>
                  )}
                  {g.gate?.reason && <div className="mt-1 text-[11px] text-[#4A634A]">{g.gate.reason}</div>}
                </div>
              ))}
            </div>

            {result.advisory && (
              <div className="space-y-3 border-t border-[#E4ECE1] pt-4 text-sm">
                <div>
                  <h3 className="text-xs font-extrabold uppercase text-[#1B5E20]">Symptoms</h3>
                  <p className="mt-1">{result.advisory.symptoms?.[lang]}</p>
                </div>
                <div>
                  <h3 className="text-xs font-extrabold uppercase text-[#1B5E20]">Safe Prevention (No Chemicals)</h3>
                  <p className="mt-1">{result.advisory.prevention?.[lang]}</p>
                </div>
                <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3">
                  <div className="flex items-center gap-1.5 text-xs font-extrabold text-amber-900">
                    <PhoneForwarded className="h-4 w-4" />
                    <span>Next Steps & Expert Escalation</span>
                  </div>
                  <p className="mt-1 text-xs text-amber-950">{result.advisory.next_steps?.[lang]}</p>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[#5A755A]">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>Source: {result.advisory.source} · Decision support only.</span>
                </div>

                {/* Scan + Care Chat */}
                <div className="mt-3 rounded-2xl border border-[#D4E2D0] bg-[#FAF6EE] p-3.5">
                  <div className="text-xs font-extrabold text-[#1B5E20]">
                    {lang === 'te' ? 'ఈ ఫలితం గురించి సందేహం అడగండి (Care Chat)' : 'Ask a Follow-up Care Question'}
                  </div>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {(lang === 'te'
                      ? ['లక్షణాలు ఏమిటి?', 'సురక్షిత నివారణ ఏమిటి?', 'అధికారి సహాయం కావాలి']
                      : ['Explain symptoms', 'Safe prevention?', 'Expert help']
                    ).map((q) => (
                      <button
                        key={q}
                        type="button"
                        onClick={async () => {
                          const r = await askVoice(q, { ...context, language: lang, last_prediction: result });
                          setCareReply(r.reply);
                          speakOut(r.reply, lang);
                        }}
                        className="rounded-full border border-[#C6D5C2] bg-white px-3 py-1 text-xs font-semibold text-[#1B5E20] hover:bg-[#E9F3E7]"
                      >
                        {q}
                      </button>
                    ))}
                  </div>
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!careQuery.trim()) return;
                      const r = await askVoice(careQuery, { ...context, language: lang, last_prediction: result });
                      setCareReply(r.reply);
                      setCareQuery('');
                      speakOut(r.reply, lang);
                    }}
                    className="mt-2 flex gap-2"
                  >
                    <input
                      type="text"
                      value={careQuery}
                      onChange={(e) => setCareQuery(e.target.value)}
                      placeholder={lang === 'te' ? 'ప్రశ్న టైప్ చేయండి...' : 'Ask about symptoms or prevention...'}
                      className="min-touch w-full rounded-xl border border-[#C6D5C2] bg-white px-3 text-xs"
                    />
                    <button type="submit" className="min-touch rounded-xl bg-[#1B5E20] px-4 text-xs font-bold text-white">
                      {lang === 'te' ? 'అడుగు' : 'Ask'}
                    </button>
                  </form>
                  {careReply && (
                    <div className="mt-2 rounded-xl bg-white p-2.5 text-xs font-medium text-[#152815]">
                      {careReply}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

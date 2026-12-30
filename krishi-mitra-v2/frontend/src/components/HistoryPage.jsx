import React from 'react';
import { History, CloudOff, CloudSun, WifiOff, Trash2 } from 'lucide-react';

export default function HistoryPage({ lang, localHistory, onClearHistory }) {
  return (
    <div className="mx-auto max-w-5xl space-y-6 px-3 py-5 sm:px-6">
      {/* Local Device Demo History */}
      <section className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
              <History className="h-3.5 w-3.5" />
              {lang === 'te' ? 'లోకల్ డివైస్ డెమో మాత్రమే' : 'Local Device Demo (No Cloud Account)'}
            </span>
            <h1 className="mt-2 text-xl font-extrabold text-[#152815]">
              {lang === 'te' ? 'ఇటీవలి స్కాన్ చరిత్ర' : 'Recent Scan History'}
            </h1>
          </div>

          {localHistory.length > 0 && (
            <button
              type="button"
              onClick={onClearHistory}
              className="min-touch inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-bold text-rose-700 hover:bg-rose-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>{lang === 'te' ? 'క్లియర్ చేయి' : 'Clear Local'}</span>
            </button>
          )}
        </div>

        {localHistory.length === 0 ? (
          <p className="mt-4 text-sm text-[#4A634A]">
            {lang === 'te'
              ? 'ఇంకా ఏ స్కాన్ ఫలితాలు లేవు. ఆకు ఫోటో స్కాన్ చేసిన తర్వాత అవి ఈ ఫోన్‌లో సేవ్ అవుతాయి.'
              : 'No scans saved on this device yet. Scan a leaf photo to see local history here.'}
          </p>
        ) : (
          <div className="mt-4 space-y-2.5">
            {localHistory.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#E4ECE1] bg-[#FAF6EE] p-3.5 text-sm"
              >
                <div>
                  <div className="font-bold text-[#152815]">{item.display_name}</div>
                  <div className="text-xs text-[#4A634A]">
                    Crop: {item.crop} · Status: {item.status}
                  </div>
                </div>
                <div className="text-xs text-[#5A755A]">
                  {new Date(item.created_at).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Roadmap / Coming Soon Features (F9 - F11 per PDF §7) */}
      <section className="space-y-3">
        <h2 className="text-sm font-extrabold uppercase tracking-wider text-[#4A634A]">
          {lang === 'te' ? 'రోడ్‌మ్యాప్ ఫీచర్లు (త్వరలో వస్తున్నాయి)' : 'Roadmap Features (F9–F11 Coming Soon)'}
        </h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              icon: CloudOff,
              title: 'F9 · Cloud Farmer History',
              desc: 'Sync reports across devices with FPO / extension worker accounts.',
            },
            {
              icon: CloudSun,
              title: 'F10 · Hyperlocal Weather Risk',
              desc: 'Humidity & rain alerts for blight-prone days.',
            },
            {
              icon: WifiOff,
              title: 'F11 · Offline Lite Mode',
              desc: 'On-device TFLite leaf screening in zero-network fields.',
            },
          ].map((card) => {
            const Icon = card.icon;
            return (
              <div
                key={card.title}
                className="rounded-2xl border border-dashed border-[#C6D5C2] bg-white/60 p-4 opacity-70"
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5 text-[#4A634A]" />
                  <span className="rounded-full bg-gray-200 px-2.5 py-0.5 text-[10px] font-bold uppercase text-gray-700">
                    Roadmap
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold text-[#152815]">{card.title}</div>
                <p className="mt-1 text-xs text-[#4A634A]">{card.desc}</p>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

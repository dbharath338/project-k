import React, { useState, useEffect } from 'react';
import { Droplets, Landmark, TrendingUp, ExternalLink } from 'lucide-react';
import { adviseIrrigation, getSchemesAndMandi } from '../services/api';

export default function FarmTools({ lang }) {
  const [temp, setTemp] = useState(31);
  const [moisture, setMoisture] = useState(40);
  const [rain, setRain] = useState(false);
  const [irrResult, setIrrResult] = useState(null);
  const [schemesData, setSchemesData] = useState({ schemes: [], mandi_reference: [] });

  useEffect(() => {
    getSchemesAndMandi()
      .then((d) => setSchemesData(d))
      .catch(() => {});
  }, []);

  const handleIrrigationCheck = async (e) => {
    e.preventDefault();
    const res = await adviseIrrigation({ temperature: temp, soil_moisture: moisture, rain_expected: rain });
    setIrrResult(res);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 px-3 py-5 sm:px-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Smart Irrigation Advisor */}
        <section className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm lg:col-span-5">
          <div className="flex items-center gap-2 text-base font-extrabold text-[#1B5E20]">
            <Droplets className="h-5 w-5" />
            <span>{lang === 'te' ? 'స్మార్ట్ నీటిపారుదల సలహా' : 'Smart Irrigation Advisor'}</span>
          </div>
          <p className="mt-1 text-xs text-[#4A634A]">
            {lang === 'te'
              ? 'ఉష్ణోగ్రత, నేల తేమ మరియు వర్షం అంచనా ఆధారంగా నీటి సలహా.'
              : 'Schedule watering safely using temperature, soil moisture, and rain forecast.'}
          </p>

          <form onSubmit={handleIrrigationCheck} className="mt-4 space-y-3 text-sm">
            <div>
              <label className="block text-xs font-bold text-[#355235]">Temperature (°C): {temp}°C</label>
              <input
                type="range"
                min="10"
                max="48"
                value={temp}
                onChange={(e) => setTemp(Number(e.target.value))}
                className="w-full accent-[#1B5E20]"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-[#355235]">Soil Moisture (%): {moisture}%</label>
              <input
                type="range"
                min="5"
                max="95"
                value={moisture}
                onChange={(e) => setMoisture(Number(e.target.value))}
                className="w-full accent-[#1B5E20]"
              />
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-[#2D472D]">
              <input
                type="checkbox"
                checked={rain}
                onChange={(e) => setRain(e.target.checked)}
                className="h-4 w-4 accent-[#1B5E20]"
              />
              <span>{lang === 'te' ? 'వర్షం వచ్చే అవకాశం ఉంది' : 'Rain expected today'}</span>
            </label>
            <button
              type="submit"
              className="min-touch w-full rounded-2xl bg-[#1B5E20] px-4 py-3 text-sm font-extrabold text-white hover:bg-[#144718]"
            >
              {lang === 'te' ? 'నీటి సలహా పొందండి' : 'Check Irrigation Advice'}
            </button>
          </form>

          {irrResult && (
            <div className="mt-4 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-semibold text-emerald-950">
              <div className="uppercase text-emerald-800">Status: {irrResult.status}</div>
              <p className="mt-1">{irrResult.advice?.[lang]}</p>
            </div>
          )}
        </section>

        {/* Govt Schemes + Mandi Reference */}
        <section className="space-y-4 lg:col-span-7">
          <div className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-base font-extrabold text-[#1B5E20]">
              <Landmark className="h-5 w-5" />
              <span>{lang === 'te' ? 'రైతు ప్రభుత్వ పథకాలు' : 'Farmer Government Schemes'}</span>
            </div>
            <div className="mt-3 space-y-2.5">
              {(schemesData.schemes || []).map((s) => (
                <div key={s.id} className="rounded-2xl border border-[#E4ECE1] bg-[#FAF6EE] p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-extrabold text-[#152815]">{s.name?.[lang]}</span>
                    <a
                      href={s.link}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 font-bold text-[#1B5E20] hover:underline"
                    >
                      <span>Portal</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                  <p className="mt-1 font-semibold text-[#2D472D]">{s.benefit?.[lang]}</p>
                  <p className="mt-0.5 text-[#5A755A]">{s.eligibility?.[lang]}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-base font-extrabold text-[#1B5E20]">
              <TrendingUp className="h-5 w-5" />
              <span>{lang === 'te' ? 'మండీ ధరల సూచన (ఉదాహరణ)' : 'Mandi & MSP Reference (Illustrative)'}</span>
            </div>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
              {(schemesData.mandi_reference || []).map((m) => (
                <div key={m.crop} className="rounded-2xl border border-[#E4ECE1] bg-[#FAF6EE] p-3 text-xs">
                  <div className="font-extrabold text-[#152815]">{m.crop}</div>
                  <div className="mt-1 text-sm font-extrabold text-[#1B5E20]">{m.msp_or_modal}</div>
                  <div className="mt-0.5 text-[11px] text-[#5A755A]">{m.market}</div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

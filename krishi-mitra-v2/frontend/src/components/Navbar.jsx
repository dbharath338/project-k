import React from 'react';
import { Mic, Camera, PhoneCall, Wrench, History, HelpCircle, Sprout } from 'lucide-react';

const NAV_ITEMS = [
  { id: 'home', icon: Mic, label: { en: 'Voice', te: 'మాట్లాడు' } },
  { id: 'scan', icon: Camera, label: { en: 'Scan', te: 'ఫోటో' } },
  { id: 'call', icon: PhoneCall, label: { en: 'Call', te: 'కాల్' } },
  { id: 'tools', icon: Wrench, label: { en: 'Tools', te: 'సెంటర్' } },
  { id: 'history', icon: History, label: { en: 'History', te: 'చరిత్ర' } },
  { id: 'about', icon: HelpCircle, label: { en: 'Help', te: 'సహాయం' } },
];

export default function Navbar({ page, setPage, lang, setLang, backendOk }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#D8E2D5] bg-[#FAF6EE]/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
        <button onClick={() => setPage('home')} className="flex items-center gap-2 text-left">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1B5E20] text-white shadow-sm">
            <Sprout className="h-5 w-5" />
          </span>
          <div>
            <div className="text-base font-extrabold leading-tight text-[#1B5E20] sm:text-lg">
              Krishi Mitra v2
            </div>
            <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#4A634A]">
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  backendOk === true ? 'bg-emerald-600' : backendOk === false ? 'bg-red-500' : 'bg-amber-500'
                }`}
              />
              <span>{backendOk === true ? (lang === 'te' ? 'సిద్ధం' : 'API Ready') : backendOk === false ? 'Offline' : '...'}</span>
            </div>
          </div>
        </button>

        <nav className="hidden items-center gap-1 md:flex" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = page === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setPage(item.id)}
                className={`min-touch flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold transition ${
                  active ? 'bg-[#1B5E20] text-white shadow-sm' : 'text-[#2D472D] hover:bg-[#E8F0E5]'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span>{item.label[lang]}</span>
              </button>
            );
          })}
        </nav>

        <div className="flex items-center rounded-xl border border-[#C7D6C3] bg-white p-1">
          <button
            onClick={() => setLang('te')}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-bold ${
              lang === 'te' ? 'bg-[#1B5E20] text-white' : 'text-[#355235]'
            }`}
          >
            తెలుగు
          </button>
          <button
            onClick={() => setLang('en')}
            className={`min-h-[38px] rounded-lg px-3 text-xs font-bold ${
              lang === 'en' ? 'bg-[#1B5E20] text-white' : 'text-[#355235]'
            }`}
          >
            EN
          </button>
        </div>
      </div>

      <nav className="grid grid-cols-6 border-t border-[#E4ECE1] bg-white md:hidden" aria-label="Mobile">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = page === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setPage(item.id)}
              className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 py-1 text-[10px] font-semibold ${
                active ? 'bg-[#E9F3E7] text-[#1B5E20]' : 'text-[#4A634A]'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.label[lang]}</span>
            </button>
          );
        })}
      </nav>
    </header>
  );
}

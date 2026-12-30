import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import VoiceHome from './components/VoiceHome';
import ScanLeaf from './components/ScanLeaf';
import CallPrototype from './components/CallPrototype';
import FarmTools from './components/FarmTools';
import HistoryPage from './components/HistoryPage';
import AboutHelp from './components/AboutHelp';
import { checkHealth } from './services/api';

const STORAGE_KEY = 'krishi_mitra_v2_history';

export default function App() {
  const [page, setPage] = useState('home');
  const [lang, setLang] = useState('te');
  const [backendOk, setBackendOk] = useState(null);
  const [liveStageId, setLiveStageId] = useState('voice_nlu');
  const [context, setContext] = useState({
    language: 'te',
    crop_hint: '',
    symptom_text: '',
    duration_text: '',
    affected_part: '',
    last_prediction: null,
  });

  const [localHistory, setLocalHistory] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    } catch {
      return [];
    }
  });

  useEffect(() => {
    checkHealth()
      .then(() => setBackendOk(true))
      .catch(() => setBackendOk(false));
  }, []);

  const handleSaveLocalHistory = (record) => {
    setLocalHistory((prev) => {
      const next = [record, ...prev].slice(0, 25);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const handleClearHistory = () => {
    localStorage.removeItem(STORAGE_KEY);
    setLocalHistory([]);
  };

  return (
    <div className="min-h-screen bg-[#FAF6EE]">
      <Navbar
        page={page}
        setPage={setPage}
        lang={lang}
        setLang={(nextLang) => {
          setLang(nextLang);
          setContext((c) => ({ ...c, language: nextLang }));
        }}
        backendOk={backendOk}
      />

      <main className="pb-12">
        {page === 'home' && (
          <VoiceHome
            lang={lang}
            context={context}
            setContext={setContext}
            onNavigate={setPage}
            onPipelineStage={setLiveStageId}
          />
        )}
        {page === 'scan' && (
          <ScanLeaf
            lang={lang}
            context={context}
            setContext={setContext}
            onSaveLocalHistory={handleSaveLocalHistory}
            onPipelineStage={setLiveStageId}
          />
        )}
        {page === 'call' && (
          <CallPrototype
            lang={lang}
            setLang={setLang}
            context={context}
            setContext={setContext}
            onNavigate={setPage}
          />
        )}
        {page === 'tools' && <FarmTools lang={lang} />}
        {page === 'history' && (
          <HistoryPage
            lang={lang}
            localHistory={localHistory}
            onClearHistory={handleClearHistory}
          />
        )}
        {page === 'about' && <AboutHelp lang={lang} />}
      </main>
    </div>
  );
}

import React from 'react';
import { ShieldAlert, Lock, PhoneForwarded, CheckCircle2 } from 'lucide-react';

export default function AboutHelp({ lang }) {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-3 py-5 sm:px-6">
      <section className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm sm:p-6">
        <h1 className="text-xl font-extrabold text-[#152815]">
          {lang === 'te' ? 'సహాయం, పరిమితులు & గోప్యత' : 'About, Limitations & Privacy'}
        </h1>
        <p className="mt-2 text-sm text-[#2D472D]">
          {lang === 'te'
            ? 'కృషి మిత్ర AI అనేది రైతులకు సహాయపడే వాయిస్-ఫస్ట్ నిర్ణయ సహాయక వ్యవస్థ మాత్రమే. ఇది తుది వైద్య నిర్ధారణ కాదు మరియు ఎటువంటి రసాయన మందుల పేర్లు లేదా మోతాదులను సూచించదు.'
            : 'Krishi Mitra AI is a voice-first crop decision-support assistant. It is NOT a final diagnosis and never invents pesticide names or dosages.'}
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-[#FAF6EE] p-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-[#1B5E20]">
              <CheckCircle2 className="h-4 w-4" />
              <span>Supported MVP Classes (Tomato)</span>
            </div>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[#2D472D]">
              <li>Tomato Early Blight</li>
              <li>Tomato Late Blight</li>
              <li>Tomato Bacterial Spot</li>
              <li>Tomato Yellow Leaf Curl Virus</li>
              <li>Healthy Tomato Leaf</li>
            </ul>
          </div>

          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex items-center gap-2 text-sm font-extrabold text-amber-900">
              <ShieldAlert className="h-4 w-4" />
              <span>Honest Limitations</span>
            </div>
            <p className="mt-2 text-xs text-amber-950">
              Lab accuracy (&gt;99% on PlantVillage) does not equal field accuracy. Without a trained
              field-tuned <code>.keras</code> model loaded, Krishi Mitra returns{' '}
              <strong>Uncertain</strong> rather than fabricating a label.
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-3xl border border-[#D4E2D0] bg-white p-5 shadow-sm sm:p-6">
        <div className="flex items-center gap-2 text-base font-extrabold text-[#1B5E20]">
          <Lock className="h-4 w-4" />
          <span>{lang === 'te' ? 'గోప్యత (Privacy)' : 'Privacy & Data Handling'}</span>
        </div>
        <p className="mt-2 text-xs text-[#2D472D]">
          {lang === 'te'
            ? 'మైక్రోఫోన్ అనుమతి అడిగిన తర్వాతే ఆడియో వినబడుతుంది. డిఫాల్ట్‌గా మీ వాయిస్ ఆడియో సర్వర్‌లో సేవ్ చేయబడదు. API కీలు బ్యాకెండ్‌లో మాత్రమే ఉంటాయి.'
            : 'Microphone permission is requested first. No raw audio is stored on the server by default. All API keys remain strictly on the backend.'}
        </p>
      </section>

      <section className="rounded-3xl border border-[#D4E2D0] bg-[#1B5E20] p-5 text-white shadow-sm sm:p-6">
        <div className="flex items-center gap-2 text-base font-extrabold">
          <PhoneForwarded className="h-5 w-5" />
          <span>{lang === 'te' ? 'నిపుణుల సహాయం (Expert Escalation)' : 'Expert Escalation'}</span>
        </div>
        <p className="mt-2 text-sm text-emerald-100">
          {lang === 'te'
            ? 'సందేహం ఉన్నా లేదా మందుల వివరాలు కావాలన్నా వెంటనే మీ మండల వ్యవసాయ అధికారిని, సమీప కె.వి.కె (KVK) ను లేదా కిసాన్ కాల్ సెంటర్ (1800-180-1551) ను సంప్రదించండి.'
            : 'For confirmed diagnosis or treatment prescriptions, contact your Mandal Agriculture Officer, nearest Krishi Vigyan Kendra (KVK), or Kissan Call Centre: 1800-180-1551.'}
        </p>
      </section>
    </div>
  );
}

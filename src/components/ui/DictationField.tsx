import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface SpeechRecognitionEventLike {
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      [index: number]: { transcript: string };
    };
  };
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

function getSpeechRecognitionCtor(): (new () => SpeechRecognitionLike) | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

interface DictationFieldProps {
  value: string;
  onChange: (next: string) => void;
  multiline?: boolean;
  placeholder?: string;
  type?: 'text' | 'number' | 'date';
  className?: string;
  id?: string;
}

export const DictationField: React.FC<DictationFieldProps> = ({
  value,
  onChange,
  multiline = false,
  placeholder,
  type = 'text',
  className = '',
  id,
}) => {
  const { t } = useTranslation();
  const [focused, setFocused] = useState(false);
  const [listening, setListening] = useState(false);
  const [offlineNote, setOfflineNote] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const blurTimerRef = useRef<number | null>(null);

  const supportsSpeech = Boolean(getSpeechRecognitionCtor()) && type !== 'date';

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    };
  }, []);

  const toggleDictation = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      setOfflineNote(true);
      window.setTimeout(() => setOfflineNote(false), 3500);
      return;
    }

    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    try {
      const rec = new Ctor();
      rec.lang = 'es-VE';
      rec.continuous = false;
      rec.interimResults = false;
      rec.onresult = (ev) => {
        let spoken = '';
        for (let i = 0; i < ev.results.length; i++) {
          spoken += ev.results[i][0]?.transcript ?? '';
        }
        const trimmed = spoken.trim();
        if (trimmed) {
          onChange(value ? `${value} ${trimmed}` : trimmed);
        }
      };
      rec.onerror = () => {
        setListening(false);
        setOfflineNote(true);
        window.setTimeout(() => setOfflineNote(false), 3000);
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const handleFocus = () => {
    if (blurTimerRef.current) window.clearTimeout(blurTimerRef.current);
    setFocused(true);
  };

  const handleBlur = () => {
    blurTimerRef.current = window.setTimeout(() => {
      if (!listening) setFocused(false);
    }, 220);
  };

  const baseClass = `w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none focus:ring-1 focus:ring-slate-900 ${
    focused && supportsSpeech ? 'pr-10' : ''
  } ${className}`;

  return (
    <div className="relative">
      {multiline ? (
        <textarea
          id={id}
          rows={3}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          className={baseClass}
        />
      ) : (
        <input
          id={id}
          type={type}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder={placeholder}
          className={baseClass}
        />
      )}

      {focused && supportsSpeech && (
        <button
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={toggleDictation}
          title={listening ? t('editor.listening') : t('editor.dictate')}
          className={`absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded-md transition ${
            listening
              ? 'bg-red-600 text-white animate-pulse'
              : 'bg-slate-100 text-slate-600 hover:bg-slate-200 hover:text-slate-900'
          }`}
        >
          {listening ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
        </button>
      )}

      {offlineNote && (
        <p className="mt-1 text-xs text-amber-700">{t('editor.dictationOfflineHint')}</p>
      )}
    </div>
  );
};

'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useI18n } from '@/lib/i18n/context';
import { GlassCard } from '../ui/GlassCard';
import { MessageSquare, Mic, MicOff, Send, X, Volume2, VolumeX, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';

interface Message {
  sender: 'user' | 'assistant';
  text: string;
  citation?: string;
}

export function AssistantPanel() {
  const { t, lang } = useI18n();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<Message[]>([
    { sender: 'assistant', text: 'Hello! I am your Arogya Assistant. How can I help optimize district health resources today?' }
  ]);
  const [loading, setLoading] = useState(false);
  const [listening, setListening] = useState(false);
  const [voiceOn, setVoiceOn] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  // Init Web Speech STT
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const rec = new SpeechRecognition();
        rec.continuous = false;
        rec.interimResults = false;
        rec.lang = lang === 'hi' ? 'hi-IN' : lang === 'te' ? 'te-IN' : lang === 'ta' ? 'ta-IN' : lang === 'kn' ? 'kn-IN' : lang === 'ml' ? 'ml-IN' : 'en-IN';

        rec.onresult = (event: any) => {
          const resultText = event.results[0][0].transcript;
          setQuery(resultText);
          setListening(false);
          handleSend(resultText);
        };

        rec.onerror = () => {
          setListening(false);
          toast.error('Voice input error. Try typing.');
        };

        rec.onend = () => {
          setListening(false);
        };

        recognitionRef.current = rec;
      }
    }
  }, [lang]);

  const speakText = (text: string) => {
    if (!voiceOn || typeof window === 'undefined') return;
    window.speechSynthesis.cancel();
    const cleanText = text.replace(/\[.*?\]\:\s*/, ''); // strip prefix [Hindi translation...]
    const utterance = new SpeechSynthesisUtterance(cleanText);
    utterance.lang = lang === 'hi' ? 'hi-IN' : lang === 'te' ? 'te-IN' : lang === 'ta' ? 'ta-IN' : lang === 'kn' ? 'kn-IN' : lang === 'ml' ? 'ml-IN' : 'en-US';
    window.speechSynthesis.speak(utterance);
  };

  const toggleListening = () => {
    if (!recognitionRef.current) {
      toast.error('Speech recognition not supported in this browser.');
      return;
    }

    if (listening) {
      recognitionRef.current.stop();
      setListening(false);
    } else {
      setListening(true);
      recognitionRef.current.start();
    }
  };

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || query;
    if (!text.trim()) return;

    setMessages((prev) => [...prev, { sender: 'user', text }]);
    if (!textToSend) setQuery('');
    setLoading(true);

    try {
      const res = await fetch('/api/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: text, language: lang }),
      });

      if (res.ok) {
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          { sender: 'assistant', text: data.answer, citation: data.citation }
        ]);
        speakText(data.answer);
      } else {
        toast.error('Assistant could not process request.');
      }
    } catch {
      toast.error('Network error keying assistant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      {/* Trigger floating orb launcher */}
      <button
        onClick={() => setOpen(!open)}
        className="assistant-orb flex items-center justify-center text-white"
        aria-label="Open Assistant Chat"
        aria-expanded={open}
      >
        {open ? <X size={24} /> : <MessageSquare size={24} />}
      </button>

      {/* Main chat window */}
      {open && (
        <GlassCard className="assistant-panel p-4 flex flex-col glass-strong border border-white/20 shadow-2xl h-[500px]" hover={false}>
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[var(--glass-border)] mb-3">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-[var(--accent-primary)] text-white">
                <Sparkles size={16} />
              </div>
              <div>
                <h3 className="font-heading text-sm font-bold text-[var(--text-primary)]">Arogya Assistant</h3>
                <span className="text-[10px] text-[var(--accent-primary)] font-medium">NLP Resource Copilot</span>
              </div>
            </div>
            <div className="flex items-center gap-1.5">
              {/* Voice toggle */}
              <button
                onClick={() => setVoiceOn(!voiceOn)}
                className={`p-1.5 rounded-lg border transition-colors btn-glass btn-sm ${voiceOn ? 'text-[var(--accent-primary)]' : 'text-[var(--text-secondary)]'}`}
                title={voiceOn ? t('assistant.voiceOn') : t('assistant.voiceOff')}
              >
                {voiceOn ? <Volume2 size={15} /> : <VolumeX size={15} />}
              </button>
              <button onClick={() => setOpen(false)} className="p-1 rounded hover:bg-white/10 text-[var(--text-secondary)]">
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto space-y-3 pr-1 pb-2 scroll-chat">
            {messages.map((m, idx) => (
              <div key={idx} className={`flex flex-col ${m.sender === 'user' ? 'items-end' : 'items-start'}`}>
                <div
                  className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm ${
                    m.sender === 'user'
                      ? 'bg-[var(--accent-primary)] text-white rounded-br-none'
                      : 'glass border border-white/10 text-[var(--text-primary)] rounded-bl-none'
                  }`}
                >
                  <p className="leading-relaxed whitespace-pre-wrap">{m.text}</p>
                </div>
                {m.citation && (
                  <span className="text-[9px] text-[var(--text-secondary)] mt-1 opacity-70 px-2 italic">
                    Source: {m.citation}
                  </span>
                )}
              </div>
            ))}
            {loading && (
              <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)] italic">
                <div className="w-2 h-2 rounded-full bg-[var(--accent-primary)] animate-bounce" />
                <div className="w-2 h-2 rounded-full bg-[var(--accent-primary)] animate-bounce [animation-delay:0.2s]" />
                <div className="w-2 h-2 rounded-full bg-[var(--accent-primary)] animate-bounce [animation-delay:0.4s]" />
                <span>{t('assistant.thinking')}</span>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Footer input */}
          <div className="pt-3 border-t border-[var(--glass-border)] mt-2">
            <div className="flex items-center gap-2">
              <button
                onClick={toggleListening}
                className={`p-2.5 rounded-xl border transition-colors ${listening ? 'bg-red-500/20 text-red-500 border-red-500/50 animate-pulse' : 'btn-glass'}`}
                title="Tap to speak live"
              >
                {listening ? <Mic size={18} /> : <MicOff size={18} />}
              </button>
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => e.key === 'enter' || e.key === 'Enter' ? handleSend() : null}
                placeholder={t('assistant.placeholder')}
                className="flex-1 form-input py-2.5 text-xs rounded-xl"
                disabled={loading}
              />
              <button
                onClick={() => handleSend()}
                className="p-2.5 rounded-xl btn-primary text-white"
                disabled={loading}
              >
                <Send size={15} />
              </button>
            </div>
            {listening && (
              <div className="text-[10px] text-red-500 font-medium text-center mt-1.5 animate-pulse">
                {t('assistant.listening')} Call query details...
              </div>
            )}
          </div>
        </GlassCard>
      )}
    </>
  );
}

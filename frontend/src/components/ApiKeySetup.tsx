'use client';

import React, { useState, useEffect } from 'react';
import { Key, ChevronDown, ChevronUp, CheckCircle, X } from 'lucide-react';

interface ApiKeys {
  geminiKey: string;
  openaiKey: string;
}

interface Props {
  onKeysChange: (keys: ApiKeys) => void;
}

const STORAGE_KEY = 'groweasy_api_keys';

export default function ApiKeySetup({ onKeysChange }: Props) {
  const [open, setOpen] = useState(false);
  const [geminiKey, setGeminiKey] = useState('');
  const [openaiKey, setOpenaiKey] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const keys: ApiKeys = JSON.parse(stored);
        setGeminiKey(keys.geminiKey || '');
        setOpenaiKey(keys.openaiKey || '');
        onKeysChange(keys);
        if (keys.geminiKey || keys.openaiKey) setSaved(true);
      }
    } catch {}
  }, []);

  const handleSave = () => {
    const keys = { geminiKey: geminiKey.trim(), openaiKey: openaiKey.trim() };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(keys));
    onKeysChange(keys);
    setSaved(!!(keys.geminiKey || keys.openaiKey));
    setOpen(false);
  };

  const handleClear = () => {
    setGeminiKey('');
    setOpenaiKey('');
    localStorage.removeItem(STORAGE_KEY);
    onKeysChange({ geminiKey: '', openaiKey: '' });
    setSaved(false);
  };

  const hasKey = geminiKey.trim() || openaiKey.trim();

  return (
    <div className="w-full rounded-xl border border-gray-800 bg-gray-900/50 overflow-hidden mb-6">
      {/* Header row */}
      <button
        onClick={() => setOpen(o => !o)}
        className="w-full flex items-center justify-between px-4 py-3 text-left hover:bg-gray-800/40 transition-colors"
      >
        <div className="flex items-center gap-3">
          <Key className="w-4 h-4 text-indigo-400 flex-shrink-0" />
          <span className="text-sm font-medium text-gray-300">AI API Key</span>
          {saved ? (
            <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25">
              <CheckCircle className="w-3 h-3" /> Key saved — AI enabled
            </span>
          ) : (
            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/25">
              No key — using rule-based fallback
            </span>
          )}
        </div>
        {open ? <ChevronUp className="w-4 h-4 text-gray-500" /> : <ChevronDown className="w-4 h-4 text-gray-500" />}
      </button>

      {/* Expandable form */}
      {open && (
        <div className="px-4 pb-4 pt-1 border-t border-gray-800 space-y-4">
          <p className="text-xs text-gray-500 leading-relaxed">
            Enter your own API key to enable full AI-powered field mapping. Keys are stored only in your browser (localStorage) and never sent to any server other than the respective AI provider.
          </p>

          <div className="grid gap-3 sm:grid-cols-2">
            {/* Gemini */}
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                Google Gemini Key
                <span className="ml-1 text-indigo-400 font-normal">(recommended — free tier available)</span>
              </label>
              <input
                type="password"
                value={geminiKey}
                onChange={e => setGeminiKey(e.target.value)}
                placeholder="AIza..."
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition-colors font-mono"
              />
            </div>

            {/* OpenAI */}
            <div>
              <label className="block text-xs font-semibold text-gray-400 mb-1.5">
                OpenAI Key
                <span className="ml-1 text-gray-500 font-normal">(fallback if no Gemini key)</span>
              </label>
              <input
                type="password"
                value={openaiKey}
                onChange={e => setOpenaiKey(e.target.value)}
                placeholder="sk-..."
                className="w-full px-3 py-2 rounded-lg bg-gray-800 border border-gray-700 text-sm text-white placeholder-gray-600 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500/50 transition-colors font-mono"
              />
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSave}
              className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-medium transition-colors"
            >
              Save Key
            </button>
            {(geminiKey || openaiKey || saved) && (
              <button
                onClick={handleClear}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-gray-400 hover:text-gray-200 text-sm transition-colors"
              >
                <X className="w-3.5 h-3.5" /> Clear
              </button>
            )}
            <span className="text-xs text-gray-600">Keys stay in your browser only</span>
          </div>
        </div>
      )}
    </div>
  );
}

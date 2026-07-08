import React, { useEffect, useState } from 'react';
import { Loader2, Sparkles, CheckCircle2 } from 'lucide-react';

interface ProgressIndicatorProps {
  status: 'idle' | 'parsing' | 'confirming' | 'processing' | 'done' | 'error';
  progressPercentage: number;
}

export default function ProgressIndicator({ status, progressPercentage }: ProgressIndicatorProps) {
  const [dots, setDots] = useState('');

  useEffect(() => {
    if (status !== 'processing') return;

    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? '' : prev + '.'));
    }, 500);

    return () => clearInterval(interval);
  }, [status]);

  if (status !== 'processing' && status !== 'done') return null;

  return (
    <div className="w-full max-w-xl mx-auto p-8 rounded-2xl glass-panel text-center animate-fade-in my-6">
      {status === 'processing' ? (
        <div className="flex flex-col items-center">
          <div className="relative mb-6">
            <Loader2 className="w-16 h-16 text-indigo-500 animate-spin" />
            <Sparkles className="w-6 h-6 text-indigo-400 absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2" />
          </div>
          
          <h3 className="text-xl font-bold text-white mb-2">
            AI is Processing Lead Mapping{dots}
          </h3>
          <p className="text-sm text-gray-400 mb-6 max-w-md">
            Our models are mapping unknown columns to GrowEasy CRM standard fields, parsing dates, and checking contact formats.
          </p>

          <div className="w-full bg-gray-800 rounded-full h-3 mb-2 overflow-hidden border border-gray-700">
            <div
              className="bg-gradient-to-r from-indigo-500 to-purple-500 h-full rounded-full transition-all duration-500 ease-out"
              style={{ width: `${progressPercentage}%` }}
            ></div>
          </div>
          <span className="text-xs font-semibold text-indigo-400">
            {progressPercentage}% Completed
          </span>
        </div>
      ) : (
        <div className="flex flex-col items-center animate-fade-in">
          <div className="p-4 rounded-full bg-emerald-500/10 border border-emerald-500/20 mb-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-400" />
          </div>
          <h3 className="text-xl font-bold text-white mb-2 glow-text-success">
            AI Import Completed Successfully!
          </h3>
          <p className="text-sm text-gray-400 mb-2">
            All records have been mapped to the GrowEasy CRM schema format.
          </p>
        </div>
      )}
    </div>
  );
}

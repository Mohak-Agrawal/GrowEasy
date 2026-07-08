'use client';

import React, { useState, useEffect } from 'react';
import { 
  FileSpreadsheet, 
  ArrowRight, 
  Sparkles, 
  Download, 
  AlertTriangle, 
  CheckCircle,
  RefreshCw
} from 'lucide-react';
import DragDrop from '../components/DragDrop';
import CSVTable from '../components/CSVTable';
import ProgressIndicator from '../components/ProgressIndicator';
import ApiKeySetup from '../components/ApiKeySetup';

type Step = 'upload' | 'preview' | 'processing' | 'result';

interface GrowEasyCRMRecord {
  created_at?: string;
  name?: string;
  email?: string;
  country_code?: string;
  mobile_without_country_code?: string;
  company?: string;
  city?: string;
  state?: string;
  country?: string;
  lead_owner?: string;
  crm_status?: string;
  crm_note?: string;
  data_source?: string;
  possession_time?: string;
  description?: string;
}

interface Stats {
  totalImported: number;
  totalSkipped: number;
  totalProcessed: number;
}

export default function Home() {
  const [step, setStep] = useState<Step>('upload');
  const [rawHeaders, setRawHeaders] = useState<string[]>([]);
  const [rawRows, setRawRows] = useState<Record<string, string>[]>([]);
  const [file, setFile] = useState<File | null>(null);
  
  const [mappedRecords, setMappedRecords] = useState<GrowEasyCRMRecord[]>([]);
  const [stats, setStats] = useState<Stats>({ totalImported: 0, totalSkipped: 0, totalProcessed: 0 });
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [apiKeys, setApiKeys] = useState({ geminiKey: '', openaiKey: '' });
  const [usedAI, setUsedAI] = useState(false);

  // Mapped headers list to display in results table
  const mappedHeaders = [
    'created_at',
    'name',
    'email',
    'mobile',
    'company',
    'city',
    'state',
    'country',
    'lead_owner',
    'crm_status',
    'crm_note',
    'data_source',
    'description'
  ];

  const handleDataParsed = (headers: string[], rows: Record<string, string>[], parsedFile: File) => {
    setRawHeaders(headers);
    setRawRows(rows);
    setFile(parsedFile);
    setError(null);
    setStep('preview');
  };

  const handleConfirmImport = async () => {
    if (!file) return;
    setStep('processing');
    setProgress(15);
    setError(null);

    // Simulate progress bar transition
    const progressInterval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 90) {
          clearInterval(progressInterval);
          return 90;
        }
        return prev + Math.floor(Math.random() * 10) + 2;
      });
    }, 400);

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('geminiKey', apiKeys.geminiKey);
      formData.append('openaiKey', apiKeys.openaiKey);

      const response = await fetch('/api/import', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        const errText = await response.text();
        throw new Error(errText || 'Failed to process CSV file on backend.');
      }

      const data = await response.json();
      
      clearInterval(progressInterval);
      setProgress(100);
      setUsedAI(!!data.usedAI);

      // Map the array to include a combined mobile field for table readability
      const recordsWithMobile = (data.records || []).map((rec: any) => ({
        ...rec,
        mobile: rec.country_code || rec.mobile_without_country_code
          ? `${rec.country_code || ''} ${rec.mobile_without_country_code || ''}`.trim()
          : ''
      }));

      setTimeout(() => {
        setMappedRecords(recordsWithMobile);
        setStats({
          totalImported: data.totalImported || 0,
          totalSkipped: data.totalSkipped || 0,
          totalProcessed: data.totalProcessed || 0
        });
        setStep('result');
      }, 500);

    } catch (err: any) {
      clearInterval(progressInterval);
      console.error(err);
      setError(err.message || 'An error occurred during AI processing.');
      setStep('preview');
    }
  };

  const downloadJSON = () => {
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(mappedRecords, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", "groweasy_crm_leads.json");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const downloadCSV = () => {
    // Generate clean CSV string
    const csvRows = [];
    csvRows.push(mappedHeaders.join(','));

    for (const record of mappedRecords) {
      const values = mappedHeaders.map(header => {
        // Handle mobile field or nested keys
        let val = '';
        if (header === 'mobile') {
          val = `${record.country_code || ''}${record.mobile_without_country_code || ''}`;
        } else {
          val = String((record as any)[header] || '');
        }
        // Escape quotes
        const escaped = val.replace(/"/g, '""');
        return `"${escaped}"`;
      });
      csvRows.push(values.join(','));
    }

    const csvContent = "data:text/csv;charset=utf-8," + csvRows.join('\n');
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", encodeURI(csvContent));
    downloadAnchor.setAttribute("download", "groweasy_crm_leads.csv");
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleReset = () => {
    setFile(null);
    setRawHeaders([]);
    setRawRows([]);
    setMappedRecords([]);
    setStats({ totalImported: 0, totalSkipped: 0, totalProcessed: 0 });
    setProgress(0);
    setError(null);
    setUsedAI(false);
    setStep('upload');
  };

  return (
    <div className="flex-1 w-full max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8 flex flex-col">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-center md:justify-between pb-8 mb-8 border-b border-gray-800">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-2xl bg-indigo-600/20 border border-indigo-500/30 text-indigo-400">
            <FileSpreadsheet className="w-8 h-8" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-white">GrowEasy AI</h1>
              <span className="px-2 py-0.5 rounded text-[10px] uppercase font-bold tracking-wider bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">CSV Importer</span>
            </div>
            <p className="text-sm text-gray-400">Intelligently map random CSV files to GrowEasy CRM format</p>
          </div>
        </div>
        
        {/* Stepper indicators */}
        <div className="mt-4 md:mt-0 flex items-center gap-4">
          <div className="flex items-center gap-2">
            <span className={`step-dot ${step === 'upload' ? 'active' : 'completed'}`}>1</span>
            <span className="text-xs font-semibold text-gray-400 hidden sm:inline">Upload</span>
          </div>
          <div className="w-8 h-[1px] bg-gray-800" />
          <div className="flex items-center gap-2">
            <span className={`step-dot ${step === 'preview' ? 'active' : step === 'upload' ? 'inactive' : 'completed'}`}>2</span>
            <span className="text-xs font-semibold text-gray-400 hidden sm:inline">Preview</span>
          </div>
          <div className="w-8 h-[1px] bg-gray-800" />
          <div className="flex items-center gap-2">
            <span className={`step-dot ${step === 'result' ? 'completed' : step === 'processing' ? 'active' : 'inactive'}`}>3</span>
            <span className="text-xs font-semibold text-gray-400 hidden sm:inline">Import</span>
          </div>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col justify-center">
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 flex items-center gap-3 animate-fade-in">
            <AlertTriangle className="w-5 h-5 flex-shrink-0" />
            <p className="text-sm font-medium">{error}</p>
          </div>
        )}

        {/* Step 1: Upload */}
        {step === 'upload' && (
          <div className="max-w-3xl mx-auto w-full animate-fade-in">
            <div className="text-center mb-8">
              <h2 className="text-3xl font-extrabold text-white mb-2 tracking-tight">Upload Your CRM Export</h2>
              <p className="text-gray-400 text-sm max-w-md mx-auto">
                No matter where you exported it from (Facebook, Google Ads, Real Estate CRMs, or your own Excel), we'll map it.
              </p>
            </div>
            <ApiKeySetup onKeysChange={setApiKeys} />
            <DragDrop onDataParsed={handleDataParsed} onError={setError} />
          </div>
        )}

        {/* Step 2: Local Preview */}
        {step === 'preview' && (
          <div className="w-full space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  <span>CSV File Preview</span>
                  <span className="px-2 py-0.5 rounded text-[11px] bg-gray-800 text-gray-400 font-normal">
                    {rawRows.length} Rows Detected
                  </span>
                </h2>
                <p className="text-sm text-gray-400">Review your raw data below before starting AI field extraction.</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleReset}
                  className="px-4 py-2 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-700 text-gray-300 hover:text-white transition-all text-sm font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmImport}
                  className="px-6 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium shadow-lg hover:shadow-indigo-500/20 transition-all text-sm flex items-center gap-2 pulse-glow"
                >
                  Confirm and Import with AI <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <CSVTable headers={rawHeaders} rows={rawRows.slice(0, 10)} />
            {rawRows.length > 10 && (
              <p className="text-xs text-gray-500 italic text-center">Showing preview of first 10 rows.</p>
            )}
          </div>
        )}

        {/* Step 3: Processing */}
        {step === 'processing' && (
          <ProgressIndicator status="processing" progressPercentage={progress} />
        )}

        {/* Step 4: Results */}
        {step === 'result' && (
          <div className="w-full space-y-6 animate-fade-in">
            {/* Stats bar */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="glass-panel p-6">
                <span className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Total Imported</span>
                <span className="text-3xl font-extrabold text-white glow-text-success">{stats.totalImported}</span>
              </div>
              <div className="glass-panel p-6">
                <span className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Skipped (No Contact)</span>
                <span className="text-3xl font-extrabold text-amber-400">{stats.totalSkipped}</span>
              </div>
              <div className="glass-panel p-6">
                <span className="block text-xs font-semibold text-gray-400 uppercase tracking-wider mb-1">Total Analyzed</span>
                <span className="text-3xl font-extrabold text-indigo-400">{stats.totalProcessed}</span>
              </div>
              <div className="glass-panel p-6 flex flex-col justify-between">
                <span className="block text-xs font-semibold text-gray-400 uppercase tracking-wider">Mapping Mode</span>
                {usedAI ? (
                  <span className="text-xs font-bold text-emerald-400 flex items-center gap-1 mt-1">
                    <Sparkles className="w-3.5 h-3.5" /> AI Auto-Mapped
                  </span>
                ) : (
                  <span className="text-xs font-bold text-amber-400 flex items-center gap-1 mt-1">
                    <Sparkles className="w-3.5 h-3.5" /> Rule-Based Fallback
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-white flex items-center gap-2">
                  Mapped GrowEasy CRM Leads
                </h2>
                <p className="text-sm text-gray-400">Review AI mapping outputs below. Any invalid records (missing email and mobile) were skipped.</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={handleReset}
                  className="px-4 py-2 rounded-xl bg-gray-900 border border-gray-800 hover:border-gray-700 text-gray-300 hover:text-white transition-all text-sm font-medium flex items-center gap-2"
                >
                  <RefreshCw className="w-4 h-4" /> Import Another File
                </button>
                <div className="relative inline-flex">
                  <button
                    onClick={downloadCSV}
                    className="px-4 py-2 rounded-l-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-all text-sm flex items-center gap-2 border-r border-indigo-700"
                  >
                    <Download className="w-4 h-4" /> Download CSV
                  </button>
                  <button
                    onClick={downloadJSON}
                    className="px-3 py-2 rounded-r-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium transition-all text-sm hover:bg-indigo-700"
                    title="Download JSON"
                  >
                    JSON
                  </button>
                </div>
              </div>
            </div>

            <CSVTable headers={mappedHeaders} rows={mappedRecords as any[]} emptyMessage="No valid records could be extracted." />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="pt-8 mt-8 border-t border-gray-800 text-center text-xs text-gray-500">
        <p>&copy; {new Date().getFullYear()} GrowEasy.ai. All rights reserved.</p>
      </footer>
    </div>
  );
}

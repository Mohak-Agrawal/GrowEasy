import React, { useState, useRef } from 'react';
import Papa from 'papaparse';
import { UploadCloud, FileWarning, CheckCircle } from 'lucide-react';

interface DragDropProps {
  onDataParsed: (headers: string[], rows: Record<string, string>[], file: File) => void;
  onError: (message: string) => void;
}

export default function DragDrop({ onDataParsed, onError }: DragDropProps) {
  const [isDragActive, setIsDragActive] = useState(false);
  const [loading, setLoading] = useState(false);
  const [fileName, setFileName] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const processFile = (file: File) => {
    if (!file.name.endsWith('.csv')) {
      onError('Please upload a valid CSV file (.csv)');
      return;
    }

    setLoading(true);
    setFileName(file.name);

    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        setLoading(false);
        if (results.errors.length > 0) {
          console.warn('PapaParse warnings:', results.errors);
        }

        const headers = results.meta.fields || [];
        const rows = results.data as Record<string, string>[];

        if (headers.length === 0 || rows.length === 0) {
          onError('The uploaded CSV file appears to be empty.');
          setFileName(null);
          return;
        }

        onDataParsed(headers, rows, file);
      },
      error: (err) => {
        setLoading(false);
        onError(`Failed to parse CSV file: ${err.message}`);
        setFileName(null);
      }
    });
  };

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setIsDragActive(true);
    } else if (e.type === "dragleave") {
      setIsDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="w-full">
      <div
        className={`relative flex flex-col items-center justify-center p-12 text-center rounded-2xl border-2 border-dashed transition-all duration-300 glass-panel min-h-[300px] ${
          isDragActive
            ? 'border-indigo-500 bg-indigo-500/10 scale-[1.01]'
            : 'border-gray-700 bg-gray-900/20 hover:border-gray-500'
        }`}
        onDragEnter={handleDrag}
        onDragOver={handleDrag}
        onDragLeave={handleDrag}
        onDrop={handleDrop}
      >
        <input
          ref={fileInputRef}
          type="file"
          className="hidden"
          accept=".csv"
          onChange={handleFileChange}
        />

        {loading ? (
          <div className="flex flex-col items-center">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-indigo-500 mb-4"></div>
            <p className="text-gray-300 text-sm">Reading file content...</p>
          </div>
        ) : fileName ? (
          <div className="flex flex-col items-center animate-fade-in">
            <CheckCircle className="w-16 h-16 text-emerald-400 mb-4" />
            <p className="text-white font-medium mb-1">{fileName}</p>
            <p className="text-xs text-gray-400 mb-6">Successfully parsed locally</p>
            <button
              onClick={onButtonClick}
              className="text-xs text-indigo-400 hover:text-indigo-300 font-medium underline"
            >
              Upload a different file
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center animate-fade-in">
            <div className="p-4 rounded-full bg-gray-800/80 mb-4 border border-gray-700">
              <UploadCloud className="w-10 h-10 text-gray-400" />
            </div>
            <h3 className="text-lg font-semibold text-white mb-2">Drag & drop your CSV here</h3>
            <p className="text-sm text-gray-400 mb-6 max-w-sm">
              Supports Facebook leads, Google Ads, agency formats, and custom Excel exports.
            </p>
            <button
              onClick={onButtonClick}
              className="px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium shadow-lg hover:shadow-indigo-500/20 transition-all text-sm"
            >
              Browse Files
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

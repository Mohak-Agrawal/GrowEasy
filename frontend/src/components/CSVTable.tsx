import React from 'react';

interface CSVTableProps {
  headers: string[];
  rows: Record<string, string | number | boolean | null | undefined>[];
  emptyMessage?: string;
}

export default function CSVTable({ headers, rows, emptyMessage = 'No data available' }: CSVTableProps) {
  if (rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 text-gray-400 bg-gray-900/30 rounded-lg border border-gray-800">
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className="w-full responsive-table-container glass-panel animate-fade-in">
      <table className="custom-table">
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={header} className="select-none">
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr key={rowIndex}>
              {headers.map((header) => {
                const cellValue = row[header];
                let displayValue = '';
                
                if (cellValue !== null && cellValue !== undefined) {
                  displayValue = String(cellValue);
                }

                // If it is status or data source, render with custom badges
                if (header === 'crm_status') {
                  const statusColors: Record<string, string> = {
                    GOOD_LEAD_FOLLOW_UP: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
                    DID_NOT_CONNECT: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
                    BAD_LEAD: 'bg-rose-500/10 text-rose-400 border-rose-500/30',
                    SALE_DONE: 'bg-indigo-500/10 text-indigo-400 border-indigo-500/30',
                  };
                  const colorClass = statusColors[displayValue] || 'bg-gray-500/10 text-gray-400 border-gray-500/30';
                  
                  return (
                    <td key={header}>
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium border ${colorClass}`}>
                        {displayValue || 'N/A'}
                      </span>
                    </td>
                  );
                }

                if (header === 'data_source') {
                  return (
                    <td key={header}>
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-purple-500/10 text-purple-400 border border-purple-500/30">
                        {displayValue || 'N/A'}
                      </span>
                    </td>
                  );
                }

                return (
                  <td key={header} className="max-w-xs truncate" title={displayValue}>
                    {displayValue || '-'}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

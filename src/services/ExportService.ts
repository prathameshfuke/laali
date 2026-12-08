/* ===========================
   Laali Export Service
   JSON & CSV data export
   =========================== */

import type { DayLog, CyclePeriod } from './CycleEngine';

/**
 * Trigger a file download in the browser.
 */
function downloadFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const ExportService = {
  /**
   * Export all data as a JSON file.
   */
  exportJSON(logs: Record<string, DayLog>, cycles: CyclePeriod[]): void {
    const data = {
      exportedAt: new Date().toISOString(),
      app: 'Laali',
      version: 1,
      logs,
      cycles,
    };

    const json = JSON.stringify(data, null, 2);
    const date = new Date().toISOString().slice(0, 10);
    downloadFile(json, `laali-export-${date}.json`, 'application/json');
  },

  /**
   * Export cycle logs as a CSV file.
   */
  exportCSV(logs: Record<string, DayLog>): void {
    const headers = ['Date', 'Flow', 'Symptoms', 'Moods', 'Notes', 'BBT', 'Cervical Mucus'];
    const rows = Object.entries(logs)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, log]) => [
        date,
        log.flow || '',
        (log.symptoms || []).join('; '),
        (log.moods || []).join('; '),
        log.notes || '',
        log.bbt?.toString() || '',
        log.cervicalMucus || '',
      ]);

    const csvContent = [
      headers.join(','),
      // Quote every cell; the leading ' stops spreadsheets running text as a formula.
      ...rows.map(row => row.map(cell => `"${cell.replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`).join(',')),
    ].join('\n');

    const date = new Date().toISOString().slice(0, 10);
    downloadFile(csvContent, `laali-export-${date}.csv`, 'text/csv');
  },
};

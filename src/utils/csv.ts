import { exportTextFile, isTauriRuntime } from '@/lib/tauri';

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const text = String(value);
  if (/[",\n\r]/.test(text)) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

export function buildCsv(
  headers: string[],
  rows: Array<Array<string | number | null | undefined>>,
): string {
  const headerLine = headers.map(escapeCsvCell).join(',');
  const bodyLines = rows.map((row) => row.map(escapeCsvCell).join(','));
  return [headerLine, ...bodyLines].join('\r\n');
}

/**
 * Exports a CSV file locally: writes to app backup/export directory in Tauri
 * and triggers an instant browser download when running on web.
 */
export async function exportCsvFile(
  fileName: string,
  csvContent: string,
): Promise<{ locationLabel: string }> {
  if (isTauriRuntime()) {
    const info = await exportTextFile(fileName, csvContent);
    return { locationLabel: info.path };
  }

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
  return { locationLabel: fileName };
}

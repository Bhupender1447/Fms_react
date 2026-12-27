// One lazy spreadsheet boundary shared by exports and route imports.
async function excel() {
  const module = await import(/* webpackChunkName: "report-excel" */ 'exceljs');
  return module.default || module;
}

export async function workbookFromRows(rows, sheetName = 'Report') {
  const ExcelJS = await excel();
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(String(sheetName).replace(/[\\/*?:[\]]/g, ' ').slice(0, 31) || 'Report');
  const headers = [...new Set(rows.flatMap(row => Object.keys(row)))];
  sheet.addRow(headers);
  for (const row of rows) sheet.addRow(headers.map(header => {
    const value = row[header];
    // Never interpret imported strings or arbitrary objects as Excel formulas.
    return value == null ? '' : typeof value === 'number' && Number.isFinite(value) ? value : String(value);
  }));
  sheet.getRow(1).font = { bold: true };
  sheet.views = [{ state: 'frozen', ySplit: 1 }];
  return workbook;
}

export async function downloadRows(rows, sheetName, filename) {
  const workbook = await workbookFromRows(rows, sheetName);
  const bytes = await workbook.xlsx.writeBuffer();
  const blob = new Blob([bytes], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  try { link.click(); } finally { link.remove(); window.setTimeout(() => URL.revokeObjectURL(url), 1000); }
}

export async function readWorkbookRows(bytes, maxRows = 5000) {
  if (bytes.byteLength > 15 * 1024 * 1024) throw new Error('Workbook exceeds the 15 MB limit.');
  const ExcelJS = await excel();
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(bytes);
  const sheet = workbook.worksheets[0];
  if (!sheet) throw new Error('Workbook has no worksheets.');
  if (sheet.rowCount > maxRows + 1 || sheet.columnCount > 100) throw new Error('Workbook exceeds the row or column limit.');
  const text = cell => {
    const value = cell.value;
    if (value == null) return '';
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    if (typeof value === 'object') {
      if (value.formula || value.sharedFormula) throw new Error('Replace spreadsheet formulas with plain values before importing.');
      if (value.richText) return value.richText.map(part => part.text).join('');
      return String(value.text ?? '');
    }
    return String(value);
  };
  const headers = Array.from({ length: sheet.columnCount }, (_, i) => text(sheet.getRow(1).getCell(i + 1)).trim());
  const names = headers.filter(Boolean);
  if (!names.length || new Set(names).size !== names.length || names.some(name => ['__proto__', 'constructor', 'prototype'].includes(name))) {
    throw new Error('Use unique, nonempty column names in the first row.');
  }
  const rows = [];
  sheet.eachRow((row, index) => {
    if (index === 1) return;
    const record = {};
    headers.forEach((header, i) => { if (header) record[header] = text(row.getCell(i + 1)); });
    if (Object.values(record).some(value => value !== '')) rows.push(record);
  });
  return rows;
}

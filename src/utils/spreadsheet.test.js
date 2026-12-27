import ExcelJS from 'exceljs';
import { workbookFromRows, readWorkbookRows } from './spreadsheet';

test('round trips numeric values and treats formula-looking exports as literal text', async () => {
  const workbook = await workbookFromRows([{ Name: '=HYPERLINK("bad")', Amount: 125.5, Empty: null }], 'Invoices');
  const bytes = await workbook.xlsx.writeBuffer();
  const rows = await readWorkbookRows(bytes);
  expect(rows).toEqual([{ Name: '=HYPERLINK("bad")', Amount: '125.5', Empty: '' }]);
});

test('rejects actual formulas instead of accepting cached formula results', async () => {
  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet('Route');
  sheet.addRow(['Address']); sheet.addRow([{ formula: '1+1', result: 2 }]);
  await expect(readWorkbookRows(await workbook.xlsx.writeBuffer())).rejects.toThrow(/plain values/);
});

test('rejects prototype column names and excessive rows', async () => {
  const workbook = new ExcelJS.Workbook(); const sheet = workbook.addWorksheet('Route');
  sheet.addRow(['__proto__']); sheet.addRow(['value']);
  await expect(readWorkbookRows(await workbook.xlsx.writeBuffer())).rejects.toThrow(/column names/);
  sheet.getCell('A1').value = 'Address'; sheet.addRow(['second']);
  await expect(readWorkbookRows(await workbook.xlsx.writeBuffer(), 1)).rejects.toThrow(/limit/);
});

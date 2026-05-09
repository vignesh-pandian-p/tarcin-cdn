const path = require('path');
const ExcelJS = require('exceljs');

const MAX_ROWS = 5000;
const MAX_COLUMNS = 100;

function escapeHtml(value) {
    return String(value ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function cellText(cell) {
    const value = cell?.value;

    if (value === null || value === undefined) return '';
    if (value instanceof Date) return value.toISOString();
    if (typeof value !== 'object') return value;
    if (value.text) return value.text;
    if (value.result !== undefined) return value.result;
    if (value.richText) return value.richText.map(part => part.text || '').join('');
    if (value.formula) return value.result ?? '';

    return String(value);
}

async function loadSpreadsheetWorkbook(filePath) {
    const ext = path.extname(filePath).toLowerCase();
    const workbook = new ExcelJS.Workbook();

    if (ext === '.csv') {
        await workbook.csv.readFile(filePath);
        return workbook;
    }

    if (ext === '.xlsx') {
        await workbook.xlsx.readFile(filePath);
        return workbook;
    }

    throw new Error('Legacy .xls files are not supported for HTML preview. Please upload .xlsx or .csv.');
}

function worksheetToTableHtml(worksheet, tableId) {
    const rowCount = Math.min(worksheet.rowCount, MAX_ROWS);
    const columnCount = Math.min(worksheet.columnCount, MAX_COLUMNS);
    let rowsHtml = '';

    for (let rowNumber = 1; rowNumber <= rowCount; rowNumber += 1) {
        const row = worksheet.getRow(rowNumber);
        let cellsHtml = '';

        for (let columnNumber = 1; columnNumber <= columnCount; columnNumber += 1) {
            const tag = rowNumber === 1 ? 'th' : 'td';
            cellsHtml += `<${tag}>${escapeHtml(cellText(row.getCell(columnNumber)))}</${tag}>`;
        }

        rowsHtml += `<tr>${cellsHtml}</tr>`;
    }

    return `<table id="${escapeHtml(tableId)}"><tbody>${rowsHtml}</tbody></table>`;
}

function workbookToHtmlSections(workbook) {
    const worksheets = workbook.worksheets.length ? workbook.worksheets : [workbook.getWorksheet(1)].filter(Boolean);

    return worksheets.map((worksheet, idx) => ({
        name: worksheet.name || `Sheet ${idx + 1}`,
        tableHtml: worksheetToTableHtml(worksheet, `sheet-table-${idx}`),
    }));
}

async function spreadsheetFileToHtmlSections(filePath) {
    const workbook = await loadSpreadsheetWorkbook(filePath);
    return workbookToHtmlSections(workbook);
}

module.exports = {
    escapeHtml,
    spreadsheetFileToHtmlSections,
};

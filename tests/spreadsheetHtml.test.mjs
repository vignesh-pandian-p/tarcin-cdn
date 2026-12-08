import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import spreadsheetHtml from '../src/utils/spreadsheetHtml.js';

const { spreadsheetFileToHtmlSections } = spreadsheetHtml;

describe('exceljs spreadsheetHtml compatibility after overrides', () => {
    it('writes and parses an XLSX workbook buffer into HTML sections cleanly', async () => {
        const wb = new ExcelJS.Workbook();
        const ws = wb.addWorksheet('Assets');
        ws.addRow(['Name', 'Views']);
        ws.addRow(['hero.webp', 42]);

        const buffer = Buffer.from(await wb.xlsx.writeBuffer());
        const sections = await spreadsheetFileToHtmlSections(buffer, 'report.xlsx');

        assert.equal(sections.length, 1);
        assert.equal(sections[0].name, 'Assets');
        assert.ok(sections[0].tableHtml.includes('hero.webp'));
        assert.ok(sections[0].tableHtml.includes('42'));
    });

    it('parses a CSV buffer into HTML sections cleanly', async () => {
        const csvBuf = Buffer.from('File,Type\nlogo.svg,image\n');
        const sections = await spreadsheetFileToHtmlSections(csvBuf, 'summary.csv');

        assert.equal(sections.length, 1);
        assert.ok(sections[0].tableHtml.includes('logo.svg'));
    });
});

/**
 * Pure OpenXML (.xlsx) Styled Excel Report Generator for Bookly Web Admin.
 * Produces real Microsoft Excel / Apple Numbers / Google Sheets workbooks
 * with Bookly branding banner, copper headers, zebra rows, VND currency formats,
 * auto-fitted column widths, frozen header panes, and styled summary footers.
 */

export type ExcelColumnType = 'text' | 'number' | 'currency' | 'percent' | 'center';

export interface ExcelColumnSpec {
  header: string;
  type?: ExcelColumnType;
  minWidth?: number;
}

export interface ExcelReportOptions {
  filename: string;
  sheetName: string;
  title: string;
  subtitle?: string;
  columns: ExcelColumnSpec[];
  rows: Array<Array<string | number | null | undefined>>;
  summaryRow?: Array<string | number | null | undefined>;
}

// ============================================================================
// Minimal Standard ZIP Builder (STORE method, IEEE 802.3 CRC-32)
// ============================================================================

const CRC32_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++) {
    crc = CRC32_TABLE[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildZip(entries: Array<{ name: string; content: string }>): Uint8Array {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const dataBytes = encoder.encode(entry.content);
    const checksum = crc32(dataBytes);

    // Local file header (30 bytes + name)
    const localHeader = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(localHeader.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0x0800, true); // UTF-8 filename flag
    lv.setUint16(8, 0, true); // compression: STORE
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, dataBytes.length, true);
    lv.setUint32(22, dataBytes.length, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    localHeader.set(nameBytes, 30);

    localParts.push(localHeader, dataBytes);

    // Central directory header (46 bytes + name)
    const centralHeader = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(centralHeader.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x5421, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, dataBytes.length, true);
    cv.setUint32(24, dataBytes.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    centralHeader.set(nameBytes, 46);

    centralParts.push(centralHeader);
    offset += localHeader.length + dataBytes.length;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  const totalSize = offset + centralSize + eocd.length;
  const output = new Uint8Array(totalSize);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}

// ============================================================================
// OOXML Helpers
// ============================================================================

function xmlEscape(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function colIndexToLetter(index: number): string {
  let n = index + 1;
  let letters = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function sanitizeSheetName(name: string): string {
  const cleaned = name.replace(/[\\/?*[\]:]/g, ' ').trim();
  return (cleaned || 'BaoCao').slice(0, 31);
}

/**
 * Style indices (cellXfs):
 * 0: Default
 * 1: Title Banner (Obsidian #1C1917, White Bold 14pt, Left/Center)
 * 2: Subtitle Bar (Warm Cream #FAF5F0, Muted #6B5E55 Italic 10pt)
 * 3: Table Header (Warm Copper #D96838, White Bold 11pt, Centered, Border)
 * 4: Data Text (White, Left, Border)
 * 5: Data Text Alt (Zebra #FAF7F5, Left, Border)
 * 6: Data Center (White, Center, Border)
 * 7: Data Center Alt (Zebra #FAF7F5, Center, Border)
 * 8: Data Number (White, Right, #,##0, Border)
 * 9: Data Number Alt (Zebra #FAF7F5, Right, #,##0, Border)
 * 10: Data Currency VND (White, Right, #,##0 "₫", Bold #1C1917, Border)
 * 11: Data Currency VND Alt (Zebra #FAF7F5, Right, #,##0 "₫", Bold #1C1917, Border)
 * 12: Data Percent (White, Center, 0"%", Border)
 * 13: Data Percent Alt (Zebra #FAF7F5, Center, 0"%", Border)
 * 14: Summary Label (Warm Tint #F4E6DC, Bold #9A3D17, Left, Top Medium Border)
 * 15: Summary Number (Warm Tint #F4E6DC, Bold #9A3D17, Right, #,##0, Top Medium Border)
 * 16: Summary Currency VND (Warm Tint #F4E6DC, Bold #C2410C, Right, #,##0 "₫", Top Medium Border)
 * 17: Summary Center (Warm Tint #F4E6DC, Bold #9A3D17, Center, Top Medium Border)
 */
const STYLES_XML = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <numFmts count="3">
    <numFmt numFmtId="164" formatCode="#,##0"/>
    <numFmt numFmtId="165" formatCode="#,##0 &quot;₫&quot;"/>
    <numFmt numFmtId="166" formatCode="0&quot;%&quot;"/>
  </numFmts>
  <fonts count="6">
    <font><sz val="11"/><color rgb="FF1C1917"/><name val="Calibri"/></font>
    <font><b/><sz val="14"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><i/><sz val="10"/><color rgb="FF6B5E55"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF1C1917"/><name val="Calibri"/></font>
    <font><b/><sz val="11"/><color rgb="FF9A3D17"/><name val="Calibri"/></font>
  </fonts>
  <fills count="6">
    <fill><patternFill patternType="none"/></fill>
    <fill><patternFill patternType="gray125"/></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FF1C1917"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFFAF5F0"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFD96838"/><bgColor indexed="64"/></patternFill></fill>
    <fill><patternFill patternType="solid"><fgColor rgb="FFF4E6DC"/><bgColor indexed="64"/></patternFill></fill>
  </fills>
  <borders count="4">
    <border><left/><right/><top/><bottom/><diagonal/></border>
    <border>
      <left style="thin"><color rgb="FFE7E0DA"/></left>
      <right style="thin"><color rgb="FFE7E0DA"/></right>
      <top style="thin"><color rgb="FFE7E0DA"/></top>
      <bottom style="thin"><color rgb="FFE7E0DA"/></bottom>
    </border>
    <border>
      <left style="thin"><color rgb="FFC25528"/></left>
      <right style="thin"><color rgb="FFC25528"/></right>
      <top style="thin"><color rgb="FFC25528"/></top>
      <bottom style="medium"><color rgb="FFA8431A"/></bottom>
    </border>
    <border>
      <left style="thin"><color rgb="FFE5C9B6"/></left>
      <right style="thin"><color rgb="FFE5C9B6"/></right>
      <top style="medium"><color rgb="FFD96838"/></top>
      <bottom style="medium"><color rgb="FFD96838"/></bottom>
    </border>
  </borders>
  <cellStyleXfs count="1">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0"/>
  </cellStyleXfs>
  <cellXfs count="18">
    <xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>
    <xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="2" fillId="3" borderId="0" xfId="0" applyFont="1" applyFill="1" applyAlignment="1"><alignment horizontal="left" vertical="center" indent="1"/></xf>
    <xf numFmtId="0" fontId="3" fillId="4" borderId="2" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center" wrapText="1"/></xf>
    <xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="0" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="164" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="4" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="4" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="166" fontId="0" fillId="3" borderId="1" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="5" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="center"/></xf>
    <xf numFmtId="164" fontId="5" fillId="5" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="165" fontId="5" fillId="5" borderId="3" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="right" vertical="center"/></xf>
    <xf numFmtId="0" fontId="5" fillId="5" borderId="3" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>
  </cellXfs>
  <cellStyles count="1">
    <cellStyle name="Normal" xfId="0" builtinId="0"/>
  </cellStyles>
</styleSheet>`;

function renderCell(
  ref: string,
  value: string | number | null | undefined,
  styleIndex: number,
  preferNumeric: boolean,
): string {
  if (value === null || value === undefined || value === '') {
    return `<c r="${ref}" s="${styleIndex}"/>`;
  }
  if (preferNumeric && typeof value === 'number' && Number.isFinite(value)) {
    return `<c r="${ref}" s="${styleIndex}"><v>${value}</v></c>`;
  }
  const text = String(value);
  return `<c r="${ref}" t="inlineStr" s="${styleIndex}"><is><t xml:space="preserve">${xmlEscape(text)}</t></is></c>`;
}

function getDataStyle(type: ExcelColumnType | undefined, isAlt: boolean): number {
  switch (type) {
    case 'center':
      return isAlt ? 7 : 6;
    case 'number':
      return isAlt ? 9 : 8;
    case 'currency':
      return isAlt ? 11 : 10;
    case 'percent':
      return isAlt ? 13 : 12;
    default:
      return isAlt ? 5 : 4;
  }
}

function getSummaryStyle(type: ExcelColumnType | undefined): number {
  switch (type) {
    case 'currency':
      return 16;
    case 'number':
      return 15;
    case 'center':
    case 'percent':
      return 17;
    default:
      return 14;
  }
}

export function buildStyledXlsxBytes(options: ExcelReportOptions): Uint8Array {
  const { columns, rows, summaryRow, title, subtitle } = options;
  const sheetName = sanitizeSheetName(options.sheetName);
  const colCount = Math.max(columns.length, 1);
  const lastColLetter = colIndexToLetter(colCount - 1);

  // Calculate smart auto-fit widths for each column
  const colWidths = columns.map((col, idx) => {
    let maxLen = col.header.length + 4;
    for (const row of rows) {
      const cell = row[idx];
      if (cell == null) continue;
      const len =
        col.type === 'currency' && typeof cell === 'number'
          ? `${cell.toLocaleString('vi-VN')} ₫`.length + 2
          : String(cell).length + 2;
      if (len > maxLen) maxLen = len;
    }
    if (summaryRow && summaryRow[idx] != null) {
      const cell = summaryRow[idx];
      const len =
        col.type === 'currency' && typeof cell === 'number'
          ? `${cell.toLocaleString('vi-VN')} ₫`.length + 3
          : String(cell).length + 3;
      if (len > maxLen) maxLen = len;
    }
    const floor = col.minWidth ?? (col.type === 'currency' ? 20 : 14);
    return Math.min(Math.max(maxLen, floor), 48);
  });

  const colsXml = `<cols>${colWidths
    .map(
      (w, idx) =>
        `<col min="${idx + 1}" max="${idx + 1}" width="${w.toFixed(1)}" customWidth="1"/>`,
    )
    .join('')}</cols>`;

  const sheetRows: string[] = [];

  // Row 1: Title Banner
  const titleCells = columns
    .map((_, idx) =>
      renderCell(`${colIndexToLetter(idx)}1`, idx === 0 ? title : '', 1, false),
    )
    .join('');
  sheetRows.push(`<row r="1" ht="34" customHeight="1">${titleCells}</row>`);

  // Row 2: Subtitle / Metadata Banner
  const exportTimestamp = new Date().toLocaleString('vi-VN');
  const subtitleText =
    subtitle ?? `Xuất từ Bookly Admin · Thời gian: ${exportTimestamp}`;
  const subCells = columns
    .map((_, idx) =>
      renderCell(
        `${colIndexToLetter(idx)}2`,
        idx === 0 ? subtitleText : '',
        2,
        false,
      ),
    )
    .join('');
  sheetRows.push(`<row r="2" ht="22" customHeight="1">${subCells}</row>`);

  // Row 3: Breathing Spacer
  sheetRows.push(`<row r="3" ht="8" customHeight="1"/>`);

  // Row 4: Styled Warm Copper Table Header
  const headerCells = columns
    .map((col, idx) =>
      renderCell(`${colIndexToLetter(idx)}4`, col.header, 3, false),
    )
    .join('');
  sheetRows.push(`<row r="4" ht="28" customHeight="1">${headerCells}</row>`);

  // Row 5+: Data Rows with Zebra Striping
  rows.forEach((row, rIdx) => {
    const excelRowNum = 5 + rIdx;
    const isAlt = rIdx % 2 === 1;
    const cellsXml = columns
      .map((col, cIdx) => {
        const ref = `${colIndexToLetter(cIdx)}${excelRowNum}`;
        const styleIdx = getDataStyle(col.type, isAlt);
        const preferNumeric =
          col.type === 'number' ||
          col.type === 'currency' ||
          col.type === 'percent';
        return renderCell(ref, row[cIdx], styleIdx, preferNumeric);
      })
      .join('');
    sheetRows.push(
      `<row r="${excelRowNum}" ht="23" customHeight="1">${cellsXml}</row>`,
    );
  });

  // Optional Summary Row
  if (summaryRow) {
    const sumRowNum = 5 + rows.length;
    const sumCells = columns
      .map((col, cIdx) => {
        const ref = `${colIndexToLetter(cIdx)}${sumRowNum}`;
        const styleIdx = getSummaryStyle(col.type);
        const preferNumeric =
          col.type === 'number' ||
          col.type === 'currency' ||
          col.type === 'percent';
        return renderCell(ref, summaryRow[cIdx], styleIdx, preferNumeric);
      })
      .join('');
    sheetRows.push(
      `<row r="${sumRowNum}" ht="26" customHeight="1">${sumCells}</row>`,
    );
  }

  const mergeCellsXml =
    colCount > 1
      ? `<mergeCells count="2"><mergeCell ref="A1:${lastColLetter}1"/><mergeCell ref="A2:${lastColLetter}2"/></mergeCells>`
      : '';

  const sheetXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
  <sheetViews>
    <sheetView tabSelected="1" workbookViewId="0">
      <pane ySplit="4" topLeftCell="A5" activePane="bottomLeft" state="frozen"/>
    </sheetView>
  </sheetViews>
  <sheetFormatPr defaultRowHeight="22"/>
  ${colsXml}
  <sheetData>${sheetRows.join('')}</sheetData>
  ${mergeCellsXml}
</worksheet>`;

  const workbookXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
  <sheets>
    <sheet name="${xmlEscape(sheetName)}" sheetId="1" r:id="rId1"/>
  </sheets>
</workbook>`;

  const workbookRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
  <Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`;

  const rootRelsXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
  <Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
</Relationships>`;

  const contentTypesXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
  <Default Extension="xml" ContentType="application/xml"/>
  <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
  <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
  <Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
</Types>`;

  return buildZip([
    { name: '[Content_Types].xml', content: contentTypesXml },
    { name: '_rels/.rels', content: rootRelsXml },
    { name: 'xl/workbook.xml', content: workbookXml },
    { name: 'xl/_rels/workbook.xml.rels', content: workbookRelsXml },
    { name: 'xl/styles.xml', content: STYLES_XML },
    { name: 'xl/worksheets/sheet1.xml', content: sheetXml },
  ]);
}

export function exportStyledExcel(options: ExcelReportOptions): void {
  const bytes = buildStyledXlsxBytes(options);
  const blob = new Blob([bytes.buffer as ArrayBuffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = options.filename.replace(/\.csv$/i, '');
  link.href = url;
  link.setAttribute(
    'download',
    safeName.endsWith('.xlsx') ? safeName : `${safeName}.xlsx`,
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

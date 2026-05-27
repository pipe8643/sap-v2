const { PDFDocument, StandardFonts, rgb, degrees } = require("pdf-lib");
const QRCode = require("qrcode");
const path = require("path");

function safeString(value) {
  if (value === null || value === undefined) return "N/A";
  return String(value);
}

function buildTraceMetadata({
  fileName,
  uploadedBy,
  uploadedAt,
  downloadedBy,
  downloadedAt,
  sourceType
}) {
  return {
    file_name: safeString(fileName),
    source_type: safeString(sourceType),
    uploaded_by: safeString(uploadedBy),
    uploaded_at: safeString(uploadedAt),
    downloaded_by: safeString(downloadedBy),
    downloaded_at: safeString(downloadedAt)
  };
}

function buildQrReadableText(metadata) {
  return [
    "SAP - TRAZABILIDAD DE DESCARGA",
    `Archivo: ${safeString(metadata.file_name)}`,
    `Tipo documento: ${safeString(metadata.source_type)}`,
    `Cargado por: ${safeString(metadata.uploaded_by)}`,
    `Fecha de carga: ${safeString(metadata.uploaded_at)}`,
    `Descargado por: ${safeString(metadata.downloaded_by)}`,
    `Fecha de descarga: ${safeString(metadata.downloaded_at)}`
  ].join("\n");
}

async function applyPdfTraceability(pdfBuffer, metadata) {
  const pdfDoc = await PDFDocument.load(pdfBuffer);
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const qrPng = await QRCode.toBuffer(buildQrReadableText(metadata), {
    type: "png",
    margin: 2,
    width: 320,
    errorCorrectionLevel: "H"
  });
  const qrImage = await pdfDoc.embedPng(qrPng);

  const pages = pdfDoc.getPages();
  pages.forEach((page) => {
    const { width, height } = page.getSize();
    const watermarkSize = Math.max(18, Math.min(26, Math.floor(width / 24)));
    const watermarkLine1 = `DESCARGADO POR: ${safeString(metadata.downloaded_by)}`;
    const watermarkLine2 = safeString(metadata.downloaded_at);
    const watermarkLine1Width = font.widthOfTextAtSize(watermarkLine1, watermarkSize);
    const watermarkLine2Width = font.widthOfTextAtSize(watermarkLine2, watermarkSize - 2);
    const watermarkXLine1 = (width - watermarkLine1Width) / 2;
    const watermarkXLine2 = (width - watermarkLine2Width) / 2;
    const watermarkY = height / 2;
    const qrSize = 92;
    const qrPadding = 6;
    const qrX = 24;
    const qrY = 18;

    // Marca de agua centrada para evitar recortes laterales.
    page.drawText(watermarkLine1, {
      x: watermarkXLine1,
      y: watermarkY + 10,
      size: watermarkSize,
      font,
      color: rgb(0.65, 0.08, 0.08),
      opacity: 0.12
    });
    page.drawText(watermarkLine2, {
      x: watermarkXLine2,
      y: watermarkY - 14,
      size: watermarkSize - 2,
      font,
      color: rgb(0.65, 0.08, 0.08),
      opacity: 0.12
    });

    // Texto vertical en la esquina inferior izquierda.
    // Bloque de trazabilidad vertical en lineas separadas.
    const verticalLines = [
      `Archivo: ${safeString(metadata.file_name)}`,
      `Subido por: ${safeString(metadata.uploaded_by)}`,
      `Fecha subida: ${safeString(metadata.uploaded_at)}`,
      `Descargado por: ${safeString(metadata.downloaded_by)}`,
      `Fecha descarga: ${safeString(metadata.downloaded_at)}`
    ];
    const verticalTextBaseY = qrY + qrSize + 14;
    verticalLines.forEach((line, idx) => {
      page.drawText(line, {
        x: 8 + idx * 7.5,
        y: verticalTextBaseY,
        size: 6.4,
        font,
        color: rgb(0.2, 0.2, 0.2),
        opacity: 0.9,
        rotate: degrees(90)
      });
    });

    // Fondo blanco para mejorar contraste y escaneo del QR.
    page.drawRectangle({
      x: qrX - qrPadding,
      y: qrY - qrPadding,
      width: qrSize + qrPadding * 2,
      height: qrSize + qrPadding * 2,
      color: rgb(1, 1, 1),
      opacity: 0.92
    });

    page.drawImage(qrImage, {
      x: qrX,
      y: qrY,
      width: qrSize,
      height: qrSize
    });
  });

  return Buffer.from(await pdfDoc.save());
}

async function addExcelTraceability({ workbook, metadata }) {
  const qrPng = await QRCode.toBuffer(JSON.stringify(metadata), { type: "png", margin: 1, width: 220 });
  const imageId = workbook.addImage({
    buffer: qrPng,
    extension: "png"
  });

  const sheets = workbook.worksheets || [];
  sheets.forEach((sheet) => {
    const lastRow = Math.max(sheet.rowCount || 1, 1);
    const qrTopRow = lastRow + 2;

    sheet.headerFooter.oddHeader = `&CDescargado por ${safeString(metadata.downloaded_by)} - ${safeString(metadata.downloaded_at)}`;
    sheet.headerFooter.oddFooter = `&LArchivo: ${safeString(metadata.file_name)} | Subido por: ${safeString(metadata.uploaded_by)} (${safeString(metadata.uploaded_at)})`;

    sheet.mergeCells(`A${qrTopRow}:E${qrTopRow}`);
    sheet.getCell(`A${qrTopRow}`).value = `MARCA DE AGUA: Descargado por ${safeString(metadata.downloaded_by)} el ${safeString(metadata.downloaded_at)}`;
    sheet.getCell(`A${qrTopRow}`).font = { bold: true, color: { argb: "FF9C0006" } };

    sheet.addImage(imageId, {
      tl: { col: 0, row: qrTopRow + 1 },
      ext: { width: 110, height: 110 }
    });
  });
}

function sanitizeDownloadFilename(fileName, fallbackExt = ".pdf") {
  const parsed = path.parse(safeString(fileName));
  const base = (parsed.name || "archivo").replace(/[^a-zA-Z0-9._-]/g, "_");
  const ext = parsed.ext || fallbackExt;
  return `${base}${ext}`;
}

module.exports = {
  buildTraceMetadata,
  applyPdfTraceability,
  addExcelTraceability,
  sanitizeDownloadFilename
};

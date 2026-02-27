// Invoice Generator — PDF generation using html2canvas + jsPDF
// Captures the live preview as-is, ensuring PDF matches preview exactly.

/**
 * Generate invoice PDF by capturing the preview element.
 * @param {object} data - Invoice data (clientName used for filename)
 */
async function generateInvoicePDF(data) {
  var preview = document.getElementById('invoice-preview');

  // Wait for fonts (DM Sans) to be fully loaded
  await document.fonts.ready;

  // Clone preview and render at fixed A4@72dpi size (595×842 px)
  var clone = preview.cloneNode(true);
  clone.style.width = '595px';
  clone.style.height = '842px';
  clone.style.maxWidth = 'none';
  clone.style.position = 'fixed';
  clone.style.left = '0';
  clone.style.top = '0';
  clone.style.zIndex = '-9999';
  clone.style.pointerEvents = 'none';
  document.body.appendChild(clone);

  try {
    var canvas = await html2canvas(clone, {
      scale: 2,
      useCORS: true,
      backgroundColor: '#191919',
      logging: false,
    });

    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF({ unit: 'mm', format: 'a4' });

    var imgData = canvas.toDataURL('image/png');
    doc.addImage(imgData, 'PNG', 0, 0, 210, 297);

    var fileName = 'invoice-' + (data.clientName || 'cliente').replace(/\s+/g, '-').toLowerCase() + '.pdf';
    doc.save(fileName);
    return fileName;
  } finally {
    document.body.removeChild(clone);
  }
}

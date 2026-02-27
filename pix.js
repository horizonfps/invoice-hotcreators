/**
 * PIX BR Code (EMV) payload generator.
 * Based on: https://github.com/joseviniciusnunes/qrcode-pix
 * Spec: https://www.bcb.gov.br/content/estabilidadefinanceira/pix/Regulamento_Pix/II-ManualdePadroesparaIniciacaodoPix.pdf
 */
const PIX = (() => {
  /**
   * Generate EMV TLV (Tag-Length-Value) field.
   */
  function genEMV(id, value) {
    const len = value.length.toString().padStart(2, '0');
    return id + len + value;
  }

  /**
   * Normalize text: remove accents and non-ASCII characters.
   */
  function normalize(text) {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9 ]/g, '')
      .trim();
  }

  /**
   * CRC16-CCITT (0xFFFF) checksum.
   */
  function crc16(str) {
    let crc = 0xFFFF;
    for (let i = 0; i < str.length; i++) {
      crc ^= str.charCodeAt(i) << 8;
      for (let j = 0; j < 8; j++) {
        if (crc & 0x8000) {
          crc = (crc << 1) ^ 0x1021;
        } else {
          crc <<= 1;
        }
        crc &= 0xFFFF;
      }
    }
    return crc.toString(16).toUpperCase().padStart(4, '0');
  }

  /**
   * Normalize PIX key: strip formatting from CPF/CNPJ, add +55 to phone numbers.
   */
  function normalizeKey(key) {
    const stripped = key.replace(/[\s.\-/]/g, '');
    // CPF (11 digits) or CNPJ (14 digits) — use digits only
    if (/^\d{11}$/.test(stripped) || /^\d{14}$/.test(stripped)) {
      return stripped;
    }
    // Phone number: if starts with +, keep as-is; if only digits with 10-11 digits, add +55
    if (/^\+\d{10,}$/.test(stripped)) {
      return stripped;
    }
    if (/^\d{10,11}$/.test(stripped)) {
      return '+55' + stripped;
    }
    // Email or random key — return as-is
    return key.trim();
  }

  /**
   * Generate PIX merchant account info (Tag 26 content).
   */
  function generateKey(key, message) {
    let content = genEMV('00', 'BR.GOV.BCB.PIX') + genEMV('01', normalizeKey(key));
    if (message) {
      content += genEMV('02', message.substring(0, 25));
    }
    return content;
  }

  /**
   * Generate PIX BR Code payload.
   * @param {object} opts
   * @param {string} opts.key - PIX key (CPF, CNPJ, email, phone, or random)
   * @param {string} opts.name - Beneficiary name (max 25 chars)
   * @param {string} opts.city - Beneficiary city (max 15 chars)
   * @param {number} [opts.amount] - Amount in BRL (optional)
   * @param {string} [opts.transactionId] - Transaction ID (max 25 chars, default '***')
   * @param {string} [opts.message] - Optional message
   * @returns {string} EMV payload string
   */
  function generatePayload({ key, name, city, amount, transactionId, message }) {
    const txid = transactionId || '***';
    const normalizedName = normalize(name).substring(0, 25);
    const normalizedCity = normalize(city).substring(0, 15);

    let payload = '';
    payload += genEMV('00', '01');                              // Payload Format Indicator
    payload += genEMV('26', generateKey(key, message));         // Merchant Account Info
    payload += genEMV('52', '0000');                            // Merchant Category Code
    payload += genEMV('53', '986');                             // Transaction Currency (BRL)

    if (amount && amount > 0) {
      payload += genEMV('54', amount.toFixed(2));               // Transaction Amount
    }

    payload += genEMV('58', 'BR');                              // Country Code
    payload += genEMV('59', normalizedName);                    // Merchant Name
    payload += genEMV('60', normalizedCity);                    // Merchant City
    payload += genEMV('62', genEMV('05', txid));                // Additional Data (txid)

    // CRC16 — tag 63, length 04, then compute over entire payload including "6304"
    const crcInput = payload + '6304';
    payload += '6304' + crc16(crcInput);

    return payload;
  }

  /**
   * Generate QR Code as data URL from PIX payload.
   * Uses qrcode-generator library.
   * @param {string} payload - EMV payload string
   * @returns {string} data URL (GIF base64)
   */
  function generateQRCodeDataURL(payload) {
    const qr = qrcode(0, 'M');
    qr.addData(payload);
    qr.make();
    return qr.createDataURL(4, 0);
  }

  return { generatePayload, generateQRCodeDataURL };
})();

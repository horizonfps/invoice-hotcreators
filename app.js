// Invoice Generator — Main application logic
(function () {
  'use strict';

  // --- DOM refs ---
  const form = document.getElementById('invoice-form');
  const productsContainer = document.getElementById('products-container');
  const addProductBtn = document.getElementById('add-product');
  const generatePdfBtn = document.getElementById('generate-pdf');
  const productTemplate = document.getElementById('product-row-template');
  const importInput = document.getElementById('import-xlsx');
  const importStatus = document.getElementById('import-status');

  // Form fields
  const clientNameInput = document.getElementById('client-name');
  const platformInput = document.getElementById('platform');
  const issueDateInput = document.getElementById('issue-date');
  const dueDateInput = document.getElementById('due-date');
  const fixedCommissionInput = document.getElementById('fixed-commission');
  const penaltyInput = document.getElementById('penalty');
  const pixKeyInput = document.getElementById('pix-key');

  // Display elements
  const subtotalDisplay = document.getElementById('subtotal-display');
  const penaltyDisplay = document.getElementById('penalty-display');
  const totalDisplay = document.getElementById('total-display');

  // Preview elements
  const prevClientName = document.getElementById('prev-client-name');
  const prevPlatform = document.getElementById('prev-platform');
  const prevIssueDate = document.getElementById('prev-issue-date');
  const prevDueDate = document.getElementById('prev-due-date');
  const prevProducts = document.getElementById('prev-products');
  const prevSubtotal = document.getElementById('prev-subtotal');
  const prevPenalty = document.getElementById('prev-penalty');
  const prevTotal = document.getElementById('prev-total');
  const prevPixKey = document.getElementById('prev-pix-key');
  const prevQR = document.getElementById('prev-qr');

  // --- Init ---
  function init() {
    // Set today as default issue date
    issueDateInput.value = new Date().toISOString().split('T')[0];

    // Add first product row
    addProductRow();

    // Event listeners
    addProductBtn.addEventListener('click', addProductRow);
    generatePdfBtn.addEventListener('click', onGeneratePDF);
    importInput.addEventListener('change', onImportXLSX);

    // Sync fixed commission to individual fields
    fixedCommissionInput.addEventListener('input', applyFixedCommission);

    // Live update on any input change
    form.addEventListener('input', updatePreview);
    form.addEventListener('change', updatePreview);

    updatePreview();
  }

  // --- Product rows ---
  function addProductRow() {
    const clone = productTemplate.content.cloneNode(true);
    const row = clone.querySelector('.product-row');

    row.querySelector('.btn-remove').addEventListener('click', () => {
      row.remove();
      updatePreview();
    });

    productsContainer.appendChild(clone);

    // Apply fixed commission to new row if set
    if (fixedCommissionInput.value) {
      const commInput = row.querySelector('.product-commission');
      commInput.value = fixedCommissionInput.value;
      commInput.disabled = true;
    }

    updatePreview();
  }

  // --- Calculations ---
  function getProducts() {
    const fixedComm = parseFloat(fixedCommissionInput.value);
    const rows = productsContainer.querySelectorAll('.product-row');
    return Array.from(rows).map(row => {
      const name = row.querySelector('.product-name').value || '';
      const value = parseFloat(row.querySelector('.product-value').value) || 0;
      const commission = !isNaN(fixedComm) ? fixedComm : (parseFloat(row.querySelector('.product-commission').value) || 0);
      const commissionValue = value * (commission / 100);
      return { name, value, commission, commissionValue };
    });
  }

  function formatBRL(value) {
    return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  }

  function formatDate(dateStr) {
    if (!dateStr) return '-';
    const d = new Date(dateStr + 'T00:00:00');
    return d.toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
  }

  function applyFixedCommission() {
    const fixedComm = fixedCommissionInput.value;
    const rows = productsContainer.querySelectorAll('.product-row');
    rows.forEach(row => {
      const input = row.querySelector('.product-commission');
      input.value = fixedComm;
      input.disabled = fixedComm !== '';
    });
    updatePreview();
  }

  // --- Preview update ---
  function updatePreview() {
    const products = getProducts();
    const penalty = parseFloat(penaltyInput.value) || 0;
    const subtotal = products.reduce((sum, p) => sum + p.commissionValue, 0);
    const total = subtotal + penalty;

    // Update commission value displays in form
    const rows = productsContainer.querySelectorAll('.product-row');
    rows.forEach((row, i) => {
      row.querySelector('.product-commission-value').textContent = formatBRL(products[i].commissionValue);
    });

    // Update form totals
    subtotalDisplay.textContent = formatBRL(subtotal);
    penaltyDisplay.textContent = formatBRL(penalty);
    totalDisplay.textContent = formatBRL(total);

    // Update preview
    prevClientName.textContent = clientNameInput.value || 'Nome da Cliente';
    prevPlatform.textContent = platformInput.value || '-';
    prevIssueDate.textContent = formatDate(issueDateInput.value);
    prevDueDate.textContent = formatDate(dueDateInput.value);

    // Products table
    prevProducts.innerHTML = '';
    products.forEach(p => {
      const row = document.createElement('div');
      row.className = 'inv-product-row';
      row.innerHTML =
        '<span>' + (p.name || '-') + '</span>' +
        '<span>' + p.value.toFixed(2) + '</span>' +
        '<span>' + p.commission + '%</span>' +
        '<span>' + formatBRL(p.commissionValue) + '</span>';
      prevProducts.appendChild(row);
    });

    // Totals
    prevSubtotal.textContent = formatBRL(subtotal);
    prevPenalty.textContent = formatBRL(penalty);
    prevTotal.textContent = total.toLocaleString('pt-BR', { minimumFractionDigits: 2 }) + ' BRL';

    // PIX
    const pixKey = pixKeyInput.value;
    prevPixKey.textContent = pixKey || '-';

    if (pixKey) {
      try {
        const payload = PIX.generatePayload({
          key: pixKey,
          name: 'HOT CREATORS LTDA',
          city: 'ARACAJU',
          amount: total > 0 ? total : undefined,
        });
        prevQR.src = PIX.generateQRCodeDataURL(payload);
        prevQR.style.display = 'block';
      } catch (e) {
        prevQR.style.display = 'none';
      }
    } else {
      prevQR.style.display = 'none';
    }
  }

  // --- XLSX Import ---
  function onImportXLSX(e) {
    const file = e.target.files[0];
    if (!file) return;

    importStatus.textContent = 'Lendo arquivo...';
    importStatus.className = 'import-status';

    const reader = new FileReader();
    reader.onload = function (evt) {
      try {
        const data = new Uint8Array(evt.target.result);
        const workbook = XLSX.read(data, { type: 'array' });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rows = XLSX.utils.sheet_to_json(sheet);

        if (!rows.length) {
          importStatus.textContent = 'Arquivo vazio.';
          importStatus.className = 'import-status error';
          return;
        }

        // Group by "Tipo de entrada", sum "Sua comissão"
        const groups = {};
        let vendedor = '';

        rows.forEach(row => {
          const tipo = row['Tipo de entrada'];
          const comissao = parseFloat(row['Sua comissão']) || 0;
          const valorVenda = parseFloat(row['Valor da venda']) || 0;

          if (!tipo) return;

          if (!vendedor && row['Vendedor']) {
            vendedor = row['Vendedor'];
          }

          if (!groups[tipo]) {
            groups[tipo] = { comissao: 0, valorVenda: 0, count: 0 };
          }
          groups[tipo].comissao += comissao;
          groups[tipo].valorVenda += valorVenda;
          groups[tipo].count++;
        });

        // Fill form
        clientNameInput.value = vendedor;
        platformInput.value = 'Privacy';

        // Clear existing product rows
        productsContainer.innerHTML = '';

        // Add a product row for each type
        const tipos = Object.keys(groups);
        tipos.forEach(tipo => {
          const g = groups[tipo];
          const clone = productTemplate.content.cloneNode(true);
          const row = clone.querySelector('.product-row');

          row.querySelector('.product-name').value = tipo + ' (' + g.count + ')';
          row.querySelector('.product-value').value = g.valorVenda.toFixed(2);

          row.querySelector('.btn-remove').addEventListener('click', () => {
            row.remove();
            updatePreview();
          });

          productsContainer.appendChild(clone);
        });

        // Apply fixed commission if set
        if (fixedCommissionInput.value) {
          applyFixedCommission();
        } else {
          updatePreview();
        }

        const totalComissao = Object.values(groups).reduce((s, g) => s + g.comissao, 0);
        importStatus.textContent = tipos.length + ' tipos importados — ' +
          rows.length + ' transações — Comissão total: ' +
          formatBRL(totalComissao);
        importStatus.className = 'import-status success';
      } catch (err) {
        console.error('Import error:', err);
        importStatus.textContent = 'Erro ao ler arquivo: ' + err.message;
        importStatus.className = 'import-status error';
      }
    };

    reader.readAsArrayBuffer(file);
    // Reset so the same file can be re-imported
    importInput.value = '';
  }

  // --- Toast notification ---
  function showToast(message, type, detail) {
    var existing = document.querySelector('.toast');
    if (existing) existing.remove();
    var el = document.createElement('div');
    el.className = 'toast ' + type;
    el.innerHTML = message + (detail ? '<span class="toast-path">' + detail + '</span>' : '');
    document.body.appendChild(el);
    requestAnimationFrame(function() { el.classList.add('show'); });
    setTimeout(function() {
      el.classList.remove('show');
      setTimeout(function() { el.remove(); }, 300);
    }, 5000);
  }

  // --- PDF generation (delegates to pdf.js) ---
  async function onGeneratePDF() {
    generatePdfBtn.disabled = true;
    generatePdfBtn.textContent = 'Gerando...';
    try {
      var fileName = await generateInvoicePDF({ clientName: clientNameInput.value });
      showToast('PDF gerado com sucesso!', 'success', fileName + ' salvo na pasta de Downloads');
    } catch (e) {
      console.error('PDF generation failed:', e);
      showToast('Erro ao gerar PDF. Tente novamente.', 'error');
    } finally {
      generatePdfBtn.disabled = false;
      generatePdfBtn.textContent = 'Gerar PDF';
    }
  }

  // --- Start ---
  init();
})();

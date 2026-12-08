(() => {
  'use strict';

  const PRICE_URL = 'https://mempool.space/api/v1/prices';
  const LNURLP_URL = 'https://21.gifts/.well-known/lnurlp/joshua';
  const CHF_AMOUNT = 0.01;
  const FALLBACK_SATS = 25;
  const INVOICE_LIFETIME_MS = 10 * 60 * 1000;
  const SVG_NS = 'http://www.w3.org/2000/svg';

  const qrField = document.querySelector('#qr-field');
  const staticQr = document.querySelector('#static-qr');
  const satAmount = document.querySelector('#sat-amount');
  const fallbackMessage = document.querySelector('#fallback-message');
  const invoiceText = document.querySelector('#invoice-text');
  const copyButton = document.querySelector('#copy-button');
  const newInvoiceButton = document.querySelector('#new-invoice');
  const expiry = document.querySelector('#expiry');
  const errorMessage = document.querySelector('#error-message');

  let invoice = '';
  let expiryTimer;
  let requestNumber = 0;

  function setInvoiceText(text) {
    invoiceText.textContent = text;
  }

  function createQrSvg(content) {
    const qr = qrcode(0, 'M');
    qr.addData(content, 'Alphanumeric');
    qr.make();

    const margin = 4;
    const moduleCount = qr.getModuleCount();
    const size = moduleCount + margin * 2;
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', `0 0 ${size} ${size}`);
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Lightning invoice QR code');
    svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');

    const background = document.createElementNS(SVG_NS, 'rect');
    background.setAttribute('width', String(size));
    background.setAttribute('height', String(size));
    background.setAttribute('fill', '#ffffff');
    svg.append(background);

    let pathData = '';
    for (let row = 0; row < moduleCount; row += 1) {
      for (let column = 0; column < moduleCount; column += 1) {
        if (qr.isDark(row, column)) {
          pathData += `M${column + margin} ${row + margin}h1v1h-1z`;
        }
      }
    }

    const modules = document.createElementNS(SVG_NS, 'path');
    modules.setAttribute('d', pathData);
    modules.setAttribute('fill', '#000000');
    svg.append(modules);
    return svg;
  }

  async function getJson(url) {
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) {
      throw new Error(`Request failed (${response.status})`);
    }

    const data = await response.json();
    if (data && data.status === 'ERROR') {
      throw new Error(typeof data.reason === 'string' ? data.reason : 'The payment service returned an error');
    }
    return data;
  }

  function startCountdown(expiresAt) {
    clearInterval(expiryTimer);

    const update = () => {
      const remaining = Math.max(0, expiresAt - Date.now());
      const totalSeconds = Math.ceil(remaining / 1000);
      const minutes = Math.floor(totalSeconds / 60);
      const seconds = String(totalSeconds % 60).padStart(2, '0');
      expiry.textContent = `Invoice expires in ${String(minutes).padStart(2, '0')}:${seconds}`;

      if (remaining <= 0) {
        clearInterval(expiryTimer);
        void refreshInvoice();
      }
    };

    update();
    expiryTimer = setInterval(update, 1000);
  }

  function showFallback(error) {
    clearInterval(expiryTimer);
    invoice = '';
    satAmount.textContent = String(FALLBACK_SATS);
    staticQr.removeAttribute('hidden');
    qrField.replaceChildren(staticQr);
    qrField.setAttribute('aria-busy', 'false');
    fallbackMessage.hidden = false;
    setInvoiceText('Static payment fallback · enter the amount in your wallet');
    copyButton.disabled = true;
    expiry.textContent = 'Static QR does not expire';
    errorMessage.textContent = `A fresh invoice is unavailable. ${error.message}`;
    errorMessage.hidden = false;
  }

  async function refreshInvoice() {
    const currentRequest = ++requestNumber;
    clearInterval(expiryTimer);
    invoice = '';
    copyButton.disabled = true;
    copyButton.textContent = 'Copy';
    newInvoiceButton.disabled = true;
    qrField.setAttribute('aria-busy', 'true');
    setInvoiceText('Loading a fresh invoice…');
    expiry.textContent = 'Invoice expires in --:--';
    errorMessage.hidden = true;

    try {
      const [prices, lnurlPay] = await Promise.all([
        getJson(PRICE_URL),
        getJson(LNURLP_URL),
      ]);

      const chfPerBtc = Number(prices.CHF);
      if (!Number.isFinite(chfPerBtc) || chfPerBtc <= 0) {
        throw new Error('The CHF exchange rate is invalid.');
      }
      if (lnurlPay.tag !== 'payRequest' || typeof lnurlPay.callback !== 'string') {
        throw new Error('The Lightning address response is invalid.');
      }

      const sats = Math.max(1, Math.round((CHF_AMOUNT / chfPerBtc) * 1e8));
      const millisats = sats * 1000;
      const minimum = Number(lnurlPay.minSendable);
      const maximum = Number(lnurlPay.maxSendable);
      if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || millisats < minimum || millisats > maximum) {
        throw new Error('The 1-cent amount is outside the Lightning address limits.');
      }

      const callback = new URL(lnurlPay.callback);
      if (callback.protocol !== 'https:') {
        throw new Error('The Lightning callback is not secure.');
      }
      callback.searchParams.set('amount', String(millisats));
      const invoiceResponse = await getJson(callback.href);
      if (typeof invoiceResponse.pr !== 'string' || invoiceResponse.pr.length === 0) {
        throw new Error('The payment service did not return an invoice.');
      }
      if (currentRequest !== requestNumber) {
        return;
      }

      invoice = invoiceResponse.pr;
      satAmount.textContent = String(sats);
      qrField.replaceChildren(createQrSvg(`lightning:${invoice}`.toUpperCase()));
      qrField.setAttribute('aria-busy', 'false');
      fallbackMessage.hidden = true;
      setInvoiceText(invoice);
      copyButton.disabled = false;
      startCountdown(Date.now() + INVOICE_LIFETIME_MS);
    } catch (error) {
      if (currentRequest === requestNumber) {
        showFallback(error instanceof Error ? error : new Error('Unknown payment error.'));
      }
    } finally {
      if (currentRequest === requestNumber) {
        newInvoiceButton.disabled = false;
      }
    }
  }

  copyButton.addEventListener('click', async () => {
    if (!invoice) {
      return;
    }

    try {
      await navigator.clipboard.writeText(invoice);
      copyButton.textContent = 'Copied';
      window.setTimeout(() => {
        copyButton.textContent = 'Copy';
      }, 1600);
    } catch {
      errorMessage.textContent = 'Copy failed. Select the invoice text and copy it manually.';
      errorMessage.hidden = false;
    }
  });

  newInvoiceButton.addEventListener('click', () => {
    void refreshInvoice();
  });

  void refreshInvoice();
})();

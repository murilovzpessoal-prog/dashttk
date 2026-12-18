(function (global) {
  'use strict';

  const STORAGE_MARKET = 'dashttk_i18n_market';
  const STORAGE_CURRENCY = 'dashttk_i18n_currency';

  const PT_MONTHS = {
    jan: 0, janeiro: 0,
    fev: 1, fevereiro: 1,
    mar: 2, 'março': 2, marco: 2,
    abr: 3, abril: 3,
    mai: 4, maio: 4,
    jun: 5, junho: 5,
    jul: 6, julho: 6,
    ago: 7, agosto: 7,
    set: 8, setembro: 8,
    out: 9, outubro: 9,
    nov: 10, novembro: 10,
    dez: 11, dezembro: 11,
  };

  const PT_MONTH_BTN_SET = new Set([
    'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
    'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez',
  ]);

  // WeakMaps to preserve canonical original Portuguese strings without mutating React internals
  const originalTextMap = new WeakMap();
  const lastAppliedTextMap = new WeakMap();
  const originalAttrMap = new WeakMap();
  const lastAppliedAttrMap = new WeakMap();

  const TRANSLATED_ATTRS = ['title', 'placeholder', 'alt', 'aria-label'];

  let currentMarketId = 'BR';
  let currentCurrencyCode = 'BRL';
  let isMutating = false;
  let scheduled = false;
  let modalOpen = false;
  let activeRegionTab = 'all';
  let searchQuery = '';
  let observer = null;

  function getConfig() {
    return global.DASHTTK_I18N_CONFIG || {
      MARKETS: [],
      CURRENCIES: {},
      DEFAULT_MARKET_ID: 'BR',
      DEFAULT_CURRENCY_CODE: 'BRL',
    };
  }

  function getDicts() {
    return global.DASHTTK_I18N_DICTIONARIES || {};
  }

  function getMarket(id) {
    const cfg = getConfig();
    const targetId = id || currentMarketId;
    return (
      cfg.MARKETS.find((m) => m.id === targetId) ||
      cfg.MARKETS.find((m) => m.id === cfg.DEFAULT_MARKET_ID) ||
      cfg.MARKETS[0]
    );
  }

  function getCurrency(code) {
    const cfg = getConfig();
    const targetCode = code || currentCurrencyCode;
    return cfg.CURRENCIES[targetCode] || cfg.CURRENCIES[cfg.DEFAULT_CURRENCY_CODE] || {
      code: 'BRL',
      symbol: 'R$',
      name: 'Real Brasileiro',
      spaceAfter: true,
    };
  }

  function getDict(market) {
    const m = market || getMarket();
    const dicts = getDicts();
    return dicts[m.dictKey] || dicts[m.locale] || dicts['pt-BR'] || { ui: {}, exact: {}, patterns: {} };
  }

  function loadPreferences() {
    const cfg = getConfig();
    try {
      const savedMarket = global.localStorage.getItem(STORAGE_MARKET);
      const savedCurrency = global.localStorage.getItem(STORAGE_CURRENCY);
      if (savedMarket && cfg.MARKETS.some((m) => m.id === savedMarket)) {
        currentMarketId = savedMarket;
      } else {
        currentMarketId = cfg.DEFAULT_MARKET_ID;
      }
      if (savedCurrency && cfg.CURRENCIES[savedCurrency]) {
        currentCurrencyCode = savedCurrency;
      } else {
        currentCurrencyCode = getMarket(currentMarketId).defaultCurrency || cfg.DEFAULT_CURRENCY_CODE;
      }
    } catch {
      currentMarketId = cfg.DEFAULT_MARKET_ID;
      currentCurrencyCode = cfg.DEFAULT_CURRENCY_CODE;
    }
  }

  function savePreferences() {
    try {
      global.localStorage.setItem(STORAGE_MARKET, currentMarketId);
      global.localStorage.setItem(STORAGE_CURRENCY, currentCurrencyCode);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
  }

  // =========================================================================
  // Intl Regional Formatters (Zero FX Conversion — Format Only)
  // =========================================================================

  function parseBrNumber(str) {
    if (typeof str !== 'string') return NaN;
    const clean = str.trim().replace(/\./g, '').replace(',', '.');
    return Number(clean);
  }

  function getNumberLocale(market, currency) {
    const m = market || getMarket();
    const cur = currency || getCurrency();
    if (cur.code === m.defaultCurrency) return m.locale;
    return cur.numberLocale || m.locale;
  }

  function formatNumber(num, minFrac, maxFrac, locale) {
    if (!Number.isFinite(num)) return String(num);
    const loc = locale || getNumberLocale();
    try {
      const opts = {};
      if (typeof minFrac === 'number') opts.minimumFractionDigits = minFrac;
      if (typeof maxFrac === 'number') opts.maximumFractionDigits = maxFrac;
      return new Intl.NumberFormat(loc, opts).format(num);
    } catch {
      return String(num);
    }
  }

  function formatMoney(num, minFrac, maxFrac, locale, currency) {
    const cur = currency || getCurrency();
    const loc = locale || getNumberLocale(undefined, cur);
    const formatted = formatNumber(num, minFrac, maxFrac, loc);
    return cur.symbol + (cur.spaceAfter ? ' ' : '') + formatted;
  }

  function formatDate(year, month0, day, locale) {
    const loc = locale || getMarket().locale;
    // Official TikTok Shop UK & US both render dates in "Jan 30, 2026" style
    const dateLoc = loc === 'en-GB' ? 'en-US' : loc;
    try {
      return new Intl.DateTimeFormat(dateLoc, {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
      }).format(new Date(year, month0, day));
    } catch {
      return `${day}/${month0 + 1}/${year}`;
    }
  }

  function formatMonthDay(month0, day, locale) {
    const loc = locale || getMarket().locale;
    try {
      return new Intl.DateTimeFormat(loc, {
        day: 'numeric',
        month: 'short',
      }).format(new Date(2026, month0, day));
    } catch {
      return `${String(day).padStart(2, '0')}/${String(month0 + 1).padStart(2, '0')}`;
    }
  }

  function formatMonthShort(month0, locale) {
    const loc = locale || getMarket().locale;
    try {
      const raw = new Intl.DateTimeFormat(loc, { month: 'short' }).format(new Date(2026, month0, 1));
      // Keep circular month buttons crisp (remove trailing dot on Latin short months only)
      return /^[A-Za-zÀ-ÿ]+\.$/.test(raw) ? raw.slice(0, -1) : raw;
    } catch {
      return String(month0 + 1);
    }
  }

  function formatTimeHM(hour, minute, locale) {
    const loc = locale || getMarket().locale;
    try {
      return new Intl.DateTimeFormat(loc, {
        hour: '2-digit',
        minute: '2-digit',
      }).format(new Date(2026, 0, 1, hour, minute));
    } catch {
      return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    }
  }

  function formatCompactValue(rawToken, locale, patterns) {
    const m = /^([\d.,]+)\s*(k|K|mi|M)?$/.exec(rawToken.trim());
    if (!m) return rawToken;
    const numStr = m[1];
    const unit = m[2] || '';
    let val;
    let decLen = 0;

    if (numStr.includes(',') && numStr.includes('.')) {
      // Brazilian 1.234,56
      val = parseBrNumber(numStr);
      decLen = (numStr.split(',')[1] || '').length;
    } else if (numStr.includes(',')) {
      val = parseBrNumber(numStr);
      decLen = (numStr.split(',')[1] || '').length;
    } else if (numStr.includes('.')) {
      const parts = numStr.split('.');
      if (parts.length === 2 && parts[1].length <= 2) {
        // Already dot decimal like 66.1K or 11.4K
        val = Number(numStr);
        decLen = parts[1].length;
      } else {
        // Thousands separator like 4.756
        val = Number(numStr.replace(/\./g, ''));
        decLen = 0;
      }
    } else {
      val = Number(numStr);
      decLen = 0;
    }

    if (!Number.isFinite(val)) return rawToken;
    const formatted = formatNumber(val, decLen, decLen, locale);
    if (!unit) return formatted;
    if (unit === 'mi') return formatted + (patterns.compactMillion || 'M');
    return formatted + unit;
  }

  // =========================================================================
  // Core Translation Function
  // =========================================================================

  function translateText(raw, parentEl) {
    if (typeof raw !== 'string' || !raw) return raw;

    const market = getMarket();
    const currency = getCurrency();
    const numLocale = getNumberLocale(market, currency);
    const dict = getDict(market);
    const exact = dict.exact || {};
    const patterns = dict.patterns || {};
    const isDefaultAll = market.id === 'BR' && currency.code === 'BRL';

    if (isDefaultAll) return raw;

    // 1. Standalone currency symbol tokens ("R$", "R$ ", "R$\u00a0", "+R$", "-R$", "Taxa de serviço: R$")
    if (raw === 'R$') return currency.symbol;
    if (raw === 'R$ ') return currency.symbol + (currency.spaceAfter ? ' ' : '');
    if (raw === 'R$\u00a0') return currency.symbol + (currency.spaceAfter ? '\u00a0' : '');
    if (raw === '+R$') return '+' + currency.symbol;
    if (raw === '-R$') return '-' + currency.symbol;
    if (raw === 'Taxa de serviço: R$') {
      const feeLabel = patterns.serviceFeePrefix || (market.dictKey === 'pt-BR' || market.dictKey === 'pt-PT' ? 'Taxa de serviço: ' : 'Service fee: ');
      return feeLabel + currency.symbol;
    }

    // 1.5 Context-aware split multi-line labels for official English (US & UK) terminology
    if ((market.dictKey === 'en-US' || market.dictKey === 'en-GB') && parentEl && parentEl.childNodes) {
      if (raw === 'Itens vendidos') {
        const hasAttrSibling = Array.from(parentEl.childNodes).some((ch) => {
          if (ch.nodeType !== 3) return false;
          const orig = originalTextMap.get(ch) || ch.nodeValue || '';
          return orig.trim() === 'atribuídos';
        });
        if (hasAttrSibling) return 'Attr. items';
      }
      if (raw === 'Comissão') {
        const hasEstSibling = Array.from(parentEl.childNodes).some((ch) => {
          if (ch.nodeType !== 3) return false;
          const orig = originalTextMap.get(ch) || ch.nodeValue || '';
          return orig.trim() === 'estimada';
        });
        if (hasEstSibling) return 'Est.';
      }
    }

    // 2. Exact dictionary match (including exact whitespace preservation)
    if (Object.prototype.hasOwnProperty.call(exact, raw)) {
      return exact[raw].replace(/\{symbol\}/g, currency.symbol);
    }

    const leadSpace = (raw.match(/^\s*/) || [''])[0];
    const trailSpace = (raw.match(/\s*$/) || [''])[0];
    const trimmed = raw.trim();
    if (!trimmed) return raw;

    if (Object.prototype.hasOwnProperty.call(exact, trimmed)) {
      return leadSpace + exact[trimmed].replace(/\{symbol\}/g, currency.symbol) + trailSpace;
    }

    // Special case: pt-BR language with non-BRL currency still needs (R$) labels updated
    if (market.dictKey === 'pt-BR' && trimmed.includes('(R$)')) {
      return raw.replace(/\(R\$\)/g, `(${currency.symbol})`);
    }

    // 3. Split React sibling fragments (from JSX children arrays)
    if (raw === ' produtos no catálogo') {
      const tpl = patterns.catalogProducts || '{n} products in catalog';
      return ' ' + tpl.replace('{n}', '').trim();
    }
    if (raw === ' vendas') {
      const tpl = patterns.sales || '{n} sales';
      return ' ' + tpl.replace('{n}', '').trim();
    }
    if (raw === ' itens') {
      const tpl = patterns.items || '{n} items';
      return ' ' + tpl.replace('{n}', '').trim();
    }
    if (raw === 'GMV gerado (') {
      const tpl = patterns.gmvGenerated || 'GMV generated ({n} qty):';
      const idx = tpl.indexOf('{n}');
      return idx >= 0 ? tpl.slice(0, idx) : tpl;
    }
    if (raw === ' un):') {
      const tpl = patterns.gmvGenerated || 'GMV generated ({n} qty):';
      const idx = tpl.indexOf('{n}');
      return idx >= 0 ? tpl.slice(idx + 3) : raw;
    }
    if (raw === 'Cálculo automático para ') {
      const tpl = patterns.autoCalcFor || 'Auto calculation for {period}';
      const idx = tpl.indexOf('{period}');
      return idx >= 0 ? tpl.slice(0, idx) : tpl;
    }
    if (raw === 'Horário atual (') {
      const tpl = patterns.currentTime || 'Current time ({time})';
      const idx = tpl.indexOf('{time}');
      return idx >= 0 ? tpl.slice(0, idx) : tpl;
    }
    if (raw === '% do dia') {
      const tpl = patterns.pctOfDay || '{pct}% of day';
      return tpl.replace('{pct}', '');
    }
    if (raw === '% da meta (R$ ') {
      const tpl = patterns.pctOfTarget || '{pct}% of target ({symbol} ';
      return tpl.replace('{pct}', '').replace('{symbol}', currency.symbol);
    }
    if (raw === 'Toda vez que você recarregar a página, a comissão e as vendas de ') {
      return patterns.autoUpdateStart || raw;
    }
    if (raw === ' serão atualizadas de acordo com o horário atual até atingir 100% da sua meta às 23:59.') {
      const t2359 = formatTimeHM(23, 59, market.locale);
      return (patterns.autoUpdateEnd || raw).replace('{time}', t2359);
    }
    if (raw === 'Vídeo ') {
      const tpl = patterns.videoNum || 'Video {n}';
      return tpl.replace('{n}', '');
    }
    if (raw === 'Produto Promovido #') {
      const tpl = patterns.promotedProduct || 'Promoted Product #{n}';
      return tpl.replace('{n}', '');
    }

    // 4. Month Picker short buttons ("Jan" .. "Dez")
    if (PT_MONTH_BTN_SET.has(trimmed) && parentEl && parentEl.tagName === 'BUTTON') {
      const mIdx = PT_MONTHS[trimmed.toLowerCase()];
      if (typeof mIdx === 'number') {
        return formatMonthShort(mIdx, market.locale);
      }
    }

    // 5. Date Ranges: "10 de jun. de 2026 - 16 de jun. de 2026 (GMT-3)" or full month names
    const rangeMatch = /^(\d{1,2})\s+de\s+([a-zç]{3,10})\.?\s+de\s+(\d{4})\s*-\s*(\d{1,2})\s+de\s+([a-zç]{3,10})\.?\s+de\s+(\d{4})(\s*\(GMT[+-]?\d+\))?$/i.exec(trimmed);
    if (rangeMatch) {
      const m1 = PT_MONTHS[rangeMatch[2].toLowerCase()];
      const m2 = PT_MONTHS[rangeMatch[5].toLowerCase()];
      if (typeof m1 === 'number' && typeof m2 === 'number') {
        const d1 = formatDate(Number(rangeMatch[3]), m1, Number(rangeMatch[1]), market.locale);
        const d2 = formatDate(Number(rangeMatch[6]), m2, Number(rangeMatch[4]), market.locale);
        const tz = rangeMatch[7] ? ` (${market.gmtLabel})` : '';
        return leadSpace + `${d1} - ${d2}${tz}` + trailSpace;
      }
    }

    // 5.5 Date with time (Histórico de ganhos -> Pagamentos): "16 de dez de 2026, 09:00"
    const dateTimeMatch = /^(\d{1,2})\s+de\s+([a-zç]{3,10})\.?\s+de\s+(\d{4}),\s*(\d{2}):(\d{2})(?::(\d{2}))?$/i.exec(trimmed);
    if (dateTimeMatch) {
      const m1 = PT_MONTHS[dateTimeMatch[2].toLowerCase()];
      if (typeof m1 === 'number') {
        const d1 = formatDate(Number(dateTimeMatch[3]), m1, Number(dateTimeMatch[1]), market.locale);
        const tm = dateTimeMatch[6]
          ? `${dateTimeMatch[4]}:${dateTimeMatch[5]}:${dateTimeMatch[6]}`
          : `${dateTimeMatch[4]}:${dateTimeMatch[5]}`;
        return leadSpace + `${d1}, ${tm}` + trailSpace;
      }
    }

    // 6. Single Date with days: "1 de out. de 2026 (31 dias)"
    const monthDaysMatch = /^(\d{1,2})\s+de\s+([a-zç]{3,10})\.?\s+de\s+(\d{4})\s*\((\d+)\s+dias\)$/i.exec(trimmed);
    if (monthDaysMatch) {
      const m1 = PT_MONTHS[monthDaysMatch[2].toLowerCase()];
      if (typeof m1 === 'number') {
        const d1 = formatDate(Number(monthDaysMatch[3]), m1, Number(monthDaysMatch[1]), market.locale);
        const daysLabel = (patterns.days || '({n} days)').replace('{n}', formatNumber(Number(monthDaysMatch[4]), 0, 0, market.locale));
        return leadSpace + `${d1} ${daysLabel}` + trailSpace;
      }
    }

    // 7. Single Date with optional GMT: "13 de set. de 2026 (GMT-3)"
    const singleDateMatch = /^(\d{1,2})\s+de\s+([a-zç]{3,10})\.?\s+de\s+(\d{4})(\s*\(GMT[+-]?\d+\))?$/i.exec(trimmed);
    if (singleDateMatch) {
      const m1 = PT_MONTHS[singleDateMatch[2].toLowerCase()];
      if (typeof m1 === 'number') {
        const d1 = formatDate(Number(singleDateMatch[3]), m1, Number(singleDateMatch[1]), market.locale);
        const tz = singleDateMatch[4] ? ` (${market.gmtLabel})` : '';
        return leadSpace + `${d1}${tz}` + trailSpace;
      }
    }

    // 7.5 Day + Month without year (Histórico de ganhos -> Receita diária): "17 de dezembro"
    const dayMonthMatch = /^(\d{1,2})\s+de\s+([a-zç]{3,10})\.?$/i.exec(trimmed);
    if (dayMonthMatch) {
      const m1 = PT_MONTHS[dayMonthMatch[2].toLowerCase()];
      if (typeof m1 === 'number') {
        const d1 = formatMonthDay(m1, Number(dayMonthMatch[1]), market.locale);
        return leadSpace + d1 + trailSpace;
      }
    }

    // 8. "Termina em 17/09" / "Começa em 04/12"
    const endsMatch = /^Termina em\s+(\d{1,2})\/(\d{1,2})$/i.exec(trimmed);
    if (endsMatch) {
      const d = formatMonthDay(Number(endsMatch[2]) - 1, Number(endsMatch[1]), market.locale);
      return leadSpace + (patterns.endsOn || 'Ends {date}').replace('{date}', d) + trailSpace;
    }
    const startsMatch = /^Começa em\s+(\d{1,2})\/(\d{1,2})$/i.exec(trimmed);
    if (startsMatch) {
      const d = formatMonthDay(Number(startsMatch[2]) - 1, Number(startsMatch[1]), market.locale);
      return leadSpace + (patterns.startsOn || 'Starts {date}').replace('{date}', d) + trailSpace;
    }

    // 9. "Concluído por 29/10/20..."
    const completedMatch = /^Concluído por\s+(\d{1,2})\/(\d{1,2})\/(\d{2,4})\.\.\.$/i.exec(trimmed);
    if (completedMatch) {
      const yr =
        completedMatch[3] === '20'
          ? 2026
          : completedMatch[3].length === 2
          ? 2000 + Number(completedMatch[3])
          : Number(completedMatch[3]);
      const d = formatDate(yr, Number(completedMatch[2]) - 1, Number(completedMatch[1]), market.locale);
      return leadSpace + (patterns.completedBy || 'Completed by {date}...').replace('{date}', d) + trailSpace;
    }

    // 10. "Nível 4"
    const levelMatch = /^Nível\s+(\d+)$/i.exec(trimmed);
    if (levelMatch) {
      return leadSpace + (patterns.level || 'Level {n}').replace('{n}', levelMatch[1]) + trailSpace;
    }

    // 11. "R$ 33.448 GMV necessário para alcançar..."
    const gmvNeedMatch = /^R\$\s*([\d.,]+)\s+GMV necessário para alcançar\.\.\.$/i.exec(trimmed);
    if (gmvNeedMatch) {
      const val = parseBrNumber(gmvNeedMatch[1]);
      const amt = formatMoney(val, 0, 0, numLocale, currency);
      return leadSpace + (patterns.gmvNeeded || '{amount} GMV needed to reach...').replace('{amount}', amt) + trailSpace;
    }

    // 12. "Desconto de R$ 1,00"
    const discountMatch = /^Desconto de\s+R\$\s*([\d.,]+)$/i.exec(trimmed);
    if (discountMatch) {
      const val = parseBrNumber(discountMatch[1]);
      const decs = discountMatch[1].includes(',') ? (discountMatch[1].split(',')[1] || '').length : 0;
      const amt = formatMoney(val, decs, decs, numLocale, currency);
      return leadSpace + (patterns.discountOf || '{amount} off').replace('{amount}', amt) + trailSpace;
    }

    // 13. "R$ 5,00 em recompens..."
    const rewardsMatch = /^R\$\s*([\d.,]+)\s+em recompens\.\.\.$/i.exec(trimmed);
    if (rewardsMatch) {
      const val = parseBrNumber(rewardsMatch[1]);
      const decs = rewardsMatch[1].includes(',') ? (rewardsMatch[1].split(',')[1] || '').length : 0;
      const amt = formatMoney(val, decs, decs, numLocale, currency);
      return leadSpace + (patterns.inRewards || '{amount} in rewards...').replace('{amount}', amt) + trailSpace;
    }

    // 14. Inline currency value: "R$ 54,88", "R$ 5,00", "R$ 17.100,00"
    const inlineMoneyMatch = /^R\$\s*([\d.,]+)$/.exec(trimmed);
    if (inlineMoneyMatch) {
      const val = parseBrNumber(inlineMoneyMatch[1]);
      if (Number.isFinite(val)) {
        const decs = inlineMoneyMatch[1].includes(',') ? (inlineMoneyMatch[1].split(',')[1] || '').length : 0;
        return leadSpace + formatMoney(val, decs, decs, numLocale, currency) + trailSpace;
      }
    }

    // 15. Sold counts: "66.1K vendido", "4756 vendidos", "20.6K vendidos online"
    const soldOnlineMatch = /^([\d.,]+[KkMm]?)\s+vendidos online$/i.exec(trimmed);
    if (soldOnlineMatch) {
      const numFmt = formatCompactValue(soldOnlineMatch[1], numLocale, patterns);
      return leadSpace + (patterns.soldOnline || '{n} sold online').replace('{n}', numFmt) + trailSpace;
    }
    const soldPluralMatch = /^([\d.,]+[KkMm]?)\s+vendidos$/i.exec(trimmed);
    if (soldPluralMatch) {
      const numFmt = formatCompactValue(soldPluralMatch[1], numLocale, patterns);
      return leadSpace + (patterns.soldPlural || '{n} sold').replace('{n}', numFmt) + trailSpace;
    }
    const soldSingularMatch = /^([\d.,]+[KkMm]?)\s+vendido$/i.exec(trimmed);
    if (soldSingularMatch) {
      const numFmt = formatCompactValue(soldSingularMatch[1], numLocale, patterns);
      return leadSpace + (patterns.soldSingular || '{n} sold').replace('{n}', numFmt) + trailSpace;
    }

    // 16. Whole-string counts: "24 produtos no catálogo", "30 vendas", "5 itens"
    const catMatch = /^(\d+)\s+produtos no catálogo$/i.exec(trimmed);
    if (catMatch) {
      return leadSpace + (patterns.catalogProducts || '{n} products in catalog').replace('{n}', formatNumber(Number(catMatch[1]), 0, 0, numLocale)) + trailSpace;
    }
    const salesMatch = /^(\d+)\s+vendas$/i.exec(trimmed);
    if (salesMatch) {
      return leadSpace + (patterns.sales || '{n} sales').replace('{n}', formatNumber(Number(salesMatch[1]), 0, 0, numLocale)) + trailSpace;
    }
    const itemsMatch = /^(\d+)\s+itens$/i.exec(trimmed);
    if (itemsMatch) {
      return leadSpace + (patterns.items || '{n} items').replace('{n}', formatNumber(Number(itemsMatch[1]), 0, 0, numLocale)) + trailSpace;
    }

    // 17. "Vídeo 12" / "Produto Promovido #3"
    const vidMatch = /^Vídeo\s+(\d+)$/.exec(trimmed);
    if (vidMatch) {
      return leadSpace + (patterns.videoNum || 'Video {n}').replace('{n}', vidMatch[1]) + trailSpace;
    }
    const promMatch = /^Produto Promovido #(\d+)$/.exec(trimmed);
    if (promMatch) {
      return leadSpace + (patterns.promotedProduct || 'Promoted Product #{n}').replace('{n}', promMatch[1]) + trailSpace;
    }

    // 18. Time string inside current time banner: "14:32"
    const timeMatch = /^(\d{2}):(\d{2})$/.exec(trimmed);
    if (timeMatch) {
      return leadSpace + formatTimeHM(Number(timeMatch[1]), Number(timeMatch[2]), market.locale) + trailSpace;
    }

    // 19. Regional number formatting (uses currency's native locale when currency differs)
    if (numLocale !== 'pt-BR') {
      // Percentage: "+12.40%", "-13.40%", "+0%"
      const pctMatch = /^([+-])(\d+(?:\.\d+)?)%$/.exec(trimmed);
      if (pctMatch) {
        const val = Number(pctMatch[2]);
        const decs = pctMatch[2].includes('.') ? pctMatch[2].split('.')[1].length : 0;
        return leadSpace + pctMatch[1] + formatNumber(val, decs, decs, numLocale) + '%' + trailSpace;
      }

      // Compact numbers: "17,1k", "5,0K", "100,0K", "380,4K", "1,3 mi", "1,3M"
      const compactMatch = /^(\d{1,3}(?:\.\d{3})*,\d+|\d+,\d+)(\s*mi|[kKmM])$/.exec(trimmed);
      if (compactMatch) {
        const val = parseBrNumber(compactMatch[1]);
        const isEn = numLocale.startsWith('en-');
        const isWhole = Math.abs(val - Math.round(val)) < 1e-6;
        const decs = isEn && isWhole ? 0 : (compactMatch[1].split(',')[1] || '').length;
        const rawUnit = compactMatch[2].trim();
        const unit =
          rawUnit === 'mi' || rawUnit === 'M' || rawUnit === 'm'
            ? (patterns.compactMillion || 'M')
            : isEn
            ? 'K'
            : compactMatch[2];
        return leadSpace + formatNumber(val, decs, decs, numLocale) + unit + trailSpace;
      }

      // Brazilian formatted decimal: "17.100,00", "5.294,00", "136,99", "0,00", "55,2"
      const brDecMatch = /^(\d{1,3}(?:\.\d{3})*,\d+|\d+,\d+)$/.exec(trimmed);
      if (brDecMatch) {
        const val = parseBrNumber(brDecMatch[1]);
        const decs = (brDecMatch[1].split(',')[1] || '').length;
        return leadSpace + formatNumber(val, decs, decs, numLocale) + trailSpace;
      }

      // Brazilian formatted integer with thousands separator: "1.250", "33.448"
      const brIntMatch = /^(\d{1,3}(?:\.\d{3})+)$/.exec(trimmed);
      if (brIntMatch) {
        const val = Number(brIntMatch[1].replace(/\./g, ''));
        return leadSpace + formatNumber(val, 0, 0, numLocale) + trailSpace;
      }
    }

    return raw;
  }

  // =========================================================================
  // DOM Traversal & Safe React Reconciliation Bridge
  // =========================================================================

  function isIgnoredNode(node) {
    let el = node.nodeType === 1 ? node : node.parentElement;
    while (el) {
      if (el.getAttribute && el.getAttribute('data-i18n-ignore') === 'true') return true;
      if (el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'NOSCRIPT') return true;
      el = el.parentElement;
    }
    return false;
  }

  function isActivelyEdited(node) {
    const active = document.activeElement;
    if (!active || active === document.body) return false;
    if (active.isContentEditable && (active === node || active.contains(node))) return true;
    return false;
  }

  function syncCurrencySpacing(textNode, canonical) {
    if (
      canonical !== 'R$' &&
      canonical !== 'R$ ' &&
      canonical !== 'R$\u00a0' &&
      canonical !== '+R$' &&
      canonical !== '-R$' &&
      canonical !== 'Taxa de serviço: R$'
    ) return;
    const parentEl = textNode.parentElement;
    if (!parentEl) return;
    const currency = getCurrency();
    const tight = !currency.spaceAfter;
    const next = textNode.nextSibling;

    isMutating = true;
    try {
      if (tight) {
        parentEl.setAttribute('data-i18n-tight-currency', 'true');
        if (next && next.nodeType === 3) {
          const origNext = originalTextMap.get(next);
          if (origNext === undefined && /^[\s\u00a0]+$/.test(next.nodeValue || '')) {
            originalTextMap.set(next, next.nodeValue);
            next.nodeValue = '';
            lastAppliedTextMap.set(next, '');
          } else if (origNext !== undefined && /^[\s\u00a0]+$/.test(origNext)) {
            next.nodeValue = '';
            lastAppliedTextMap.set(next, '');
          }
        }
      } else {
        parentEl.removeAttribute('data-i18n-tight-currency');
        if (next && next.nodeType === 3) {
          const origNext = originalTextMap.get(next);
          if (origNext !== undefined && /^[\s\u00a0]+$/.test(origNext) && next.nodeValue !== origNext) {
            next.nodeValue = origNext;
            lastAppliedTextMap.set(next, origNext);
          }
        }
      }
    } finally {
      isMutating = false;
    }
  }

  function processTextNode(textNode) {
    if (!textNode || textNode.nodeType !== 3) return;
    if (isIgnoredNode(textNode) || isActivelyEdited(textNode)) return;

    const currentVal = textNode.nodeValue;
    if (!currentVal || !currentVal.trim()) return;

    const lastApplied = lastAppliedTextMap.get(textNode);
    let canonical;

    if (lastApplied !== undefined && currentVal === lastApplied) {
      canonical = originalTextMap.get(textNode);
    } else {
      // First time seen OR React updated this text node to a fresh value
      canonical = currentVal;
      originalTextMap.set(textNode, canonical);
    }

    if (typeof canonical !== 'string') return;
    const translated = translateText(canonical, textNode.parentElement);

    if (translated !== currentVal) {
      isMutating = true;
      try {
        textNode.nodeValue = translated;
        lastAppliedTextMap.set(textNode, translated);
      } finally {
        isMutating = false;
      }
    } else {
      lastAppliedTextMap.set(textNode, translated);
    }

    syncCurrencySpacing(textNode, canonical);
  }

  function processElementAttrs(el) {
    if (!el || el.nodeType !== 1 || isIgnoredNode(el)) return;

    let origAttrs = originalAttrMap.get(el);
    let lastAttrs = lastAppliedAttrMap.get(el);

    for (let i = 0; i < TRANSLATED_ATTRS.length; i++) {
      const attr = TRANSLATED_ATTRS[i];
      if (!el.hasAttribute(attr)) continue;
      const currentVal = el.getAttribute(attr);
      if (!currentVal) continue;

      if (!origAttrs) {
        origAttrs = {};
        originalAttrMap.set(el, origAttrs);
      }
      if (!lastAttrs) {
        lastAttrs = {};
        lastAppliedAttrMap.set(el, lastAttrs);
      }

      let canonical;
      if (lastAttrs[attr] !== undefined && currentVal === lastAttrs[attr]) {
        canonical = origAttrs[attr];
      } else {
        canonical = currentVal;
        origAttrs[attr] = canonical;
      }

      const translated = translateText(canonical, el);
      if (translated !== currentVal) {
        isMutating = true;
        try {
          el.setAttribute(attr, translated);
          lastAttrs[attr] = translated;
        } finally {
          isMutating = false;
        }
      } else {
        lastAttrs[attr] = translated;
      }
    }
  }

  function applyToTree(root) {
    if (!root) return;
    if (root.nodeType === 3) {
      processTextNode(root);
      return;
    }
    if (root.nodeType !== 1) return;
    if (isIgnoredNode(root)) return;

    processElementAttrs(root);

    const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
    let n;
    while ((n = walker.nextNode())) {
      if (n.nodeType === 3) {
        processTextNode(n);
      } else if (n.nodeType === 1) {
        processElementAttrs(n);
      }
    }
  }

  function applyAll() {
    const market = getMarket();
    document.documentElement.lang = market.locale;
    if (document.body) {
      applyToTree(document.body);
    }
  }

  function scheduleApply() {
    if (scheduled) return;
    scheduled = true;
    Promise.resolve().then(() => {
      scheduled = false;
      applyAll();
    });
  }

  // Safe contentEditable focus/blur handling so unlocked edits never corrupt stored numbers
  function setupContentEditableBridge() {
    document.addEventListener(
      'focusin',
      (e) => {
        const target = e.target;
        if (!target || !target.isContentEditable || isIgnoredNode(target)) return;
        const walker = document.createTreeWalker(target, NodeFilter.SHOW_TEXT, null);
        let tn;
        while ((tn = walker.nextNode())) {
          const orig = originalTextMap.get(tn);
          const last = lastAppliedTextMap.get(tn);
          if (orig !== undefined && last !== undefined && tn.nodeValue === last && orig !== last) {
            isMutating = true;
            try {
              tn.nodeValue = orig;
              lastAppliedTextMap.set(tn, orig);
            } finally {
              isMutating = false;
            }
          }
        }
      },
      true
    );

    document.addEventListener(
      'focusout',
      (e) => {
        const target = e.target;
        if (!target || !target.isContentEditable || isIgnoredNode(target)) return;
        setTimeout(() => {
          applyToTree(target);
        }, 0);
      },
      true
    );
  }

  function startObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver((mutations) => {
      if (isMutating) return;
      let needsFlush = false;
      for (let i = 0; i < mutations.length; i++) {
        const m = mutations[i];
        if (m.target && isIgnoredNode(m.target)) continue;
        if (m.type === 'characterData') {
          processTextNode(m.target);
        } else if (m.type === 'attributes') {
          processElementAttrs(m.target);
        } else if (m.type === 'childList') {
          for (let j = 0; j < m.addedNodes.length; j++) {
            const added = m.addedNodes[j];
            if (!isIgnoredNode(added)) {
              applyToTree(added);
              needsFlush = true;
            }
          }
        }
      }
      if (needsFlush) scheduleApply();
    });

    observer.observe(document.body, {
      subtree: true,
      childList: true,
      characterData: true,
      attributes: true,
      attributeFilter: TRANSLATED_ATTRS,
    });
  }

  // =========================================================================
  // Language, Region & Independent Currency Selector Modal UI
  // =========================================================================

  function ensurePortalRoot() {
    let root = document.getElementById('dashttk-i18n-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'dashttk-i18n-root';
      root.setAttribute('data-i18n-ignore', 'true');
      document.body.appendChild(root);
    }
    return root;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderModal() {
    const root = ensurePortalRoot();
    if (!modalOpen) {
      root.innerHTML = '';
      return;
    }

    const cfg = getConfig();
    const market = getMarket();
    const currency = getCurrency();
    const dict = getDict(market);
    const ui = dict.ui || {};

    const q = searchQuery.trim().toLowerCase();
    const filteredMarkets = cfg.MARKETS.filter((m) => {
      if (activeRegionTab !== 'all' && m.region !== activeRegionTab) return false;
      if (!q) return true;
      return (
        m.countryNative.toLowerCase().includes(q) ||
        m.countryEn.toLowerCase().includes(q) ||
        m.languageNative.toLowerCase().includes(q) ||
        m.defaultCurrency.toLowerCase().includes(q) ||
        m.locale.toLowerCase().includes(q)
      );
    });

    const currencyList = Object.values(cfg.CURRENCIES);

    const tabs = [
      { id: 'all', label: ui.tabAll || 'Todos' },
      { id: 'americas', label: ui.tabAmericas || 'Américas' },
      { id: 'europe', label: ui.tabEurope || 'Europa' },
      { id: 'asia', label: ui.tabAsia || 'Ásia' },
    ];

    const marketsHtml =
      filteredMarkets.length === 0
        ? `<div class="dashttk-i18n-empty">${escapeHtml(ui.noResults || 'Nenhum mercado encontrado.')}</div>`
        : filteredMarkets
            .map((m) => {
              const isSelected = m.id === market.id;
              const curObj = cfg.CURRENCIES[m.defaultCurrency];
              const subName =
                m.countryNative !== m.countryEn
                  ? `${m.countryNative} · ${m.countryEn}`
                  : m.countryNative;
              return `
                <button type="button" class="dashttk-i18n-item ${isSelected ? 'is-active' : ''}" data-market-id="${escapeHtml(m.id)}">
                  <span class="dashttk-i18n-flag" aria-hidden="true">${m.flag}</span>
                  <span class="dashttk-i18n-item-text">
                    <span class="dashttk-i18n-country">${escapeHtml(subName)}</span>
                    <span class="dashttk-i18n-lang">${escapeHtml(m.languageNative)}</span>
                  </span>
                  <span class="dashttk-i18n-meta">
                    <span class="dashttk-i18n-cur-badge">${escapeHtml(m.defaultCurrency)} ${curObj ? escapeHtml(curObj.symbol) : ''}</span>
                    ${
                      isSelected
                        ? `<svg class="dashttk-i18n-check" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
                        : ''
                    }
                  </span>
                </button>
              `;
            })
            .join('');

    const currenciesHtml = currencyList
      .map((c) => {
        const isActive = c.code === currency.code;
        return `
          <button type="button" class="dashttk-i18n-cur-btn ${isActive ? 'is-active' : ''}" data-currency-code="${escapeHtml(c.code)}" title="${escapeHtml(c.name)}">
            <span class="dashttk-i18n-cur-sym">${escapeHtml(c.symbol)}</span>
            <span class="dashttk-i18n-cur-code">${escapeHtml(c.code)}</span>
          </button>
        `;
      })
      .join('');

    const tabsHtml = tabs
      .map(
        (t) => `
          <button type="button" class="dashttk-i18n-tab ${activeRegionTab === t.id ? 'is-active' : ''}" data-region-tab="${escapeHtml(t.id)}">
            ${escapeHtml(t.label)}
          </button>
        `
      )
      .join('');

    root.innerHTML = `
      <div class="dashttk-i18n-backdrop" id="dashttk-i18n-backdrop" role="dialog" aria-modal="true" aria-label="${escapeHtml(ui.title || 'Idioma e região')}">
        <div class="dashttk-i18n-modal" id="dashttk-i18n-modal">
          <div class="dashttk-i18n-header">
            <div class="dashttk-i18n-header-left">
              <div class="dashttk-i18n-header-icon" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="10"></circle>
                  <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"></path>
                  <path d="M2 12h20"></path>
                </svg>
              </div>
              <div>
                <h3 class="dashttk-i18n-title">${escapeHtml(ui.title || 'Idioma e região')}</h3>
                <p class="dashttk-i18n-subtitle">${escapeHtml(ui.subtitle || 'Mercados oficiais do TikTok Shop')}</p>
              </div>
            </div>
            <button type="button" class="dashttk-i18n-close" id="dashttk-i18n-close" aria-label="${escapeHtml(ui.close || 'Fechar')}">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
              </svg>
            </button>
          </div>

          <div class="dashttk-i18n-controls">
            <div class="dashttk-i18n-search-wrap">
              <svg class="dashttk-i18n-search-icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                type="text"
                id="dashttk-i18n-search"
                class="dashttk-i18n-search"
                placeholder="${escapeHtml(ui.searchPlaceholder || 'Buscar país, idioma ou moeda...')}"
                value="${escapeHtml(searchQuery)}"
                autocomplete="off"
              />
            </div>
            <div class="dashttk-i18n-tabs" role="tablist">
              ${tabsHtml}
            </div>
          </div>

          <div class="dashttk-i18n-list" id="dashttk-i18n-list">
            ${marketsHtml}
          </div>

          <div class="dashttk-i18n-currency-section">
            <div class="dashttk-i18n-currency-header">
              <span class="dashttk-i18n-currency-label">${escapeHtml(ui.currencyLabel || 'Moeda de exibição (independente)')}</span>
              ${
                market.id !== 'BR' || currency.code !== 'BRL'
                  ? `<button type="button" class="dashttk-i18n-reset" id="dashttk-i18n-reset">${escapeHtml(ui.resetDefault || 'Restaurar padrão (BR)')}</button>`
                  : ''
              }
            </div>
            <div class="dashttk-i18n-currencies">
              ${currenciesHtml}
            </div>
          </div>

          <div class="dashttk-i18n-footer">
            <p class="dashttk-i18n-notice">${escapeHtml(ui.demoNotice || '')}</p>
          </div>
        </div>
      </div>
    `;

    // Wire events
    const backdrop = document.getElementById('dashttk-i18n-backdrop');
    const modal = document.getElementById('dashttk-i18n-modal');
    const closeBtn = document.getElementById('dashttk-i18n-close');
    const searchInput = document.getElementById('dashttk-i18n-search');
    const resetBtn = document.getElementById('dashttk-i18n-reset');

    if (backdrop) {
      backdrop.addEventListener('click', (ev) => {
        if (ev.target === backdrop) closeSelector();
      });
    }
    if (modal) {
      modal.addEventListener('click', (ev) => ev.stopPropagation());
    }
    if (closeBtn) {
      closeBtn.addEventListener('click', closeSelector);
    }
    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        setMarket('BR', false);
        renderModal();
      });
    }
    if (searchInput) {
      searchInput.addEventListener('input', (ev) => {
        searchQuery = ev.target.value || '';
        const pos = ev.target.selectionStart;
        renderModal();
        const nextInput = document.getElementById('dashttk-i18n-search');
        if (nextInput) {
          nextInput.focus();
          if (typeof pos === 'number') {
            nextInput.setSelectionRange(pos, pos);
          }
        }
      });
    }

    root.querySelectorAll('[data-region-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeRegionTab = btn.getAttribute('data-region-tab') || 'all';
        renderModal();
      });
    });

    root.querySelectorAll('[data-market-id]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.getAttribute('data-market-id');
        if (id) {
          setMarket(id, false);
          renderModal();
        }
      });
    });

    root.querySelectorAll('[data-currency-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const code = btn.getAttribute('data-currency-code');
        if (code) {
          setCurrency(code);
          renderModal();
        }
      });
    });
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && modalOpen) {
      closeSelector();
    }
  }

  function openSelector() {
    modalOpen = true;
    searchQuery = '';
    document.addEventListener('keydown', onKeyDown);
    renderModal();
  }

  function closeSelector() {
    modalOpen = false;
    document.removeEventListener('keydown', onKeyDown);
    renderModal();
  }

  function notifyChange() {
    try {
      global.dispatchEvent(
        new CustomEvent('dashttk-i18n-change', {
          detail: { market: getMarket(), currency: getCurrency() },
        })
      );
    } catch {
      // Ignore if CustomEvent unavailable
    }
  }

  function setMarket(marketId, keepCurrency) {
    const cfg = getConfig();
    const target = cfg.MARKETS.find((m) => m.id === marketId);
    if (!target) return;
    currentMarketId = target.id;
    if (!keepCurrency && target.defaultCurrency && cfg.CURRENCIES[target.defaultCurrency]) {
      currentCurrencyCode = target.defaultCurrency;
    }
    savePreferences();
    notifyChange();
    applyAll();
  }

  function setCurrency(currencyCode) {
    const cfg = getConfig();
    if (!cfg.CURRENCIES[currencyCode]) return;
    currentCurrencyCode = currencyCode;
    savePreferences();
    notifyChange();
    applyAll();
  }

  function injectStyles() {
    if (document.getElementById('dashttk-i18n-styles')) return;
    const style = document.createElement('style');
    style.id = 'dashttk-i18n-styles';
    style.textContent = `
      html[lang^="ja"], html[lang^="zh"], html[lang^="th"], html[lang^="vi"] {
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Hiragino Sans", "Yu Gothic", "PingFang SC", "Microsoft YaHei", "Sarabun", "Noto Sans", sans-serif;
      }

      [data-i18n-tight-currency="true"] {
        white-space: nowrap;
        font-variant-numeric: tabular-nums;
      }

      [data-i18n-tight-currency="true"] > span.ml-1,
      [data-i18n-tight-currency="true"] > span[class*="ml-1"] {
        margin-left: 0 !important;
        padding-left: 0 !important;
      }

      /* Official BR (Real brasileiro) Home stats card matching screenshot */
      .dashttk-br-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 24px;
      }

      .dashttk-br-tabs {
        display: inline-flex;
        align-items: center;
        padding: 4px;
        border-radius: 14px;
        background: #f1f2f4;
      }

      html.tiktok-dark .dashttk-br-tabs {
        background: #2a2a2a;
      }

      .dashttk-br-tab {
        padding: 6px 16px;
        border-radius: 11px;
        font-size: 14px;
        line-height: 1.25;
        font-weight: 500;
        color: #5c5e66;
        background: transparent;
        cursor: pointer;
        transition: all 0.15s ease;
      }

      html.tiktok-dark .dashttk-br-tab {
        color: #a0a0a5;
      }

      .dashttk-br-tab-active {
        background: #ffffff;
        color: #161823;
        font-weight: 700;
        box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06);
      }

      html.tiktok-dark .dashttk-br-tab-active {
        background: #161616;
        color: #ffffff;
        border: 1px solid #3c3c3e;
        box-shadow: none;
      }

      .dashttk-home-gmv-row {
        display: flex;
        align-items: flex-start !important;
        justify-content: space-between;
        gap: 12px;
      }

      .dashttk-home-gmv-col {
        display: flex;
        flex-direction: column;
        justify-content: flex-start !important;
        align-items: flex-start;
        flex: 1 1 0%;
        min-width: 0;
      }

      .dashttk-home-gmv-col-1,
      .dashttk-home-gmv-col-2,
      .dashttk-home-gmv-col-3 {
        flex: 1 1 0%;
      }

      .dashttk-home-gmv-label {
        display: block;
        font-size: 13.5px;
        line-height: 1.35;
        font-weight: 400;
        color: #656871;
        margin-bottom: 10px;
      }

      html.tiktok-dark .dashttk-home-gmv-label {
        color: #9a9a9e;
      }

      .dashttk-home-gmv-val {
        display: block;
        font-size: 21px;
        font-weight: 700;
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
        line-height: 1.15;
        white-space: nowrap;
        color: #161823;
      }

      html.tiktok-dark .dashttk-home-gmv-val {
        color: #ffffff;
      }

      @media (max-width: 390px) {
        .dashttk-home-gmv-val {
          font-size: 19px !important;
        }
      }

      /* Official UK & US Home "Performance data" 3-column layout */
      .dashttk-en-perf-row {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 8px;
      }

      .dashttk-en-perf-col {
        display: flex;
        flex-direction: column;
        min-width: 0;
      }

      .dashttk-en-perf-col-1 {
        flex: 0.94 1 0%;
      }

      .dashttk-en-perf-col-2 {
        flex: 1.12 1 0%;
      }

      .dashttk-en-perf-col-3 {
        flex: 0.98 1 0%;
      }

      .dashttk-en-perf-label {
        font-size: 13px;
        line-height: 1.3;
        font-weight: 400;
        white-space: nowrap;
        margin-bottom: 6px;
        color: #75767b;
      }

      html.tiktok-dark .dashttk-en-perf-label {
        color: #9a9a9e;
      }

      .dashttk-en-perf-val {
        font-size: 20px;
        line-height: 1.18;
        font-weight: 700;
        letter-spacing: -0.02em;
        font-variant-numeric: tabular-nums;
        white-space: nowrap;
      }

      @media (max-width: 375px) {
        .dashttk-en-perf-label {
          font-size: 12px;
        }
        .dashttk-en-perf-val {
          font-size: 18px !important;
        }
      }

      .dashttk-i18n-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10050;
        background: rgba(15, 23, 42, 0.48);
        backdrop-filter: blur(3px);
        -webkit-backdrop-filter: blur(3px);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: 0;
        animation: dashttkFadeIn 0.16s ease-out;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      }

      @media (min-width: 640px) {
        .dashttk-i18n-backdrop {
          align-items: center;
          padding: 20px;
        }
      }

      .dashttk-i18n-modal {
        width: 100%;
        max-width: 460px;
        max-height: 88vh;
        background: #ffffff;
        border-radius: 20px 20px 0 0;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.22);
        display: flex;
        flex-direction: column;
        overflow: hidden;
        animation: dashttkSlideUp 0.2s cubic-bezier(0.16, 1, 0.3, 1);
      }

      @media (min-width: 640px) {
        .dashttk-i18n-modal {
          border-radius: 20px;
          max-height: 82vh;
        }
      }

      .dashttk-i18n-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 18px 12px;
        border-bottom: 1px solid #f1f2f4;
      }

      .dashttk-i18n-header-left {
        display: flex;
        align-items: center;
        gap: 10px;
      }

      .dashttk-i18n-header-icon {
        width: 34px;
        height: 34px;
        border-radius: 10px;
        background: #f5f6f8;
        color: #161823;
        display: flex;
        align-items: center;
        justify-content: center;
        flex-shrink: 0;
      }

      .dashttk-i18n-title {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        color: #161823;
        line-height: 1.25;
      }

      .dashttk-i18n-subtitle {
        margin: 2px 0 0;
        font-size: 12px;
        color: #6b7280;
        line-height: 1.2;
      }

      .dashttk-i18n-close {
        width: 32px;
        height: 32px;
        border: none;
        background: transparent;
        border-radius: 9999px;
        color: #6b7280;
        display: flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        transition: background-color 0.15s, color 0.15s;
      }

      .dashttk-i18n-close:hover {
        background: #f3f4f6;
        color: #111827;
      }

      .dashttk-i18n-controls {
        padding: 12px 18px 10px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        border-bottom: 1px solid #f1f2f4;
      }

      .dashttk-i18n-search-wrap {
        position: relative;
        display: flex;
        align-items: center;
      }

      .dashttk-i18n-search-icon {
        position: absolute;
        left: 11px;
        color: #9ca3af;
        pointer-events: none;
      }

      .dashttk-i18n-search {
        width: 100%;
        height: 36px;
        padding: 0 12px 0 34px;
        border-radius: 10px;
        border: 1px solid #e5e7eb;
        background: #f8f9fa;
        font-size: 13px;
        color: #161823;
        outline: none;
        transition: border-color 0.15s, background-color 0.15s;
      }

      .dashttk-i18n-search:focus {
        border-color: #fe2c55;
        background: #ffffff;
      }

      .dashttk-i18n-tabs {
        display: flex;
        gap: 6px;
        overflow-x: auto;
        scrollbar-width: none;
      }

      .dashttk-i18n-tabs::-webkit-scrollbar {
        display: none;
      }

      .dashttk-i18n-tab {
        border: 1px solid #e5e7eb;
        background: #ffffff;
        color: #4b5563;
        font-size: 12px;
        font-weight: 600;
        padding: 5px 11px;
        border-radius: 8px;
        cursor: pointer;
        white-space: nowrap;
        transition: all 0.15s;
      }

      .dashttk-i18n-tab:hover {
        border-color: #d1d5db;
        color: #161823;
      }

      .dashttk-i18n-tab.is-active {
        background: #161823;
        border-color: #161823;
        color: #ffffff;
      }

      .dashttk-i18n-list {
        flex: 1;
        overflow-y: auto;
        padding: 8px 12px;
        min-height: 180px;
        max-height: 320px;
      }

      .dashttk-i18n-empty {
        text-align: center;
        padding: 28px 12px;
        font-size: 13px;
        color: #9ca3af;
      }

      .dashttk-i18n-item {
        width: 100%;
        display: flex;
        align-items: center;
        gap: 11px;
        padding: 9px 10px;
        border: 1px solid transparent;
        border-radius: 12px;
        background: transparent;
        text-align: left;
        cursor: pointer;
        transition: background-color 0.14s, border-color 0.14s;
      }

      .dashttk-i18n-item:hover {
        background: #f8f9fa;
      }

      .dashttk-i18n-item.is-active {
        background: #fff1f3;
        border-color: #fecdd6;
      }

      .dashttk-i18n-flag {
        font-size: 22px;
        line-height: 1;
        flex-shrink: 0;
      }

      .dashttk-i18n-item-text {
        display: flex;
        flex-direction: column;
        min-width: 0;
        flex: 1;
      }

      .dashttk-i18n-country {
        font-size: 13.5px;
        font-weight: 600;
        color: #161823;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .dashttk-i18n-lang {
        font-size: 12px;
        color: #6b7280;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }

      .dashttk-i18n-meta {
        display: flex;
        align-items: center;
        gap: 6px;
        flex-shrink: 0;
      }

      .dashttk-i18n-cur-badge {
        font-size: 11px;
        font-weight: 600;
        color: #4b5563;
        background: #f1f2f4;
        padding: 2px 7px;
        border-radius: 6px;
      }

      .dashttk-i18n-item.is-active .dashttk-i18n-cur-badge {
        background: #ffe4e8;
        color: #fe2c55;
      }

      .dashttk-i18n-check {
        color: #fe2c55;
        flex-shrink: 0;
      }

      .dashttk-i18n-currency-section {
        padding: 12px 18px 10px;
        border-top: 1px solid #f1f2f4;
        background: #fafafa;
      }

      .dashttk-i18n-currency-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 8px;
        margin-bottom: 8px;
      }

      .dashttk-i18n-currency-label {
        font-size: 11.5px;
        font-weight: 600;
        color: #4b5563;
      }

      .dashttk-i18n-reset {
        border: none;
        background: transparent;
        color: #fe2c55;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        padding: 2px 4px;
      }

      .dashttk-i18n-reset:hover {
        text-decoration: underline;
      }

      .dashttk-i18n-currencies {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }

      .dashttk-i18n-cur-btn {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        padding: 4px 8px;
        border-radius: 8px;
        border: 1px solid #e5e7eb;
        background: #ffffff;
        color: #374151;
        font-size: 11.5px;
        font-weight: 600;
        cursor: pointer;
        transition: all 0.14s;
      }

      .dashttk-i18n-cur-btn:hover {
        border-color: #d1d5db;
        background: #f9fafb;
      }

      .dashttk-i18n-cur-btn.is-active {
        background: #fe2c55;
        border-color: #fe2c55;
        color: #ffffff;
      }

      .dashttk-i18n-cur-sym {
        font-weight: 700;
      }

      .dashttk-i18n-cur-code {
        opacity: 0.85;
        font-size: 10.5px;
      }

      .dashttk-i18n-footer {
        padding: 9px 18px calc(12px + env(safe-area-inset-bottom, 0px));
        border-top: 1px solid #f1f2f4;
        background: #ffffff;
      }

      .dashttk-i18n-notice {
        margin: 0;
        font-size: 11px;
        line-height: 1.4;
        color: #6b7280;
      }

      @keyframes dashttkFadeIn {
        from { opacity: 0; }
        to { opacity: 1; }
      }

      @keyframes dashttkSlideUp {
        from { transform: translateY(16px); opacity: 0; }
        to { transform: translateY(0); opacity: 1; }
      }

      /* Dark Mode support for Language & Currency Selector Modal */
      html.tiktok-dark .dashttk-i18n-backdrop {
        background: rgba(0, 0, 0, 0.72);
      }
      html.tiktok-dark .dashttk-i18n-modal {
        background: #1c1c1e;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.65);
        border: 1px solid #2c2c2e;
      }
      html.tiktok-dark .dashttk-i18n-header,
      html.tiktok-dark .dashttk-i18n-controls,
      html.tiktok-dark .dashttk-i18n-currency-section,
      html.tiktok-dark .dashttk-i18n-footer {
        border-color: #2c2c2e;
      }
      html.tiktok-dark .dashttk-i18n-header-icon {
        background: #2c2c2e;
        color: #f5f5f7;
      }
      html.tiktok-dark .dashttk-i18n-title,
      html.tiktok-dark .dashttk-i18n-country {
        color: #f5f5f7;
      }
      html.tiktok-dark .dashttk-i18n-subtitle,
      html.tiktok-dark .dashttk-i18n-lang,
      html.tiktok-dark .dashttk-i18n-notice,
      html.tiktok-dark .dashttk-i18n-currency-label,
      html.tiktok-dark .dashttk-i18n-close {
        color: #9a9a9e;
      }
      html.tiktok-dark .dashttk-i18n-close:hover {
        background: #2c2c2e;
        color: #ffffff;
      }
      html.tiktok-dark .dashttk-i18n-search {
        background: #262628;
        border-color: #38383a;
        color: #f5f5f7;
      }
      html.tiktok-dark .dashttk-i18n-search:focus {
        background: #1c1c1e;
        border-color: #fe2c55;
      }
      html.tiktok-dark .dashttk-i18n-tab {
        background: #262628;
        border-color: #38383a;
        color: #b0b0b5;
      }
      html.tiktok-dark .dashttk-i18n-tab:hover {
        border-color: #4a4a4e;
        color: #ffffff;
      }
      html.tiktok-dark .dashttk-i18n-tab.is-active {
        background: #f5f5f7;
        border-color: #f5f5f7;
        color: #121212;
      }
      html.tiktok-dark .dashttk-i18n-item:hover {
        background: #262628;
      }
      html.tiktok-dark .dashttk-i18n-item.is-active {
        background: rgba(254, 44, 85, 0.16);
        border-color: rgba(254, 44, 85, 0.45);
      }
      html.tiktok-dark .dashttk-i18n-cur-badge {
        background: #2c2c2e;
        color: #d1d1d6;
      }
      html.tiktok-dark .dashttk-i18n-item.is-active .dashttk-i18n-cur-badge {
        background: rgba(254, 44, 85, 0.25);
        color: #ff6b86;
      }
      html.tiktok-dark .dashttk-i18n-currency-section {
        background: #161618;
      }
      html.tiktok-dark .dashttk-i18n-footer {
        background: #1c1c1e;
      }
      html.tiktok-dark .dashttk-i18n-cur-btn {
        background: #262628;
        border-color: #38383a;
        color: #e5e5ea;
      }
      html.tiktok-dark .dashttk-i18n-cur-btn:hover {
        background: #323236;
        border-color: #4a4a4e;
      }
      html.tiktok-dark .dashttk-i18n-cur-btn.is-active {
        background: #fe2c55;
        border-color: #fe2c55;
        color: #ffffff;
      }
    `;
    document.head.appendChild(style);
  }

  function init() {
    loadPreferences();
    document.documentElement.lang = getMarket().locale;

    const boot = () => {
      injectStyles();
      setupContentEditableBridge();
      notifyChange();
      applyAll();
      startObserver();
      // Second pass after React finishes hydrating initial spinner
      setTimeout(applyAll, 150);
      setTimeout(applyAll, 600);
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }

  global.__DASHTTK_I18N__ = {
    openSelector,
    closeSelector,
    setMarket,
    setCurrency,
    getMarket: () => getMarket(),
    getCurrency: () => getCurrency(),
    applyAll,
    formatNumber,
    formatMoney,
    formatDate,
    formatTimeHM,
  };

  init();
})(window);

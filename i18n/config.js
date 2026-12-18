(function (global) {
  'use strict';

  const CURRENCIES = {
    BRL: { code: 'BRL', symbol: 'R$', name: 'Real Brasileiro', spaceAfter: true, numberLocale: 'pt-BR' },
    USD: { code: 'USD', symbol: '$', name: 'Dólar Americano', spaceAfter: false, numberLocale: 'en-US' },
    GBP: { code: 'GBP', symbol: '£', name: 'Libra Esterlina', spaceAfter: false, numberLocale: 'en-GB' },
    EUR: { code: 'EUR', symbol: '€', name: 'Euro', spaceAfter: true, numberLocale: 'de-DE' },
  };

  // Curated TikTok Shop markets: Brasil, Estados Unidos, Reino Unido, Espanha
  const MARKETS = [
    {
      id: 'BR',
      countryCode: 'BR',
      flag: '🇧🇷',
      countryPt: 'Brasil',
      countryNative: 'Brasil',
      countryEn: 'Brazil',
      countryEs: 'Brasil',
      shortLabelPt: 'Brasil',
      shortLabelEn: 'Brazil',
      shortLabelEs: 'Brasil',
      languageNative: 'Português (Brasil)',
      locale: 'pt-BR',
      dictKey: 'pt-BR',
      defaultCurrency: 'BRL',
      gmtLabel: 'GMT-3',
      region: 'americas',
    },
    {
      id: 'US',
      countryCode: 'US',
      flag: '🇺🇸',
      countryPt: 'Estados Unidos',
      countryNative: 'United States',
      countryEn: 'United States',
      countryEs: 'Estados Unidos',
      shortLabelPt: 'EUA',
      shortLabelEn: 'US',
      shortLabelEs: 'EE. UU.',
      languageNative: 'English (US)',
      locale: 'en-US',
      dictKey: 'en-US',
      defaultCurrency: 'USD',
      gmtLabel: 'GMT-5',
      region: 'americas',
    },
    {
      id: 'GB',
      countryCode: 'GB',
      flag: '🇬🇧',
      countryPt: 'Reino Unido',
      countryNative: 'United Kingdom',
      countryEn: 'United Kingdom',
      countryEs: 'Reino Unido',
      shortLabelPt: 'Reino Unido',
      shortLabelEn: 'UK',
      shortLabelEs: 'Reino Unido',
      languageNative: 'English (UK)',
      locale: 'en-GB',
      dictKey: 'en-GB',
      defaultCurrency: 'GBP',
      gmtLabel: 'GMT+0',
      region: 'europe',
    },
    {
      id: 'ES',
      countryCode: 'ES',
      flag: '🇪🇸',
      countryPt: 'Espanha',
      countryNative: 'España',
      countryEn: 'Spain',
      countryEs: 'España',
      shortLabelPt: 'Espanha',
      shortLabelEn: 'Spain',
      shortLabelEs: 'España',
      languageNative: 'Español',
      locale: 'es-ES',
      dictKey: 'es-ES',
      defaultCurrency: 'EUR',
      gmtLabel: 'GMT+1',
      region: 'europe',
    },
  ];

  const DEFAULT_MARKET_ID = 'BR';
  const DEFAULT_CURRENCY_CODE = 'BRL';

  function registerMarket(market) {
    if (!market || !market.id) return;
    const idx = MARKETS.findIndex((m) => m.id === market.id);
    if (idx >= 0) MARKETS[idx] = market;
    else MARKETS.push(market);
  }

  function registerCurrency(currency) {
    if (!currency || !currency.code) return;
    CURRENCIES[currency.code] = currency;
  }

  global.DASHTTK_I18N_CONFIG = {
    CURRENCIES,
    MARKETS,
    DEFAULT_MARKET_ID,
    DEFAULT_CURRENCY_CODE,
    registerMarket,
    registerCurrency,
  };
})(window);

(function (global) {
  'use strict';

  const VAULT_DB_NAME = 'DashTTKAccountsVault';
  const VAULT_DB_VERSION = 1;
  const STORE_ACCOUNTS = 'accounts';
  const STORE_META = 'meta';

  const APP_DB_NAME = 'TikTokProfileDB';
  const APP_DB_STORE = 'profileData';
  const DEFAULT_AVATAR = '/tiktok_profile_avatar.jpg';

  const PRIORITY_LS_KEYS = [
    'tk_profile_name', 'userName', 'tk_profile_handle',
    'tk_profile_following', 'tk_profile_followers', 'tk_profile_likes',
    'tk_profile_bio', 'tk_profile_thought', 'tk_profile_custom_grid_views',
    'tk_profile_pinned_ids', 'tk_profile_grid_order', 'userLevel',
    'levelProgress', 'profile_notifCount', 'profile_notifUpdatedAt',
    'profileStats', 'comissoes', 'receita_saldoDisponivel',
    'receita_saldoSetAt', 'receita_lastPayoutWednesday',
    'receita_historicoGanhos', 'receita_deletedPayoutWednesdays',
    'receita_receitaDiaria', 'receita_deletedDailyDates',
    'receita_creditedDailyDates', 'receita_historySeedVersion',
    'receita_payoutEmail', 'receita_historyDateRange',
    'receita_receitaTotal', 'receita_comissaoPadrao',
    'receita_comissaoAnuncios', 'receita_diasTexto',
    'receita_requisitoTexto', 'receita_tag1Texto', 'receita_tag2Texto',
    'dailyMetaTarget', 'dailySimMode', 'dailyFixedTotalOnly',
    'dailySimActive', 'dailyProgress', 'activeMonthKey',
    'selectedPeriod', 'customPeriodDate', 'conteudoCustom',
    'isEditLocked', 'isDarkMode', 'activeTab', 'dashttk_i18n_v1',
    'customProductsBySlot', 'tk_profile_showcase_products',
    'dashboardData', 'monthlyDashboardData',
    'tk_profile_custom_avatar', 'profileImage',
    'tk_creator_custom_banner_1111', 'tk_creator_promo_perf',
  ];

  const MARKET_META = {
    BR: { flag: '\uD83C\uDDE7\uD83C\uDDF7', name: 'Brasil' },
    GB: { flag: '\uD83C\uDDEC\uD83C\uDDE7', name: 'Reino Unido' },
    US: { flag: '\uD83C\uDDFA\uD83C\uDDF8', name: 'EUA' },
    ES: { flag: '\uD83C\uDDEA\uD83C\uDDF8', name: 'Espanha' },
  };
  const CURRENCY_SYM = { BRL: 'R$', GBP: '\u00A3', USD: '$', EUR: '\u20AC' };

  function getUiLang() {
    try {
      const i18n = global.__DASHTTK_I18N__;
      const m = i18n && i18n.getMarket ? i18n.getMarket() : null;
      if (m && (m.dictKey === 'en-GB' || m.dictKey === 'en-US')) return 'en';
      if (m && (m.dictKey === 'es-ES' || m.dictKey === 'es-MX')) return 'es';
    } catch (e) {}
    return 'pt';
  }

  function t(key) {
    const lang = getUiLang();
    const dict = {
      pt: {
        title: 'Trocar de conta',
        addAccount: 'Adicionar conta',
        importAsNew: 'Importar backup como nova conta',
        newAccountTitle: 'Nova conta',
        namePlaceholder: 'Nome do perfil (ex: Chloe Williams)',
        handlePlaceholder: '@usuario (opcional)',
        createAndEnter: 'Criar e entrar',
        cancel: 'Cancelar',
        confirmDelete: 'Excluir?',
        deleteBtn: 'Excluir',
        switching: 'Trocando de conta...',
        importing: 'Importando backup...',
        invalidBackup: 'Arquivo de backup inválido. Selecione um .json válido.',
        activeBadge: 'Ativa',
        savedCount: '{n} contas salvas neste celular',
        savedSingle: '1 conta salva neste celular',
        defaultNewName: 'Nova Conta',
      },
      en: {
        title: 'Switch account',
        addAccount: 'Add account',
        importAsNew: 'Import backup as new account',
        newAccountTitle: 'New account',
        namePlaceholder: 'Profile name (e.g. Chloe Williams)',
        handlePlaceholder: '@username (optional)',
        createAndEnter: 'Create & switch',
        cancel: 'Cancel',
        confirmDelete: 'Delete?',
        deleteBtn: 'Delete',
        switching: 'Switching account...',
        importing: 'Importing backup...',
        invalidBackup: 'Invalid backup file. Please choose a valid .json file.',
        activeBadge: 'Active',
        savedCount: '{n} accounts saved on this device',
        savedSingle: '1 account saved on this device',
        defaultNewName: 'New Account',
      },
      es: {
        title: 'Cambiar de cuenta',
        addAccount: 'Añadir cuenta',
        importAsNew: 'Importar copia como nueva cuenta',
        newAccountTitle: 'Nueva cuenta',
        namePlaceholder: 'Nombre del perfil (ej: Sofía Martín)',
        handlePlaceholder: '@usuario (opcional)',
        createAndEnter: 'Crear y entrar',
        cancel: 'Cancelar',
        confirmDelete: '¿Eliminar?',
        deleteBtn: 'Eliminar',
        switching: 'Cambiando de cuenta...',
        importing: 'Importando copia...',
        invalidBackup: 'Archivo de copia inválido. Selecciona un .json válido.',
        activeBadge: 'Activa',
        savedCount: '{n} cuentas guardadas en este dispositivo',
        savedSingle: '1 cuenta guardada en este dispositivo',
        defaultNewName: 'Nueva Cuenta',
      },
    };
    return (dict[lang] && dict[lang][key]) || dict.pt[key] || key;
  }

  // ---------------------------------------------------------------------------
  // IndexedDB helpers — Separate Vault DB (never wiped by app localStorage/IDB clear)
  // ---------------------------------------------------------------------------
  function openVaultDB() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) return reject(new Error('IndexedDB unavailable'));
      const req = indexedDB.open(VAULT_DB_NAME, VAULT_DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_ACCOUNTS)) {
          db.createObjectStore(STORE_ACCOUNTS, { keyPath: 'id' });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error('Vault open error'));
    });
  }

  async function vaultGetAllAccounts() {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ACCOUNTS, 'readonly');
      const req = tx.objectStore(STORE_ACCOUNTS).getAll();
      req.onsuccess = () => {
        const list = Array.isArray(req.result) ? req.result : [];
        list.sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
        resolve(list);
      };
      req.onerror = () => reject(req.error);
    });
  }

  async function vaultGetAccount(id) {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ACCOUNTS, 'readonly');
      const req = tx.objectStore(STORE_ACCOUNTS).get(id);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function vaultPutAccount(account) {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ACCOUNTS, 'readwrite');
      tx.objectStore(STORE_ACCOUNTS).put(account);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function vaultDeleteAccount(id) {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_ACCOUNTS, 'readwrite');
      tx.objectStore(STORE_ACCOUNTS).delete(id);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  async function vaultGetMeta(key) {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readonly');
      const req = tx.objectStore(STORE_META).get(key);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function vaultSetMeta(key, val) {
    const db = await openVaultDB();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_META, 'readwrite');
      tx.objectStore(STORE_META).put(val, key);
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => reject(tx.error);
    });
  }

  // ---------------------------------------------------------------------------
  // App Active Storage (localStorage + TikTokProfileDB) read/write helpers
  // ---------------------------------------------------------------------------
  function openAppDB() {
    return new Promise((resolve) => {
      if (!global.indexedDB) return resolve(null);
      try {
        const req = indexedDB.open(APP_DB_NAME, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains(APP_DB_STORE)) {
            db.createObjectStore(APP_DB_STORE);
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
      } catch (e) {
        resolve(null);
      }
    });
  }

  async function readAllAppIDB() {
    const out = {};
    const db = await openAppDB();
    if (!db) return out;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(APP_DB_STORE, 'readonly');
        const store = tx.objectStore(APP_DB_STORE);
        const keysReq = store.getAllKeys();
        keysReq.onsuccess = () => {
          const keys = keysReq.result || [];
          if (keys.length === 0) return resolve(out);
          let remaining = keys.length;
          keys.forEach((k) => {
            const ks = String(k);
            const gReq = store.get(k);
            gReq.onsuccess = () => {
              if (typeof gReq.result === 'string') out[ks] = gReq.result;
              else if (gReq.result !== undefined && gReq.result !== null) {
                try { out[ks] = JSON.stringify(gReq.result); } catch (e) {}
              }
              remaining--;
              if (remaining === 0) resolve(out);
            };
            gReq.onerror = () => {
              remaining--;
              if (remaining === 0) resolve(out);
            };
          });
        };
        keysReq.onerror = () => resolve(out);
      } catch (e) {
        resolve(out);
      }
    });
  }

  async function clearAppIDB() {
    const db = await openAppDB();
    if (!db) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(APP_DB_STORE, 'readwrite');
        tx.objectStore(APP_DB_STORE).clear();
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  async function writeAllAppIDB(map) {
    const db = await openAppDB();
    if (!db) return;
    const entries = Object.entries(map || {});
    if (entries.length === 0) return;
    return new Promise((resolve) => {
      try {
        const tx = db.transaction(APP_DB_STORE, 'readwrite');
        const store = tx.objectStore(APP_DB_STORE);
        for (const [k, v] of entries) {
          if (typeof v === 'string') store.put(v, k);
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      } catch (e) {
        resolve();
      }
    });
  }

  function isValidAvatar(val) {
    return !!(
      val &&
      typeof val === 'string' &&
      val.trim().length > 0 &&
      val !== DEFAULT_AVATAR &&
      val !== '/tiktok_avatar_full_widget.png'
    );
  }

  function extractMetadata(mergedData) {
    const name = (mergedData.tk_profile_name || mergedData.userName || 'Bianca Castro').trim();
    const handle = (mergedData.tk_profile_handle || '@bia.castrox').trim();
    const rawAv = mergedData.tk_profile_custom_avatar || mergedData.profileImage || '';
    const avatar = isValidAvatar(rawAv) ? rawAv : DEFAULT_AVATAR;

    let marketId = 'BR';
    let currencyCode = 'BRL';
    if (mergedData.dashttk_i18n_v1) {
      try {
        const parsed = JSON.parse(mergedData.dashttk_i18n_v1);
        if (parsed && parsed.marketId) marketId = parsed.marketId;
        if (parsed && parsed.currencyCode) currencyCode = parsed.currencyCode;
      } catch (e) {}
    }
    return { name, handle, avatar, marketId, currencyCode };
  }

  async function captureLiveSnapshot() {
    try {
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
    } catch (e) {}
    await new Promise((r) => setTimeout(r, 60));

    const lsData = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k) {
          const v = localStorage.getItem(k);
          if (v !== null) lsData[k] = v;
        }
      }
    } catch (e) {}

    const idbData = await readAllAppIDB();
    // Merge: localStorage has freshest small edits, IDB has large images/avatars/grid
    const merged = Object.assign({}, idbData, lsData);
    // Preserve large IDB-only assets if not in localStorage
    if (idbData.tk_profile_custom_avatar && !isValidAvatar(lsData.tk_profile_custom_avatar)) {
      merged.tk_profile_custom_avatar = idbData.tk_profile_custom_avatar;
      merged.profileImage = idbData.tk_profile_custom_avatar;
    }
    if (idbData.tk_profile_custom_grid_images) {
      merged.tk_profile_custom_grid_images = idbData.tk_profile_custom_grid_images;
    }
    for (let i = 1; i <= 42; i++) {
      const gk = 'tk_grid_img_' + i;
      if (idbData[gk]) merged[gk] = idbData[gk];
    }

    const meta = extractMetadata(merged);
    return {
      meta,
      localStorageData: lsData,
      indexedDBData: merged,
    };
  }

  async function applySnapshotToActiveApp(localStorageData, indexedDBData) {
    const combined = {};
    for (const [k, v] of Object.entries(localStorageData || {})) {
      if (typeof v === 'string') combined[k] = v;
    }
    for (const [k, v] of Object.entries(indexedDBData || {})) {
      if (typeof v === 'string') combined[k] = v;
    }

    // Reconcile grid images map + per-slot keys (matches te() restore behavior)
    const gridMap = {};
    if (combined.tk_profile_custom_grid_images) {
      try {
        const parsed = JSON.parse(combined.tk_profile_custom_grid_images);
        if (parsed && typeof parsed === 'object') Object.assign(gridMap, parsed);
      } catch (e) {}
    }
    for (let i = 1; i <= 42; i++) {
      const sk = String(i);
      const gk = 'tk_grid_img_' + sk;
      if (combined[gk] && !gridMap[sk]) gridMap[sk] = combined[gk];
    }
    if (Object.keys(gridMap).length > 0) {
      combined.tk_profile_custom_grid_images = JSON.stringify(gridMap);
      for (const [sk, val] of Object.entries(gridMap)) {
        if (val) combined['tk_grid_img_' + sk] = val;
      }
    }

    const nm = combined.tk_profile_name || combined.userName;
    if (nm) {
      combined.tk_profile_name = nm;
      combined.userName = nm;
    }
    const av = combined.tk_profile_custom_avatar || combined.profileImage;
    if (isValidAvatar(av)) {
      combined.tk_profile_custom_avatar = av;
      combined.profileImage = av;
    }
    if (!('dailySimActive' in combined) && combined.dashboardData) {
      combined.dailySimActive = 'false';
    }

    // 1. Clear active localStorage & active TikTokProfileDB
    try { localStorage.clear(); } catch (e) {}
    await clearAppIDB();

    // 2. Write all data into active TikTokProfileDB
    await writeAllAppIDB(combined);

    // 3. Write priority keys first, then remaining non-grid-image keys into localStorage
    const written = new Set();
    for (const k of PRIORITY_LS_KEYS) {
      if (typeof combined[k] === 'string') {
        try {
          localStorage.setItem(k, combined[k]);
          written.add(k);
        } catch (e) {}
      }
    }
    for (const [k, v] of Object.entries(combined)) {
      if (written.has(k)) continue;
      if (k === 'tk_profile_custom_grid_images' || k.startsWith('tk_grid_img_')) continue;
      if (typeof v === 'string') {
        try { localStorage.setItem(k, v); } catch (e) {}
      }
    }
  }

  function makeId() {
    return 'acc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 7);
  }

  function slugHandle(name) {
    const clean = (name || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9._]+/g, '.')
      .replace(/^\.+|\.+$/g, '')
      .slice(0, 20);
    return '@' + (clean || 'criador');
  }

  // Ensure vault has at least the current active account registered
  async function ensureInitialized() {
    const accounts = await vaultGetAllAccounts();
    let activeId = await vaultGetMeta('activeAccountId');

    if (accounts.length === 0) {
      const snap = await captureLiveSnapshot();
      const id = makeId();
      const now = Date.now();
      const acc = {
        id,
        name: snap.meta.name,
        handle: snap.meta.handle,
        avatar: snap.meta.avatar,
        marketId: snap.meta.marketId,
        currencyCode: snap.meta.currencyCode,
        createdAt: now,
        updatedAt: now,
        localStorageData: snap.localStorageData,
        indexedDBData: snap.indexedDBData,
      };
      await vaultPutAccount(acc);
      await vaultSetMeta('activeAccountId', id);
      return { accounts: [acc], activeId: id };
    }

    if (!activeId || !accounts.some((a) => a.id === activeId)) {
      activeId = accounts[0].id;
      await vaultSetMeta('activeAccountId', activeId);
    }

    // Refresh active account's live metadata & snapshot so switcher always shows latest name/avatar/currency
    const snap = await captureLiveSnapshot();
    const existing = accounts.find((a) => a.id === activeId);
    if (existing) {
      existing.name = snap.meta.name;
      existing.handle = snap.meta.handle;
      existing.avatar = snap.meta.avatar;
      existing.marketId = snap.meta.marketId;
      existing.currencyCode = snap.meta.currencyCode;
      existing.updatedAt = Date.now();
      existing.localStorageData = snap.localStorageData;
      existing.indexedDBData = snap.indexedDBData;
      await vaultPutAccount(existing);
    }

    return { accounts, activeId };
  }

  async function syncActiveAccountAfterImport() {
    try {
      const accounts = await vaultGetAllAccounts();
      let activeId = await vaultGetMeta('activeAccountId');
      const snap = await captureLiveSnapshot();
      const now = Date.now();

      if (!activeId || !accounts.some((a) => a.id === activeId)) {
        activeId = makeId();
        await vaultSetMeta('activeAccountId', activeId);
      }
      const prev = accounts.find((a) => a.id === activeId);
      const updated = {
        id: activeId,
        name: snap.meta.name,
        handle: snap.meta.handle,
        avatar: snap.meta.avatar,
        marketId: snap.meta.marketId,
        currencyCode: snap.meta.currencyCode,
        createdAt: (prev && prev.createdAt) || now,
        updatedAt: now,
        localStorageData: snap.localStorageData,
        indexedDBData: snap.indexedDBData,
      };
      await vaultPutAccount(updated);
    } catch (e) {
      console.warn('syncActiveAccountAfterImport error:', e);
    }
  }

  async function switchToAccount(targetId) {
    const { accounts, activeId } = await ensureInitialized();
    if (targetId === activeId) {
      closeSwitcher();
      return;
    }
    const target = accounts.find((a) => a.id === targetId);
    if (!target) return;

    showLoadingOverlay(t('switching'));
    try {
      await applySnapshotToActiveApp(target.localStorageData, target.indexedDBData);
      await vaultSetMeta('activeAccountId', targetId);
      global.location.reload();
    } catch (e) {
      console.error('Switch account failed:', e);
      hideLoadingOverlay();
    }
  }

  async function createNewAccount(rawName, rawHandle) {
    await ensureInitialized();
    const name = (rawName || '').trim() || t('defaultNewName');
    let handle = (rawHandle || '').trim();
    if (!handle) handle = slugHandle(name);
    else if (!handle.startsWith('@')) handle = '@' + handle;

    showLoadingOverlay(t('switching'));
    try {
      const id = makeId();
      const now = Date.now();
      const starterData = {
        tk_profile_name: name,
        userName: name,
        tk_profile_handle: handle,
        activeTab: 'profile',
        isEditLocked: 'false',
      };
      const newAcc = {
        id,
        name,
        handle,
        avatar: DEFAULT_AVATAR,
        marketId: 'BR',
        currencyCode: 'BRL',
        createdAt: now,
        updatedAt: now,
        localStorageData: starterData,
        indexedDBData: Object.assign({}, starterData),
      };
      await vaultPutAccount(newAcc);
      await applySnapshotToActiveApp(starterData, starterData);
      await vaultSetMeta('activeAccountId', id);
      global.location.reload();
    } catch (e) {
      console.error('Create account failed:', e);
      hideLoadingOverlay();
    }
  }

  async function importBackupAsNewAccount(file) {
    if (!file) return;
    let parsed;
    try {
      parsed = JSON.parse(await file.text());
    } catch (e) {
      showSheetError(t('invalidBackup'));
      return;
    }
    if (!parsed || typeof parsed !== 'object') {
      showSheetError(t('invalidBackup'));
      return;
    }

    const lsRaw = parsed.localStorageData || {};
    const idbRaw = parsed.indexedDBData || {};
    const combined = {};
    if (Object.keys(lsRaw).length === 0 && Object.keys(idbRaw).length === 0) {
      for (const [k, v] of Object.entries(parsed)) {
        if (typeof v === 'string') combined[k] = v;
      }
    } else {
      for (const [k, v] of Object.entries(lsRaw)) {
        if (typeof v === 'string') combined[k] = v;
      }
      for (const [k, v] of Object.entries(idbRaw)) {
        if (typeof v === 'string') combined[k] = v;
      }
    }

    if (Object.keys(combined).length === 0) {
      showSheetError(t('invalidBackup'));
      return;
    }

    await ensureInitialized();
    showLoadingOverlay(t('importing'));
    try {
      const meta = extractMetadata(combined);
      const id = makeId();
      const now = Date.now();
      const lsClean = {};
      for (const [k, v] of Object.entries(combined)) {
        if (k === 'tk_profile_custom_grid_images' || k.startsWith('tk_grid_img_')) continue;
        lsClean[k] = v;
      }
      const newAcc = {
        id,
        name: meta.name,
        handle: meta.handle,
        avatar: meta.avatar,
        marketId: meta.marketId,
        currencyCode: meta.currencyCode,
        createdAt: now,
        updatedAt: now,
        localStorageData: lsClean,
        indexedDBData: combined,
      };
      await vaultPutAccount(newAcc);
      await applySnapshotToActiveApp(lsClean, combined);
      await vaultSetMeta('activeAccountId', id);
      global.location.reload();
    } catch (e) {
      console.error('Import backup as new account failed:', e);
      hideLoadingOverlay();
      showSheetError(t('invalidBackup'));
    }
  }

  async function deleteAccount(targetId) {
    const { accounts, activeId } = await ensureInitialized();
    if (accounts.length <= 1) return;
    await vaultDeleteAccount(targetId);

    if (targetId === activeId) {
      const nextAcc = accounts.find((a) => a.id !== targetId);
      if (nextAcc) {
        showLoadingOverlay(t('switching'));
        await applySnapshotToActiveApp(nextAcc.localStorageData, nextAcc.indexedDBData);
        await vaultSetMeta('activeAccountId', nextAcc.id);
        global.location.reload();
      }
    } else {
      await renderSheetContent();
    }
  }

  // ---------------------------------------------------------------------------
  // Native TikTok-style Bottom Sheet UI
  // ---------------------------------------------------------------------------
  let sheetRoot = null;
  let pendingDeleteId = null;
  let showCreateForm = false;
  let currentError = '';
  let fileInputEl = null;

  function isDarkMode() {
    return document.documentElement.classList.contains('tiktok-dark');
  }

  function injectStyles() {
    if (document.getElementById('dashttk-accounts-style')) return;
    const style = document.createElement('style');
    style.id = 'dashttk-accounts-style';
    style.textContent = `
      @keyframes dtkAccFadeIn { from { opacity: 0; } to { opacity: 1; } }
      @keyframes dtkAccSlideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
      #dashttk-accounts-backdrop {
        position: fixed; inset: 0; z-index: 99990;
        background: rgba(0, 0, 0, 0.55);
        display: flex; align-items: flex-end; justify-content: center;
        animation: dtkAccFadeIn 180ms ease-out;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      }
      #dashttk-accounts-sheet {
        width: 100%; max-width: 480px; max-height: 84vh;
        border-radius: 20px 20px 0 0;
        display: flex; flex-direction: column; overflow: hidden;
        animation: dtkAccSlideUp 220ms cubic-bezier(0.22, 1, 0.36, 1);
        padding-bottom: max(18px, env(safe-area-inset-bottom));
        box-shadow: 0 -8px 32px rgba(0,0,0,0.22);
      }
      #dashttk-accounts-loading {
        position: fixed; inset: 0; z-index: 99999;
        background: rgba(0, 0, 0, 0.65);
        display: flex; flex-direction: column; align-items: center; justify-content: center;
        gap: 14px; color: #ffffff;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
        font-size: 14px; font-weight: 600;
      }
      .dtk-acc-row {
        display: flex; align-items: center; gap: 12px;
        padding: 10px 18px; cursor: pointer;
        transition: background-color 140ms ease;
        user-select: none; -webkit-tap-highlight-color: transparent;
      }
      .dtk-acc-row:active { opacity: 0.75; }
    `;
    document.head.appendChild(style);
  }

  function showLoadingOverlay(msg) {
    hideLoadingOverlay();
    const el = document.createElement('div');
    el.id = 'dashttk-accounts-loading';
    el.setAttribute('data-i18n-ignore', 'true');
    el.innerHTML =
      '<div class="tk-spinner scale-90"><div class="tk-ball tk-ball-red"></div><div class="tk-ball tk-ball-blue"></div></div>' +
      '<div>' + escapeHtml(msg) + '</div>';
    document.body.appendChild(el);
  }

  function hideLoadingOverlay() {
    const old = document.getElementById('dashttk-accounts-loading');
    if (old) old.remove();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showSheetError(msg) {
    currentError = msg;
    renderSheetContent();
  }

  function closeSwitcher() {
    if (sheetRoot) {
      sheetRoot.remove();
      sheetRoot = null;
    }
    pendingDeleteId = null;
    showCreateForm = false;
    currentError = '';
  }

  async function renderSheetContent() {
    if (!sheetRoot) return;
    const sheet = sheetRoot.querySelector('#dashttk-accounts-sheet');
    if (!sheet) return;

    const dark = isDarkMode();
    const bg = dark ? '#1c1c1e' : '#ffffff';
    const textMain = dark ? '#ffffff' : '#161823';
    const textMuted = dark ? '#a0a0a5' : '#6e6e73';
    const borderCol = dark ? '#2c2c2e' : '#ebebed';
    const surfaceBg = dark ? '#2c2c2e' : '#f1f1f2';
    const inputBg = dark ? '#262628' : '#f5f5f7';

    sheet.style.background = bg;
    sheet.style.color = textMain;

    const { accounts, activeId } = await ensureInitialized();

    const countText =
      accounts.length === 1
        ? t('savedSingle')
        : t('savedCount').replace('{n}', String(accounts.length));

    let listHtml = '';
    for (const acc of accounts) {
      const isActive = acc.id === activeId;
      const isConfirmingDel = pendingDeleteId === acc.id;
      const mInfo = MARKET_META[acc.marketId] || MARKET_META.BR;
      const cSym = CURRENCY_SYM[acc.currencyCode] || 'R$';
      const badgeLabel =
        acc.marketId === 'BR' && acc.currencyCode !== 'BRL'
          ? '\uD83C\uDDE7\uD83C\uDDF7 ' + cSym
          : mInfo.flag + ' ' + cSym;

      listHtml += `
        <div class="dtk-acc-row" data-acc-switch="${escapeHtml(acc.id)}" style="background:${isActive ? (dark ? 'rgba(255,255,255,0.04)' : 'rgba(22,24,35,0.025)') : 'transparent'};">
          <img src="${escapeHtml(acc.avatar || DEFAULT_AVATAR)}" alt="" style="width:48px;height:48px;border-radius:9999px;object-fit:cover;flex-shrink:0;border:1px solid ${borderCol};background:${surfaceBg};" />
          <div style="min-width:0;flex:1;">
            <div style="display:flex;align-items:center;gap:6px;">
              <span style="font-size:15px;font-weight:700;color:${textMain};white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(acc.name)}</span>
              <span style="font-size:11px;font-weight:600;color:${textMuted};background:${surfaceBg};padding:2px 6px;border-radius:6px;flex-shrink:0;">${escapeHtml(badgeLabel)}</span>
            </div>
            <div style="font-size:13px;color:${textMuted};margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(acc.handle)}</div>
          </div>
          <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
            ${
              isConfirmingDel
                ? `<button type="button" data-acc-del-confirm="${escapeHtml(acc.id)}" style="background:#fe2c55;color:#fff;border:none;border-radius:9999px;padding:6px 12px;font-size:12px;font-weight:700;cursor:pointer;">${escapeHtml(t('deleteBtn'))}</button>
                   <button type="button" data-acc-del-cancel="1" style="background:${surfaceBg};color:${textMain};border:none;border-radius:9999px;padding:6px 10px;font-size:12px;font-weight:600;cursor:pointer;">${escapeHtml(t('cancel'))}</button>`
                : `${
                    isActive
                      ? `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fe2c55" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"></polyline></svg>`
                      : ''
                  }
                  ${
                    accounts.length > 1
                      ? `<button type="button" data-acc-del-ask="${escapeHtml(acc.id)}" aria-label="${escapeHtml(t('deleteBtn'))}" style="width:32px;height:32px;border-radius:9999px;border:none;background:transparent;color:${textMuted};display:flex;align-items:center;justify-content:center;cursor:pointer;">
                           <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"></path><path d="M10 11v6"></path><path d="M14 11v6"></path></svg>
                         </button>`
                      : ''
                  }`
            }
          </div>
        </div>
      `;
    }

    const createFormHtml = showCreateForm
      ? `
        <div style="padding:14px 18px;border-top:1px solid ${borderCol};background:${dark ? '#161618' : '#fafafa'};">
          <div style="font-size:14px;font-weight:700;color:${textMain};margin-bottom:10px;">${escapeHtml(t('newAccountTitle'))}</div>
          <input id="dtk-new-acc-name" type="text" placeholder="${escapeHtml(t('namePlaceholder'))}" style="width:100%;box-sizing:border-box;padding:11px 13px;border-radius:10px;border:1px solid ${borderCol};background:${inputBg};color:${textMain};font-size:14px;outline:none;margin-bottom:8px;" />
          <input id="dtk-new-acc-handle" type="text" placeholder="${escapeHtml(t('handlePlaceholder'))}" style="width:100%;box-sizing:border-box;padding:11px 13px;border-radius:10px;border:1px solid ${borderCol};background:${inputBg};color:${textMain};font-size:14px;outline:none;margin-bottom:12px;" />
          <div style="display:flex;gap:8px;">
            <button type="button" id="dtk-new-acc-cancel" style="flex:1;padding:11px;border-radius:9999px;border:none;background:${surfaceBg};color:${textMain};font-size:14px;font-weight:700;cursor:pointer;">${escapeHtml(t('cancel'))}</button>
            <button type="button" id="dtk-new-acc-submit" style="flex:1.4;padding:11px;border-radius:9999px;border:none;background:#fe2c55;color:#ffffff;font-size:14px;font-weight:700;cursor:pointer;">${escapeHtml(t('createAndEnter'))}</button>
          </div>
        </div>
      `
      : `
        <div style="border-top:1px solid ${borderCol};padding-top:4px;">
          <div class="dtk-acc-row" id="dtk-open-create-form">
            <div style="width:48px;height:48px;border-radius:9999px;background:${surfaceBg};display:flex;align-items:center;justify-content:center;flex-shrink:0;color:${textMain};">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
            </div>
            <div style="font-size:15px;font-weight:600;color:${textMain};">${escapeHtml(t('addAccount'))}</div>
          </div>
          <div class="dtk-acc-row" id="dtk-import-new-account">
            <div style="width:48px;height:48px;border-radius:9999px;background:${surfaceBg};display:flex;align-items:center;justify-content:center;flex-shrink:0;color:${textMain};">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="17 8 12 3 7 8"></polyline><line x1="12" y1="3" x2="12" y2="15"></line></svg>
            </div>
            <div style="font-size:15px;font-weight:600;color:${textMain};">${escapeHtml(t('importAsNew'))}</div>
          </div>
        </div>
      `;

    const errorHtml = currentError
      ? `<div style="margin:8px 18px 4px;padding:9px 12px;border-radius:10px;background:rgba(254,44,85,0.12);color:#fe2c55;font-size:13px;font-weight:600;">${escapeHtml(currentError)}</div>`
      : '';

    sheet.innerHTML = `
      <div style="display:flex;justify-content:center;padding:10px 0 4px;">
        <div style="width:36px;height:4px;border-radius:9999px;background:${dark ? '#48484a' : '#d8d8dc'};"></div>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;padding:8px 18px 12px;border-bottom:1px solid ${borderCol};">
        <div>
          <div style="font-size:17px;font-weight:800;color:${textMain};letter-spacing:-0.01em;">${escapeHtml(t('title'))}</div>
          <div style="font-size:12px;color:${textMuted};margin-top:1px;">${escapeHtml(countText)}</div>
        </div>
        <button type="button" id="dtk-acc-close" aria-label="Close" style="width:32px;height:32px;border-radius:9999px;border:none;background:${surfaceBg};color:${textMain};display:flex;align-items:center;justify-content:center;cursor:pointer;">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
        </button>
      </div>
      ${errorHtml}
      <div style="overflow-y:auto;padding:6px 0;flex:1;">
        ${listHtml}
      </div>
      ${createFormHtml}
    `;

    // Wire events
    const closeBtn = sheet.querySelector('#dtk-acc-close');
    if (closeBtn) closeBtn.onclick = closeSwitcher;

    sheet.querySelectorAll('[data-acc-switch]').forEach((row) => {
      row.onclick = (ev) => {
        if (ev.target && ev.target.closest('button')) return;
        const id = row.getAttribute('data-acc-switch');
        if (id) switchToAccount(id);
      };
    });

    sheet.querySelectorAll('[data-acc-del-ask]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        pendingDeleteId = btn.getAttribute('data-acc-del-ask');
        renderSheetContent();
      };
    });

    sheet.querySelectorAll('[data-acc-del-cancel]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        pendingDeleteId = null;
        renderSheetContent();
      };
    });

    sheet.querySelectorAll('[data-acc-del-confirm]').forEach((btn) => {
      btn.onclick = (ev) => {
        ev.stopPropagation();
        const id = btn.getAttribute('data-acc-del-confirm');
        pendingDeleteId = null;
        if (id) deleteAccount(id);
      };
    });

    const addBtn = sheet.querySelector('#dtk-open-create-form');
    if (addBtn) {
      addBtn.onclick = () => {
        showCreateForm = true;
        currentError = '';
        renderSheetContent().then(() => {
          const inp = document.getElementById('dtk-new-acc-name');
          if (inp) inp.focus();
        });
      };
    }

    const importBtn = sheet.querySelector('#dtk-import-new-account');
    if (importBtn) {
      importBtn.onclick = () => {
        currentError = '';
        if (!fileInputEl) {
          fileInputEl = document.createElement('input');
          fileInputEl.type = 'file';
          fileInputEl.accept = '.json,application/json';
          fileInputEl.style.display = 'none';
          document.body.appendChild(fileInputEl);
        }
        fileInputEl.value = '';
        fileInputEl.onchange = () => {
          const f = fileInputEl.files && fileInputEl.files[0];
          if (f) importBackupAsNewAccount(f);
        };
        fileInputEl.click();
      };
    }

    const cancelCreate = sheet.querySelector('#dtk-new-acc-cancel');
    if (cancelCreate) {
      cancelCreate.onclick = () => {
        showCreateForm = false;
        renderSheetContent();
      };
    }

    const submitCreate = sheet.querySelector('#dtk-new-acc-submit');
    if (submitCreate) {
      submitCreate.onclick = () => {
        const nm = (document.getElementById('dtk-new-acc-name') || {}).value || '';
        const hd = (document.getElementById('dtk-new-acc-handle') || {}).value || '';
        createNewAccount(nm, hd);
      };
    }
  }

  async function openSwitcher() {
    injectStyles();
    closeSwitcher();

    const backdrop = document.createElement('div');
    backdrop.id = 'dashttk-accounts-backdrop';
    backdrop.setAttribute('data-i18n-ignore', 'true');
    backdrop.onclick = (ev) => {
      if (ev.target === backdrop) closeSwitcher();
    };

    const sheet = document.createElement('div');
    sheet.id = 'dashttk-accounts-sheet';
    sheet.setAttribute('data-i18n-ignore', 'true');
    backdrop.appendChild(sheet);

    document.body.appendChild(backdrop);
    sheetRoot = backdrop;

    await renderSheetContent();
  }

  // Silently initialize vault shortly after page hydrate so Account 1 is safely indexed
  global.addEventListener('load', () => {
    setTimeout(() => {
      ensureInitialized().catch(() => {});
    }, 1200);
  });

  global.__DASHTTK_ACCOUNTS__ = {
    openSwitcher,
    closeSwitcher,
    syncActiveAccountAfterImport,
    ensureInitialized,
  };
})(window);

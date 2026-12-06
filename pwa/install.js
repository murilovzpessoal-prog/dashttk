(function (global) {
  'use strict';

  const DISMISS_KEY = 'dashttk_pwa_banner_dismissed';

  let deferredPrompt = null;
  let isInstalled = false;
  let isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true;
  let modalOpen = false;
  let bannerDismissed = false;

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const uaLower = ua.toLowerCase();
  const isIOS = /iphone|ipad|ipod/.test(uaLower) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const isAndroid = /android/.test(uaLower);
  const isInAppBrowser = /(fban|fbav|instagram|whatsapp|line\/|micromessenger|tiktok|musical_ly|snapchat|wv\)|; wv)/i.test(ua);

  function detectStandalone() {
    try {
      return (
        (global.matchMedia && global.matchMedia('(display-mode: standalone)').matches) ||
        (global.matchMedia && global.matchMedia('(display-mode: fullscreen)').matches) ||
        (global.matchMedia && global.matchMedia('(display-mode: minimal-ui)').matches) ||
        global.navigator.standalone === true ||
        document.referrer.startsWith('android-app://')
      );
    } catch {
      return false;
    }
  }

  function getLangCode() {
    try {
      const m = global.__DASHTTK_I18N__ && global.__DASHTTK_I18N__.getMarket && global.__DASHTTK_I18N__.getMarket();
      if (m && m.dictKey) return m.dictKey;
    } catch {
      // ignore
    }
    return 'pt-BR';
  }

  function getCopy() {
    const lang = getLangCode();
    if (lang.startsWith('en')) {
      return {
        btnTooltip: 'Install app (no URL bar)',
        bannerTitle: 'Install as App',
        bannerSub: 'Open full-screen without browser URL bar',
        installNow: 'Install',
        close: 'Close',
        modalTitle: 'Install TikTok Studio',
        modalSubtitle: 'Full-screen app experience without the browser URL bar',
        nativeBtn: 'Install App Now',
        nativeHint: 'Installs directly on your home screen with no browser address bar.',
        inAppTitle: 'Open in Chrome first',
        inAppStep1: 'Tap the menu icon (⋮) at the top right corner.',
        inAppStep2: 'Choose "Open in Chrome" (or external browser).',
        inAppStep3: 'Once open in Chrome, tap "Install App" so it opens full-screen without the URL bar.',
        androidTitle: 'How to install on Android (no URL bar)',
        androidStep1: 'Open this page in Google Chrome.',
        androidStep2: 'Tap the 3 dots (⋮) in the top right corner.',
        androidStep3: 'Tap "Add to Home screen" → choose "Install" (not "Create shortcut").',
        androidTip: 'Tip: If you already added an old shortcut that shows the URL bar, remove it first and install again via "Install app".',
        iosTitle: 'Install on iPhone / iPad',
        iosStep1: 'Tap the Share button in the Safari toolbar.',
        iosStep2: 'Scroll down and tap "Add to Home Screen".',
        iosStep3: 'Tap "Add" to launch full-screen without the address bar.',
        desktopTitle: 'Install on Desktop',
        desktopStep1: 'Click the Install icon in the browser address bar (or menu ⋮ → Install TikTok Studio).',
        offlineText: 'Offline mode — showing cached dashboard',
      };
    }
    if (lang.startsWith('es')) {
      return {
        btnTooltip: 'Instalar aplicación (sin barra de URL)',
        bannerTitle: 'Instalar como App',
        bannerSub: 'Abre en pantalla completa sin barra de URL',
        installNow: 'Instalar',
        close: 'Cerrar',
        modalTitle: 'Instalar TikTok Studio',
        modalSubtitle: 'Ábrelo como una app nativa sin la barra de direcciones',
        nativeBtn: 'Instalar aplicación ahora',
        nativeHint: 'Se instala en la pantalla de inicio sin la barra de URL.',
        inAppTitle: 'Abre primero en Chrome',
        inAppStep1: 'Toca el menú (⋮) en la esquina superior derecha.',
        inAppStep2: 'Selecciona "Abrir en Chrome".',
        inAppStep3: 'Luego toca "Instalar aplicación" para abrirlo sin barra de URL.',
        androidTitle: 'Cómo instalar en Android (sin barra de URL)',
        androidStep1: 'Abre este sitio en Google Chrome.',
        androidStep2: 'Toca los 3 puntos (⋮) arriba a la derecha.',
        androidStep3: 'Toca "Añadir a pantalla de inicio" → elige "Instalar" (no "Crear acceso directo").',
        androidTip: 'Consejo: Si ya tienes un acceso directo antiguo con barra de URL, elimínalo antes de instalar.',
        iosTitle: 'Instalar en iPhone / iPad',
        iosStep1: 'Toca el botón Compartir en Safari.',
        iosStep2: 'Desliza y toca "Añadir a pantalla de inicio".',
        iosStep3: 'Toca "Añadir" para abrir en pantalla completa.',
        desktopTitle: 'Instalar en computadora',
        desktopStep1: 'Haz clic en el icono de instalar en la barra de direcciones del navegador.',
        offlineText: 'Modo sin conexión — usando datos en caché',
      };
    }
    return {
      btnTooltip: 'Instalar aplicativo (sem barra de URL)',
      bannerTitle: 'Instalar como aplicativo',
      bannerSub: 'Abrir em tela cheia sem a barra de URL',
      installNow: 'Instalar',
      close: 'Fechar',
      modalTitle: 'Instalar TikTok Studio',
      modalSubtitle: 'Abre em tela cheia no Android e iPhone, sem aparecer a URL',
      nativeBtn: 'Instalar aplicativo agora',
      nativeHint: 'Instala direto na tela inicial do Android como aplicativo (sem barra de endereço).',
      inAppTitle: 'Abra no Google Chrome primeiro',
      inAppStep1: 'Você está dentro de um navegador interno (WhatsApp, Instagram, etc.).',
      inAppStep2: 'Toque nos 3 pontinhos (⋮) no canto superior direito e escolha "Abrir no Chrome".',
      inAppStep3: 'No Chrome, toque no botão "Instalar aplicativo" para abrir sem a barra de URL.',
      androidTitle: 'Como instalar no Android sem aparecer a URL',
      androidStep1: 'Abra este link no Google Chrome (ou Samsung Internet).',
      androidStep2: 'Toque nos 3 pontinhos (⋮) no canto superior direito.',
      androidStep3: 'Toque em "Adicionar à tela inicial" → escolha "Instalar" (não escolha "Criar atalho").',
      androidTip: 'Dica: Se você já tinha um atalho antigo mostrando a URL, apague o ícone antigo da tela inicial e instale novamente pela opção "Instalar".',
      iosTitle: 'Instalar no iPhone / iPad',
      iosStep1: 'Toque no botão Compartilhar na barra do Safari.',
      iosStep2: 'Role para baixo e toque em "Adicionar à Tela de Início".',
      iosStep3: 'Toque em "Adicionar" para abrir em tela cheia sem barra de URL.',
      desktopTitle: 'Instalar no computador',
      desktopStep1: 'Clique no ícone de instalação na barra de endereços do navegador (ou menu ⋮ → Instalar aplicativo).',
      offlineText: 'Modo offline — exibindo dados em cache',
    };
  }

  function syncThemeColor() {
    try {
      const isDark = document.documentElement.classList.contains('tiktok-dark');
      const color = isDark ? '#121212' : '#ffffff';
      let meta = document.querySelector('meta[name="theme-color"]');
      if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
      }
      meta.setAttribute('content', color);
    } catch {
      // ignore
    }
  }

  function observeDarkMode() {
    syncThemeColor();
    try {
      const obs = new MutationObserver(syncThemeColor);
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    } catch {
      // ignore
    }
  }

  function registerServiceWorker() {
    if (!('serviceWorker' in navigator)) return;
    const doRegister = () => {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .catch(() => {
          // Silently ignore SW registration errors in restricted preview sandboxes
        });
    };
    if (document.readyState === 'complete') {
      doRegister();
    } else {
      global.addEventListener('load', doRegister, { once: true });
    }
  }

  function notifyChange() {
    try {
      global.dispatchEvent(
        new CustomEvent('dashttk-pwa-change', {
          detail: {
            isInstalled,
            isInstallable: !!deferredPrompt,
            isIOS,
            isAndroid,
            isInAppBrowser,
            isOnline,
          },
        })
      );
    } catch {
      // ignore
    }
  }

  function ensurePortal() {
    let root = document.getElementById('dashttk-pwa-root');
    if (!root) {
      root = document.createElement('div');
      root.id = 'dashttk-pwa-root';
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

  async function triggerInstall() {
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          isInstalled = true;
          deferredPrompt = null;
          modalOpen = false;
          renderUI();
          notifyChange();
          return true;
        }
        return false;
      } catch {
        // Fallback to guided modal if browser blocked prompt
      }
    }
    openInstallModal();
    return false;
  }

  function openInstallModal() {
    if (isInstalled) return;
    modalOpen = true;
    document.addEventListener('keydown', onKeyDown);
    renderUI();
  }

  function closeInstallModal() {
    modalOpen = false;
    document.removeEventListener('keydown', onKeyDown);
    renderUI();
  }

  function dismissBanner() {
    bannerDismissed = true;
    try {
      global.sessionStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // ignore
    }
    renderUI();
  }

  function onKeyDown(e) {
    if (e.key === 'Escape' && modalOpen) closeInstallModal();
  }

  function renderUI() {
    if (!document.body) return;
    const root = ensurePortal();
    const copy = getCopy();

    let html = '';

    // 1. Offline indicator (non-intrusive toast only when offline)
    if (!isOnline) {
      html += `
        <div class="dashttk-pwa-offline" role="status" aria-live="polite">
          <span class="dashttk-pwa-offline-dot"></span>
          <span>${escapeHtml(copy.offlineText)}</span>
        </div>
      `;
    }

    // 2. Smart compact Android install bar (ONLY on Android when native beforeinstallprompt is available & not dismissed & not installed)
    if (!isInstalled && !modalOpen && !bannerDismissed && isAndroid && deferredPrompt) {
      html += `
        <div class="dashttk-pwa-banner" role="region" aria-label="${escapeHtml(copy.bannerTitle)}">
          <img src="/pwa-192x192.png" alt="TikTok Studio" class="dashttk-pwa-banner-icon" />
          <div class="dashttk-pwa-banner-text">
            <div class="dashttk-pwa-banner-title">${escapeHtml(copy.bannerTitle)}</div>
            <div class="dashttk-pwa-banner-sub">${escapeHtml(copy.bannerSub)}</div>
          </div>
          <button type="button" class="dashttk-pwa-banner-cta" id="dashttk-pwa-banner-install">${escapeHtml(copy.installNow)}</button>
          <button type="button" class="dashttk-pwa-banner-close" id="dashttk-pwa-banner-dismiss" aria-label="${escapeHtml(copy.close)}">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      `;
    }

    // 3. Guided Install Modal
    if (modalOpen && !isInstalled) {
      let bodyHtml = '';

      if (deferredPrompt) {
        bodyHtml += `
          <div class="dashttk-pwa-native-box">
            <p class="dashttk-pwa-native-hint">${escapeHtml(copy.nativeHint)}</p>
            <button type="button" class="dashttk-pwa-primary-btn" id="dashttk-pwa-modal-install">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
                <polyline points="7 10 12 15 17 10"></polyline>
                <line x1="12" y1="15" x2="12" y2="3"></line>
              </svg>
              <span>${escapeHtml(copy.nativeBtn)}</span>
            </button>
          </div>
        `;
      } else if (isIOS) {
        bodyHtml += `
          <div class="dashttk-pwa-guide">
            <div class="dashttk-pwa-guide-title">${escapeHtml(copy.iosTitle)}</div>
            <ol class="dashttk-pwa-steps">
              <li>${escapeHtml(copy.iosStep1)}</li>
              <li>${escapeHtml(copy.iosStep2)}</li>
              <li>${escapeHtml(copy.iosStep3)}</li>
            </ol>
          </div>
        `;
      } else if (isAndroid && isInAppBrowser) {
        bodyHtml += `
          <div class="dashttk-pwa-guide">
            <div class="dashttk-pwa-guide-title">${escapeHtml(copy.inAppTitle)}</div>
            <ol class="dashttk-pwa-steps">
              <li>${escapeHtml(copy.inAppStep1)}</li>
              <li>${escapeHtml(copy.inAppStep2)}</li>
              <li>${escapeHtml(copy.inAppStep3)}</li>
            </ol>
          </div>
        `;
      } else if (isAndroid) {
        bodyHtml += `
          <div class="dashttk-pwa-guide">
            <div class="dashttk-pwa-guide-title">${escapeHtml(copy.androidTitle)}</div>
            <ol class="dashttk-pwa-steps">
              <li>${escapeHtml(copy.androidStep1)}</li>
              <li>${escapeHtml(copy.androidStep2)}</li>
              <li>${escapeHtml(copy.androidStep3)}</li>
            </ol>
            <p class="dashttk-pwa-tip">${escapeHtml(copy.androidTip)}</p>
          </div>
        `;
      } else {
        bodyHtml += `
          <div class="dashttk-pwa-guide">
            <div class="dashttk-pwa-guide-title">${escapeHtml(copy.desktopTitle)}</div>
            <ol class="dashttk-pwa-steps">
              <li>${escapeHtml(copy.desktopStep1)}</li>
            </ol>
            <p class="dashttk-pwa-tip">${escapeHtml(copy.androidTip)}</p>
          </div>
        `;
      }

      html += `
        <div class="dashttk-pwa-backdrop" id="dashttk-pwa-backdrop" role="dialog" aria-modal="true" aria-label="${escapeHtml(copy.modalTitle)}">
          <div class="dashttk-pwa-modal" id="dashttk-pwa-modal">
            <div class="dashttk-pwa-header">
              <div class="dashttk-pwa-header-left">
                <img src="/pwa-192x192.png" alt="TikTok Studio" class="dashttk-pwa-modal-icon" />
                <div>
                  <h3 class="dashttk-pwa-title">${escapeHtml(copy.modalTitle)}</h3>
                  <p class="dashttk-pwa-subtitle">${escapeHtml(copy.modalSubtitle)}</p>
                </div>
              </div>
              <button type="button" class="dashttk-pwa-close" id="dashttk-pwa-close" aria-label="${escapeHtml(copy.close)}">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                  <line x1="18" y1="6" x2="6" y2="18"></line>
                  <line x1="6" y1="6" x2="18" y2="18"></line>
                </svg>
              </button>
            </div>
            <div class="dashttk-pwa-body">
              ${bodyHtml}
            </div>
          </div>
        </div>
      `;
    }

    root.innerHTML = html;

    const bannerInstall = document.getElementById('dashttk-pwa-banner-install');
    const bannerClose = document.getElementById('dashttk-pwa-banner-dismiss');
    const modalInstall = document.getElementById('dashttk-pwa-modal-install');
    const backdrop = document.getElementById('dashttk-pwa-backdrop');
    const modal = document.getElementById('dashttk-pwa-modal');
    const closeBtn = document.getElementById('dashttk-pwa-close');

    if (bannerInstall) bannerInstall.addEventListener('click', triggerInstall);
    if (bannerClose) bannerClose.addEventListener('click', dismissBanner);
    if (modalInstall) modalInstall.addEventListener('click', triggerInstall);
    if (closeBtn) closeBtn.addEventListener('click', closeInstallModal);
    if (backdrop) {
      backdrop.addEventListener('click', (ev) => {
        if (ev.target === backdrop) closeInstallModal();
      });
    }
    if (modal) {
      modal.addEventListener('click', (ev) => ev.stopPropagation());
    }
  }

  function injectStyles() {
    if (document.getElementById('dashttk-pwa-styles')) return;
    const style = document.createElement('style');
    style.id = 'dashttk-pwa-styles';
    style.textContent = `
      .dashttk-pwa-offline {
        position: fixed;
        bottom: 14px;
        left: 14px;
        z-index: 10040;
        display: flex;
        align-items: center;
        gap: 8px;
        padding: 7px 12px;
        border-radius: 10px;
        background: #f59e0b;
        color: #ffffff;
        font-size: 12px;
        font-weight: 600;
        box-shadow: 0 8px 24px rgba(0, 0, 0, 0.18);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .dashttk-pwa-offline-dot {
        width: 7px;
        height: 7px;
        border-radius: 9999px;
        background: #ffffff;
        flex-shrink: 0;
      }

      .dashttk-pwa-banner {
        position: fixed;
        left: 12px;
        right: 12px;
        bottom: max(12px, env(safe-area-inset-bottom));
        max-width: 456px;
        margin: 0 auto;
        z-index: 10045;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 10px 12px;
        border-radius: 14px;
        background: #ffffff;
        border: 1px solid #e5e7eb;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.14);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .dashttk-pwa-banner-icon {
        width: 36px;
        height: 36px;
        border-radius: 9px;
        flex-shrink: 0;
      }
      .dashttk-pwa-banner-text {
        flex: 1;
        min-width: 0;
      }
      .dashttk-pwa-banner-title {
        font-size: 13px;
        font-weight: 700;
        color: #161823;
        line-height: 1.25;
      }
      .dashttk-pwa-banner-sub {
        font-size: 11px;
        color: #6b7280;
        line-height: 1.25;
        margin-top: 1px;
      }
      .dashttk-pwa-banner-cta {
        border: none;
        background: #fe2c55;
        color: #ffffff;
        font-size: 12px;
        font-weight: 700;
        padding: 7px 13px;
        border-radius: 8px;
        cursor: pointer;
        flex-shrink: 0;
      }
      .dashttk-pwa-banner-cta:active {
        transform: scale(0.97);
      }
      .dashttk-pwa-banner-close {
        width: 28px;
        height: 28px;
        border: none;
        background: transparent;
        color: #9ca3af;
        display: flex;
        align-items: center;
        justify-content: center;
        border-radius: 9999px;
        cursor: pointer;
        flex-shrink: 0;
      }

      .dashttk-pwa-backdrop {
        position: fixed;
        inset: 0;
        z-index: 10060;
        background: rgba(15, 23, 42, 0.5);
        backdrop-filter: blur(3px);
        -webkit-backdrop-filter: blur(3px);
        display: flex;
        align-items: flex-end;
        justify-content: center;
        padding: 0;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      @media (min-width: 640px) {
        .dashttk-pwa-backdrop {
          align-items: center;
          padding: 20px;
        }
      }
      .dashttk-pwa-modal {
        width: 100%;
        max-width: 420px;
        background: #ffffff;
        border-radius: 20px 20px 0 0;
        box-shadow: 0 24px 60px rgba(0, 0, 0, 0.24);
        overflow: hidden;
      }
      @media (min-width: 640px) {
        .dashttk-pwa-modal {
          border-radius: 20px;
        }
      }
      .dashttk-pwa-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 16px 18px 12px;
        border-bottom: 1px solid #f1f2f4;
      }
      .dashttk-pwa-header-left {
        display: flex;
        align-items: center;
        gap: 11px;
      }
      .dashttk-pwa-modal-icon {
        width: 38px;
        height: 38px;
        border-radius: 10px;
        flex-shrink: 0;
      }
      .dashttk-pwa-title {
        margin: 0;
        font-size: 16px;
        font-weight: 700;
        color: #161823;
        line-height: 1.25;
      }
      .dashttk-pwa-subtitle {
        margin: 2px 0 0;
        font-size: 12px;
        color: #6b7280;
        line-height: 1.25;
      }
      .dashttk-pwa-close {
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
      }
      .dashttk-pwa-close:hover {
        background: #f3f4f6;
        color: #111827;
      }
      .dashttk-pwa-body {
        padding: 16px 18px 22px;
      }
      .dashttk-pwa-native-hint {
        margin: 0 0 14px;
        font-size: 13px;
        line-height: 1.45;
        color: #4b5563;
      }
      .dashttk-pwa-primary-btn {
        width: 100%;
        border: none;
        border-radius: 12px;
        background: #fe2c55;
        color: #ffffff;
        font-size: 14px;
        font-weight: 700;
        padding: 12px 16px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 8px;
        cursor: pointer;
      }
      .dashttk-pwa-primary-btn:hover {
        background: #e02449;
      }
      .dashttk-pwa-guide-title {
        font-size: 14px;
        font-weight: 700;
        color: #161823;
        margin-bottom: 10px;
      }
      .dashttk-pwa-steps {
        margin: 0;
        padding-left: 18px;
        font-size: 13px;
        line-height: 1.55;
        color: #374151;
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .dashttk-pwa-tip {
        margin: 12px 0 0;
        padding: 10px 12px;
        border-radius: 10px;
        background: #f8f9fa;
        font-size: 12px;
        line-height: 1.45;
        color: #4b5563;
      }

      /* Dark Mode */
      html.tiktok-dark .dashttk-pwa-banner {
        background: #1c1c1e;
        border-color: #2c2c2e;
        box-shadow: 0 12px 32px rgba(0, 0, 0, 0.55);
      }
      html.tiktok-dark .dashttk-pwa-banner-title,
      html.tiktok-dark .dashttk-pwa-title,
      html.tiktok-dark .dashttk-pwa-guide-title {
        color: #f5f5f7;
      }
      html.tiktok-dark .dashttk-pwa-banner-sub,
      html.tiktok-dark .dashttk-pwa-subtitle,
      html.tiktok-dark .dashttk-pwa-native-hint,
      html.tiktok-dark .dashttk-pwa-close {
        color: #9a9a9e;
      }
      html.tiktok-dark .dashttk-pwa-modal {
        background: #1c1c1e;
        border: 1px solid #2c2c2e;
      }
      html.tiktok-dark .dashttk-pwa-header {
        border-color: #2c2c2e;
      }
      html.tiktok-dark .dashttk-pwa-close:hover {
        background: #2c2c2e;
        color: #ffffff;
      }
      html.tiktok-dark .dashttk-pwa-steps {
        color: #d1d1d6;
      }
      html.tiktok-dark .dashttk-pwa-tip {
        background: #262628;
        color: #b0b0b5;
      }
    `;
    document.head.appendChild(style);
  }

  function init() {
    isInstalled = detectStandalone();
    try {
      bannerDismissed = global.sessionStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      bannerDismissed = false;
    }

    global.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      renderUI();
      notifyChange();
    });

    global.addEventListener('appinstalled', () => {
      isInstalled = true;
      deferredPrompt = null;
      modalOpen = false;
      renderUI();
      notifyChange();
    });

    global.addEventListener('online', () => {
      isOnline = true;
      renderUI();
      notifyChange();
    });

    global.addEventListener('offline', () => {
      isOnline = false;
      renderUI();
      notifyChange();
    });

    global.addEventListener('dashttk-i18n-change', () => {
      renderUI();
    });

    try {
      const mql = global.matchMedia('(display-mode: standalone)');
      if (mql && mql.addEventListener) {
        mql.addEventListener('change', (ev) => {
          if (ev.matches) {
            isInstalled = true;
            deferredPrompt = null;
            modalOpen = false;
            renderUI();
            notifyChange();
          }
        });
      }
    } catch {
      // ignore
    }

    registerServiceWorker();

    const boot = () => {
      injectStyles();
      observeDarkMode();
      renderUI();
      notifyChange();
    };

    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', boot);
    } else {
      boot();
    }
  }

  global.__DASHTTK_PWA__ = {
    triggerInstall,
    openInstallModal,
    closeInstallModal,
    isInstalled: () => isInstalled,
    isInstallable: () => !!deferredPrompt,
    isIOS: () => isIOS,
    isAndroid: () => isAndroid,
    isInAppBrowser: () => isInAppBrowser,
    isOnline: () => isOnline,
  };

  init();
})(window);

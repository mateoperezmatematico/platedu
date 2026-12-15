const listeners = new Set();
let deferredPrompt = null;
let installedOverride = false;

function isStandaloneMode() {
  const standaloneQuery = window.matchMedia?.('(display-mode: standalone)')?.matches;
  return Boolean(installedOverride || standaloneQuery || window.navigator.standalone === true);
}

function isIosDevice() {
  const ua = window.navigator.userAgent || '';
  const isClassicIos = /iPad|iPhone|iPod/i.test(ua);
  const isIpadOs = window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1;
  return isClassicIos || isIpadOs;
}

function notify() {
  const snapshot = getPwaInstallState();
  listeners.forEach((fn) => {
    try {
      fn(snapshot);
    } catch {
      // Ignorar errores en listeners de UI
    }
  });
}

window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  deferredPrompt = event;
  notify();
});

window.addEventListener('appinstalled', () => {
  installedOverride = true;
  deferredPrompt = null;
  notify();
});

window.matchMedia?.('(display-mode: standalone)')?.addEventListener?.('change', () => {
  notify();
});

/**
 * Return current PWA installation capabilities and status.
 * @returns {{ isInstalled: boolean, canPrompt: boolean, isIos: boolean }}
 */
export function getPwaInstallState() {
  return {
    isInstalled: isStandaloneMode(),
    canPrompt: Boolean(deferredPrompt),
    isIos: isIosDevice(),
  };
}

/**
 * Subscribe to changes in PWA install availability or installed status.
 * @param {(state: { isInstalled: boolean, canPrompt: boolean, isIos: boolean }) => void} listener
 * @returns {() => void}
 */
export function onPwaInstallStateChange(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Trigger the native install prompt when available, or signal manual guidance.
 * @returns {Promise<{ outcome: 'accepted' | 'dismissed' | 'already-installed' | 'ios-instructions' | 'manual-instructions' }>}
 */
export async function triggerPwaInstall() {
  if (isStandaloneMode()) {
    return { outcome: 'already-installed' };
  }

  if (deferredPrompt) {
    const promptEvent = deferredPrompt;
    deferredPrompt = null;
    try {
      await promptEvent.prompt();
      const choice = await promptEvent.userChoice;
      if (choice?.outcome === 'accepted') {
        installedOverride = true;
      }
      notify();
      return { outcome: choice?.outcome === 'accepted' ? 'accepted' : 'dismissed' };
    } catch {
      notify();
      return { outcome: 'manual-instructions' };
    }
  }

  return { outcome: isIosDevice() ? 'ios-instructions' : 'manual-instructions' };
}

// Installing Avalon as an app (Home → "Install the app").
//
// Android (Chrome, Edge, Samsung Internet) and desktop Chrome fire
// `beforeinstallprompt` once the page qualifies (manifest.webmanifest + sw.js).
// We keep that event and show our own button, which opens the browser's
// install dialog. iPhones and iPads have no such event: there the button
// explains Share → Add to Home Screen. Once the app runs installed
// (standalone), the button is never shown.

let deferred = null;
const listeners = new Set();
const changed = () => listeners.forEach((fn) => fn());

export function standalone() {
  return window.matchMedia?.('(display-mode: standalone)').matches || window.matchMedia?.('(display-mode: fullscreen)').matches || navigator.standalone === true;
}

function isIOS() {
  const ua = navigator.userAgent || '';
  return /iPhone|iPad|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

// 'prompt': the browser can install it now. 'ios': show the Share steps. null: nothing to offer.
export function installMode() {
  if (standalone()) return null;
  if (deferred) return 'prompt';
  if (isIOS()) return 'ios';
  return null;
}

export async function promptInstall() {
  const ev = deferred;
  if (!ev) return false;
  deferred = null;
  changed();
  try {
    await ev.prompt();
    const choice = await ev.userChoice;
    return choice?.outcome === 'accepted';
  } catch {
    return false;
  }
}

export function onInstallChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function setupInstall() {
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault(); // no mini-infobar: Home shows its own button
    deferred = ev;
    changed();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    changed();
  });
  // Needs a secure page (https, or localhost in dev). Phones on the dev
  // server's plain-http Wi-Fi address simply can't install.
  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
}

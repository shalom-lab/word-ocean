export const offlineReady = import.meta.env.PROD && 'serviceWorker' in navigator
  ? navigator.serviceWorker.register(import.meta.env.BASE_URL + 'sw.js').then(() => navigator.serviceWorker.ready).catch(() => null)
  : Promise.resolve(null)

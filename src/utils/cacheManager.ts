import { offlineReady } from './sw-register'

export async function dictionaryResponse(url: string) {
  // Capture control at request time. The worker may claim this page during the download.
  const first = import.meta.env.PROD && 'caches' in window && !navigator.serviceWorker?.controller
  const response = await fetch(url)
  if (response.ok && first) {
    const copy = response.clone()
    void offlineReady.then(async ready => {
      if (ready) await (await caches.open('word-ocean-data-v1')).put(url, copy)
    }).catch(() => {})
  }
  return response
}

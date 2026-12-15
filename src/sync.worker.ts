import { createSync, SyncError, type Repo } from './github'
import { readAll, save } from './storage'

let sync: ReturnType<typeof createSync>
self.onmessage = async ({ data }: MessageEvent<Repo | null>) => {
  try {
    if (data) sync = createSync(data)
    await sync(await readAll(), async rows => {
      await save(rows)
      self.postMessage({ rows })
    })
    self.postMessage({ done: true })
  } catch (e) {
    self.postMessage(e instanceof SyncError
      ? { error: e.message, delay: e.delay }
      : { error: '网络或存储不可用', delay: 0 })
  }
}

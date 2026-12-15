import { combine, key, newer, normalize, pack, unpack, type Entry } from './learning'

export type Repo = { repo: string; token: string }
export const branch = 'word-ocean-data'
export const validRepo = (name: string) => /^[\w-]+\/[\w.-]+$/.test(name) && !/\/\.{1,2}$/.test(name)

export function shard(word: string) {
  let hash = 0
  for (const c of normalize(word)) hash = hash * 31 + c.charCodeAt(0) | 0
  return (hash & 15).toString(16) + '.json'
}

function encode(text: string) {
  const bytes = new TextEncoder().encode(text)
  let result = ''
  for (let i = 0; i < bytes.length; i += 8192) result += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(result)
}

export class SyncError extends Error {
  constructor(message: string, public delay = 0) { super(message) }
}
const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms))
type Remote = { sha: string; rows: Entry[] }

// Each worker is bound to a single repository. Only download changed shards.
export function createSync({ repo, token }: Repo) {
  if (!validRepo(repo) || !token) throw new SyncError('请检查仓库名和 Token', -1)
  const cache = new Map<string, Remote>()
  const root = 'https://api.github.com/repos/' + repo
  async function request(path: string, body?: object, missingOK = false, raw = false) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 30000)
    try {
      const res = await fetch(root + path, {
        method: body ? path === '/git/refs' ? 'POST' : 'PUT' : 'GET',
        body: body ? JSON.stringify(body) : undefined,
        signal: controller.signal, cache: 'no-store', redirect: 'error',
        headers: {
          Authorization: 'Bearer ' + token, 'Content-Type': 'application/json',
          Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json'
        }
      })
      if (res.status === 404 && missingOK) return null
      if (res.status === 429 || res.headers.has('retry-after') || (!res.ok && res.headers.get('x-ratelimit-remaining') === '0'))
        throw new SyncError('GitHub 限流', Math.max(60000, Number(res.headers.get('retry-after')) * 1000,
          Number(res.headers.get('x-ratelimit-reset')) * 1000 - Date.now()))
      if ([401,403,404].includes(res.status)) throw new SyncError('请检查仓库、Token 和 Contents 读写权限', -1)
      if ([409,422].includes(res.status)) throw new SyncError('远端有变化或提交受限，将重新合并', 2500)
      if (!res.ok) throw new SyncError('GitHub 请求失败 ' + res.status)
      return raw ? await res.text() : await res.json()
    } finally { clearTimeout(timer) }
  }
  let initialized = false
  return async (local: Entry[], onPull: (rows: Entry[]) => Promise<void>) => {
    if (!initialized) {
      if (!await request('/git/ref/heads/' + branch, undefined, true)) {
        const info = await request('')
        const base = await request('/git/ref/heads/' + encodeURIComponent(info.default_branch))
        await request('/git/refs', { ref: 'refs/heads/' + branch, sha: base.object.sha })
        await pause(1100)
      }
      initialized = true
    }
    const dir = '/contents/learning'
    const ref = '?ref=' + branch
    const files = await request(dir + ref, undefined, true) ?? []
    if (!Array.isArray(files)) throw new SyncError('learning 目录格式错误', -1)
    const hashes = new Map<string, string>()
    for (const file of files) if (/^[a-f0-9]\.json$/.test(file.name)) hashes.set(file.name, file.sha)
    const groups = new Map<string, Entry[]>()
    for (const row of local) {
      const name = shard(row.word)
      if (!groups.has(name)) groups.set(name, [])
      groups.get(name)!.push(row)
    }
    let wrote = false
    for (const name of new Set([...groups.keys(), ...hashes.keys()])) {
      const path = dir + '/' + name
      const sha = hashes.get(name)
      const cached = cache.get(name)
      let remote: Entry[] = []
      if (sha) {
        if (cached?.sha === sha) remote = cached.rows
        else {
          try {
            const raw = await request(path + ref, undefined, false, true)
            remote = unpack(raw)
            if (remote.some(r => shard(r.word) !== name)) throw new Error()
          } catch (error) {
            if (error instanceof SyncError || error instanceof TypeError || error instanceof DOMException) throw error
            throw new SyncError(name + ' 数据格式异常，已保护原文件', -1)
          }
          cache.set(name, { sha, rows: remote })
        }
      }
      const mine = combine(groups.get(name) ?? [])
      const theirs = combine(remote)
      const incoming = remote.filter(row => newer(row, mine.get(key(row))))
      if (incoming.length) await onPull(incoming)
      if (![...mine.values()].some(row => newer(row, theirs.get(key(row))))) continue
      const rows = [...combine(remote, [...mine.values()]).values()]
      if (wrote) await pause(1100)
      const result = await request(path, {
        message: '同步词海学习记录 · ' + name, branch, sha, content: encode(pack(rows))
      })
      wrote = true
      cache.set(name, { rows, sha: result.content.sha })
    }
  }
}

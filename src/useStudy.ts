import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { combine, key, library, newer, normalize, type Item, type Card, type Change, type Entry } from './learning'
import { readAll, save } from './storage'
import { preference } from './utils/preferences'
import type { Repo } from './github'

export const configKeys = {
  repo: 'gh-ocean-repo', token: 'gh-ocean-token', aiKey: 'openai-ocean-key',
  url: 'openai-ocean-url', model: 'openai-ocean-model'
}
export function loadConfig() {
  const get = (key: keyof typeof configKeys) => preference(configKeys[key]) ?? ''
  return { repo: get('repo'), token: get('token'), aiKey: get('aiKey'), url: get('url'), model: get('model') }
}
export type Config = ReturnType<typeof loadConfig>
export function useStudy({repo, token}: Repo, notify: (message: string) => void) {
  const [items, setItems] = useState(new Map<string,Item>())
  const records = useRef(new Map<string, Map<string,Entry>>())
  const [ready, setReady] = useState(false)
  const [issue, setIssue] = useState('')
  const [status, setStatus] = useState('仅本机')
  const queue = useRef((immediate = false) => { void immediate })
  const channel = useRef<BroadcastChannel>()
  const pending = useRef(new Map<string, Entry>())
  const apply = useCallback((batch: Entry[]) => {
    // Rebuild just the changed words. Typing in a note never sorts all historical reviews.
    const touched = new Set<string>()
    for (const row of batch) {
      const word = normalize(row.word)
      const id = key(row)
      if (!records.current.has(word)) records.current.set(word, new Map())
      const fields = records.current.get(word)!
      if (!newer(row, fields.get(id))) continue
      fields.set(id, row)
      touched.add(word)
    }
    if (!touched.size) return
    const changes = library([...touched].flatMap(word => [...records.current.get(word)!.values()]))
    setItems(previous => {
      const next = new Map(previous)
      for (const [word, item] of changes) next.set(word, item)
      return next
    })
  }, [])
  const restore = useCallback(() => {
    readAll().then(batch => { apply(batch); setReady(true); setIssue('') })
      .catch(() => setIssue('无法读取学习记录，请允许网站存储后重试'))
  }, [apply])
  useEffect(() => {
    const bus = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('word-ocean-study') : undefined
    channel.current = bus
    if (bus) bus.onmessage = event => apply(event.data)
    restore()
    return () => bus?.close()
  }, [apply, restore])

  useEffect(() => {
    if (!ready || !repo || !token) { setStatus('仅本机'); return }
    const worker = new Worker(new URL('./sync.worker.ts', import.meta.url), { type: 'module' })
    let running = false, dirty = false, first = true, paused = false, report = false
    let timer = 0, failures = 0, retryAt = 0
    const run = () => {
      timer = 0
      if (running || paused) return
      if (!navigator.onLine) { setStatus('离线 · 待同步'); return }
      if (Date.now() < retryAt) { timer = window.setTimeout(run, retryAt - Date.now()); return }
      running = true
      dirty = false
      setStatus('同步中')
      worker.postMessage(first ? { repo, token } : null)
      first = false
    }
    const schedule = (now = false) => {
      report = true
      dirty = true
      if (now) {
        paused = false
        clearTimeout(timer)
        run()
      } else if (!timer && !running && !paused) {
        setStatus('待同步')
        timer = window.setTimeout(run, 3000)
      }
    }
    queue.current = schedule
    worker.onmessage = ({ data }) => {
      if (data.rows) { apply(data.rows); channel.current?.postMessage(data.rows); return }
      running = false
      if (data.error) {
        paused = data.delay < 0
        setStatus(data.error + (paused ? '' : ' · 待重试'))
        if (!failures || paused) notify(data.error)
        if (!paused) {
          const delay = Math.max(data.delay, Math.min(120000, 3000 * 2 ** failures++))
          retryAt = Date.now() + delay
          timer = window.setTimeout(run, delay)
        }
      } else {
        failures = retryAt = 0
        if (dirty) schedule()
        else {
          setStatus('已同步 ' + new Date().toLocaleTimeString('zh-CN'))
          if (report) notify('学习记录已同步')
          report = false
        }
      }
    }
    worker.onerror = () => { running = false; paused = true; setStatus('同步进程异常，请刷新重试') }
    const online = () => { if (!paused && !running) { clearTimeout(timer); run() } }
    const visible = () => { if (!document.hidden && !paused) online() }
    const periodic = window.setInterval(() => { if (!document.hidden && !paused && !running && !timer) run() }, 120000)
    window.addEventListener('online', online)
    document.addEventListener('visibilitychange', visible)
    run()
    return () => {
      queue.current = () => {}
      clearTimeout(timer)
      clearInterval(periodic)
      worker.terminate()
      window.removeEventListener('online', online)
      document.removeEventListener('visibilitychange', visible)
    }
  }, [ready, repo, token, apply, notify])

  const persist = useCallback(async (batch: Entry[]) => {
    for (const row of batch) if (newer(row, pending.current.get(key(row)))) pending.current.set(key(row), row)
    apply(batch)
    try {
      await save(batch.length > 1 ? [...combine(batch).values()] : batch)
      for (const row of batch) if (pending.current.get(key(row)) === row) pending.current.delete(key(row))
      if (!pending.current.size) setIssue('')
      channel.current?.postMessage(batch)
      queue.current()
      return true
    } catch {
      setIssue('本机保存失败，请重试或导出备份')
      return false
    }
  }, [apply])
  const change = useCallback(({ word, mean, source }: Card, patch: Change) => {
    const entry: Entry = { word, mean, source, ...patch, at: Date.now(), uid: crypto.randomUUID?.() ?? crypto.getRandomValues(new Uint32Array(4)).join('-') }
    const last = records.current.get(normalize(word))?.get(key(entry))
    if (last) entry.at = Math.max(entry.at, last.at + 1)
    return persist([entry])
  }, [persist])
  const list = useMemo(() => [...items.values()].filter(i =>
    i.star || i.note || i.groups.length || i.ai.length || i.review), [items])
  return { ready, issue, status, change, get rows() { return [...records.current.values()].flatMap(fields => [...fields.values()]) }, list, persist, get: (word: string) => items.get(normalize(word)),
    retry: () => !ready ? restore() : pending.current.size ? persist([...pending.current.values()]) : queue.current(true) }
}
export type Study = ReturnType<typeof useStudy>

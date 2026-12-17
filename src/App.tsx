import { useEffect, useMemo, useState } from 'react'
import { BookMarked, Cloud, Compass, Layers, Settings, Waves } from 'lucide-react'
import { books, normalize, type Card } from './learning'
import { configKeys, useStudy, loadConfig } from './useStudy'
import { preference, remember } from './utils/preferences'
import { loadDictionary, formatWordMeaning } from './utils/dataLoader'
import type { WordData } from './types'
import WordAssociator, { speak } from './components/WordAssociator'
import { Library, Review, Preferences } from './components/StudyPages'
import { useInstall } from './components/PWAInstallPrompt'
import { SiteLinks, useToasts } from './components/Feedback'

const pages = ['探索', '单词本', '复习', '我的']
const icons = [Compass, BookMarked, Layers, Settings]

export default function App() {
  const [config, setConfig] = useState(loadConfig)
  const [revision, setRevision] = useState(0)
  const install = useInstall()
  const {notify, toast} = useToasts()
  const study = useStudy(config, notify)
  const [page, setPage] = useState(0)
  const [source, setSource] = useState(() => {
    const saved = Number(preference('ocean-source') ?? 3)
    return books[saved] ? saved : 3
  })
  const [dict, setDict] = useState<WordData[]>([])
  const [selected, setSelected] = useState<Card>()
  const [error, setError] = useState(false)
  const [auto, setAuto] = useState(() => preference('ocean-speech') !== 'off')
  const [tick, setTick] = useState(Date.now)
  const [attempt, setAttempt] = useState(0)
  const [generating, setGenerating] = useState('')
  const index = useMemo(() => new Map(dict.map(w => [normalize(w.word), w])), [dict])

  useEffect(() => {
    const refresh = () => setTick(Date.now())
    function changed(event: StorageEvent) {
      if (!event.key || Object.values(configKeys).includes(event.key)) {
        setConfig(loadConfig())
        setRevision(n => n+1)
      }
      if (!event.key || event.key === 'ocean-speech') setAuto(preference('ocean-speech') !== 'off')
    }
    window.addEventListener('storage', changed)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.removeEventListener('storage', changed)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [])
  useEffect(() => {
    const midnight = new Date(tick).setHours(24,0,0,0)
    const next = study.list.reduce((time, item) =>
      item.review && item.review.due > tick ? Math.min(item.review.due,time) : time, midnight)
    const timer = window.setTimeout(() => setTick(Date.now()), Math.max(0,next-Date.now()))
    return () => clearTimeout(timer)
  }, [tick,study.list])
  useEffect(() => {
    let active = true
    setError(false)
    setDict([])
    loadDictionary(source).then(words => {
      if (!active) return
      setDict(words)
      const last = preference('ocean-last-' + source)
      const pick = words.find(w => w.word === last) ?? words[Math.floor(Math.random()*words.length)]
      setSelected({ word: pick.word, mean: formatWordMeaning(pick), source })
      remember('ocean-last-' + source, pick.word)
    }).catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [source, attempt])

  const choose = (card: Card) => {
    if (card.source !== source) setDict([])
    setSelected(card)
    setSource(card.source)
    remember('ocean-last-' + card.source, card.word)
    remember('ocean-source', String(card.source))
    setPage(0)
    if (auto) speak(card.word)
  }

  // Keep the original card in this closure even if the reader moves to another page.
  async function generate(card: Card, mode: string, related: string[]) {
    if (generating) return
    setGenerating(card.word)
    const ctrl = new AbortController()
    const expiry = setTimeout(() => ctrl.abort(), 60000)
    try {
      const response = await fetch(config.url.replace(/\/+$/, '') + '/chat/completions', {
        method: 'POST', redirect: 'error', signal: ctrl.signal,
        headers: { Authorization: 'Bearer ' + config.aiKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ model: config.model, messages: [{ role: 'user', content:
          '你是英语老师，用简洁中文和英文纯文本为单词 ' + card.word + '（' + card.mean + '）提供' + mode +
          '。关联词可参考 ' + related.join(', ') + '。不超过 200 字，不确定的词源不要编造。' }] })
      })
      if (!response.ok) throw new Error()
      const text = (await response.json()).choices?.[0]?.message?.content
      if (typeof text !== 'string' || !text.trim()) throw new Error()
      const saved = await study.change(card, {kind:'ai', value: mode + ' · ' + config.model + '\n' + text.trim()})
      if (saved) notify('已保存 ' + card.word + ' 的' + mode)
    } catch { notify(card.word + ' 生成失败，请检查网络和 AI 设置') }
    finally { clearTimeout(expiry); setGenerating('') }
  }

  const due = study.list.filter(item => !item.review || item.review.due <= tick)
  return <div className="app">
    <header><div className="bar">
      <span className="brand"><Waves size={29}/>词海</span>
      <select aria-label="选择词库" value={source} onChange={event => {
        const id = Number(event.target.value)
        remember('ocean-source', String(id))
        setDict([]); setSelected(undefined); setSource(id); setPage(0)
      }}>{books.map((name,i) => <option key={name} value={i}>{name}</option>)}</select>
      <nav>{pages.map((label,i) => {
        const Icon = icons[i]
        return <button key={label} aria-current={page === i ? 'page' : undefined} onClick={() => {setPage(i); setTick(Date.now())}}>
          <Icon size={19}/>{label}{i === 2 && !!due.length && <sup>{due.length}</sup>}
        </button>
      })}</nav>
      <div className="tools">
        <button className="sync" onClick={() => setPage(3)} aria-label={study.status + '，查看同步设置'}>
          <Cloud size={17}/><span>{study.status}</span>
        </button>
        <SiteLinks repo={config.repo} notify={notify}/>
      </div>
    </div></header>
    {study.issue && <div className="alert" role="alert">{study.issue}<button onClick={study.retry}>重试</button></div>}
    {toast}
    <main key={page}>
      {page === 0 && <>
        {error && <div className="alert">词库暂不可用，已保存的单词仍能复习。<button onClick={() => setAttempt(n => n+1)}>重试</button></div>}
        {selected && (dict.length > 0 || error) ? <WordAssociator {...{study, selected, dict, index, choose, generating, generate, config}}/>
          : !error && <p className="empty">正在打开 {books[source]} 词库…</p>}
      </>}
      {page === 1 && <Library study={study} choose={choose} explore={() => setPage(0)}/>}
      {page === 2 && <Review due={due} study={study} explore={() => setPage(0)}/>}
      {page === 3 && <Preferences key={revision} {...{study, config, setConfig, auto, setAuto, notify}}>{install}</Preferences>}
    </main>
  </div>
}

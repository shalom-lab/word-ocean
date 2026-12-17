import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { BookmarkPlus, Check, ChevronRight, Search, Shuffle, Star, Volume2, X } from 'lucide-react'
import { formatWordMeaning } from '../utils/dataLoader'
import { detectRoot, ROOT_DICTIONARY } from '../utils/wordRoots'
import { getEditDistance } from '../utils/editDistance'
import { getSimilarWordsForWord } from '../utils/similarityLoader'
import { grade, levels, normalize, type Card } from '../learning'
import type { WordData } from '../types'
import type { Config, Study } from '../useStudy'
import { Modal } from './Feedback'

export function speak(text: string, lang = 'en-US') {
  if (!window.speechSynthesis) return
  speechSynthesis.cancel()
  const voice = new SpeechSynthesisUtterance(text)
  voice.lang = lang
  voice.rate = 0.9
  speechSynthesis.speak(voice)
}
export function Ratings({study, card, review = false}: {study: Study; card: Card; review?: boolean}) {
  const last = study.get(card.word)?.review
  return <div className="ratings">{levels.map(level =>
    <button key={level} disabled={!study.ready} aria-pressed={!review && last?.value === level}
      onClick={() => study.change(card, grade(level, last))}>{level}</button>
  )}</div>
}

function RootTag({name, full = false}: {name: string | null; full?: boolean}) {
  if (!name) return null
  const {color, meaning} = ROOT_DICTIONARY[name]
  return <span className="root-tag" style={{'--root':color} as CSSProperties}>
    {full ? '词根 ' + name + ' · ' + meaning : name}
  </span>
}

interface Props {
  study: Study; selected: Card; dict: WordData[]; index: Map<string, WordData>
  choose: (c: Card) => void; config: Config; generating: string
  generate: (card: Card, mode: string, related: string[]) => void
}

export default function WordAssociator({study, selected, dict, index, choose, config, generating, generate}: Props) {
  const [query, setQuery] = useState('')
  const [section, setSection] = useState('')
  const [showBooks, setShowBooks] = useState(false)
  const [compact, setCompact] = useState(() => matchMedia('(max-width: 1023px)').matches)
  useEffect(() => {
    const media = matchMedia('(max-width: 1023px)')
    const resize = () => setCompact(media.matches)
    media.addEventListener('change', resize)
    return () => media.removeEventListener('change', resize)
  }, [])
  const [semantic, setSemantic] = useState(new Map<string,number>())
  const [state, setState] = useState('加载中…')
  const [reload, setReload] = useState(0)
  const [filter, setFilter] = useState('全部')
  const pane = useRef<HTMLDivElement>(null)
  const {word, source} = selected
  const id = normalize(word)
  const info = index.get(id)
  const phrases = info?.phrases ?? []
  const root = detectRoot(id)
  const item = study.get(word)
  const canAI = !!(config.aiKey && config.url && config.model)
  const tabs = [...(compact ? ['关联词'] : []), '短语', '笔记', ...(canAI || item?.ai.length ? ['AI'] : [])]
  const active = tabs.includes(section) ? section : tabs[0]
  const results = useMemo(() => {
    const q = normalize(query)
    if (!q) return dict
    const found = dict.filter(w => normalize(w.word).includes(q) || formatWordMeaning(w).includes(q))
    const exact = index.get(q)
    return exact ? [exact, ...found.filter(w => w !== exact)] : found
  }, [dict, index, query])
  const [limit, setLimit] = useState(60)
  useEffect(() => {
    pane.current?.scrollTo(0,0)
    pane.current?.querySelectorAll('article,.relations').forEach(el => el.scrollTo(0,0))
    setSection(''); setShowBooks(false); setFilter('全部')
    setQuery(''); setLimit(60)
  }, [word, source])
  useEffect(() => {
    const ctrl = new AbortController()
    setSemantic(new Map()); setState('加载中…')
    getSimilarWordsForWord(id, ctrl.signal).then(words => {
      if (ctrl.signal.aborted) return
      const scores = new Map<string,number>()
      for (const entry of words) {
        const other = normalize(entry.word)
        if (other !== id && index.has(other)) scores.set(other,entry.similarity)
        if (scores.size === 10) break
      }
      setSemantic(scores)
      setState('')
    }).catch(() => { if (!ctrl.signal.aborted) setState('重试语义关联') })
    return () => ctrl.abort()
  }, [id, index, reload])
  const roots = useMemo(() => dict.map(w => detectRoot(w.word)), [dict])
  const groups = useMemo(() => {
    const same: string[] = [], close: string[] = []
    dict.forEach((w,i) => {
      const other = normalize(w.word)
      if (other === id) return
      if (root && root === roots[i]) same.push(other)
      if (close.length < 8 && other.length > 3 && Math.abs(other.length-id.length) <= 1 &&
        getEditDistance(id,other) <= 2) close.push(other)
    })
    return { '语义': [...semantic.keys()], '拼写': close, '词根': same }
  }, [dict, id, root, roots, semantic])
  function pick(w: WordData) {
    setQuery('')
    choose({ word:w.word, mean:formatWordMeaning(w), source })
  }
  const related = [...new Set(Object.values(groups).flat())]
  return <div className="workspace">
    <aside className={query ? 'searching' : ''}>
      <div className="searchbar">
        <label className="search"><Search size={18}/>
          <input placeholder="搜索单词或中文" value={query} onChange={e => {setQuery(e.target.value); setLimit(60)}}
            onKeyDown={e => { if (e.key === 'Enter' && !e.nativeEvent.isComposing && results.length) pick(results[0]) }}/>
          {query && <button aria-label="清空" onClick={() => setQuery('')}><X size={16}/></button>}
        </label>
        <button className="icon" title="随机单词" disabled={!dict.length}
          onClick={() => pick(dict[Math.floor(Math.random()*dict.length)])}><Shuffle size={20}/></button>
      </div>
      <div className="results" key={query}>
        <small>{query ? '搜索结果' : '词库'} · {results.length.toLocaleString()} 词</small>
        {results.slice(0,limit).map((w,i) => <button key={i} className="wordrow" aria-current={w.word === word}
          onClick={() => pick(w)}><strong>{w.word}</strong><RootTag name={detectRoot(w.word)}/><span className="gloss">{formatWordMeaning(w)}</span></button>)}
        {results.length > limit && <button onClick={() => setLimit(limit+60)}>加载更多</button>}
      </div>
    </aside>
    <div className="reading" ref={pane}>
      <article>
        <div className="heading">
          <h1 lang="en">{word}</h1>
          <button className="icon star" aria-label={item?.star ? '取消收藏' : '收藏'} aria-pressed={!!item?.star}
            disabled={!study.ready} onClick={() => study.change(selected, {kind:'star',value:!item?.star})}>
            <Star size={24} fill={item?.star ? 'currentColor' : 'none'}/></button>
        </div>
        <div className="sounds">
          <button onClick={() => speak(word)}><Volume2 size={17}/>美音</button>
          <button onClick={() => speak(word,'en-GB')}><Volume2 size={17}/>英音</button>
          <RootTag name={root} full/>
        </div>
        <div className="definition">
          {info?.translations.length ? info.translations.map((t,i) => <p key={i}><em>{t.type}</em>{t.translation}</p>) : selected.mean}
        </div>
        <Ratings study={study} card={selected}/>
        <div className="actions">
          <button aria-haspopup="dialog" disabled={!study.ready} onClick={() => setShowBooks(true)}>
            <BookmarkPlus size={17}/>{item?.groups.length ? '单词本 · ' + item.groups.length : '加入单词本'}
          </button>
          {item?.review && <small>下次复习 {new Date(item.review.due).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'})}</small>}
        </div>
        {showBooks && <BookPicker study={study} card={selected} close={() => setShowBooks(false)}/>}
        <div className="tabs">{tabs.map(t => <button key={t} aria-pressed={active === t} onClick={() => setSection(t)}>{t}</button>)}</div>
        {active === '短语' && <div className="phrases">
          {!phrases.length && <small>本词库暂无短语</small>}
          {phrases.map((p,i) =>
            <button key={i} onClick={() => speak(p.phrase)}><span><b>{p.phrase}</b><br/>{p.translation}</span><Volume2 size={16}/></button>)}
        </div>}
        {active === '笔记' && <textarea disabled={!study.ready} placeholder="写下例句或容易混淆的用法，自动保存" rows={6}
          value={item?.note ?? ''} onChange={e => study.change(selected,{kind:'note', value:e.target.value})}/>}
        {active === 'AI' && <div className="ai">
          {canAI && <><small>仅在点击后发送当前词、释义和关联词。每次结果都会保存。</small>
            <div className="chips">{['联想助记','易混词辨析','双语例句','语境填空与答案'].map(mode =>
              <button disabled={!!generating || !study.ready} key={mode}
                onClick={() => generate(selected,mode,related.slice(0,6))}>{mode}</button>)}</div></>}
          {generating && <p>正在为 {generating} 生成内容…</p>}
          {item?.ai.map(e => <section key={e.uid}><small>{new Date(e.at).toLocaleString()}</small><p>{e.value}</p></section>)}
        </div>}
      </article>
      {(!compact || active === '关联词') && <section className="relations" aria-label="关联词">
        {!compact && <h2>关联词 <small>{related.length}</small></h2>}
        <div className="chips">{['全部', ...Object.keys(groups)].map(t =>
          <button key={t} data-kind={t} aria-pressed={filter === t} onClick={() => setFilter(t)}>{t}</button>)}</div>
        {state && (filter === '全部' || filter === '语义') && <button disabled={!state.includes('重试')} onClick={() => setReload(reload+1)}>{state}</button>}
        {Object.entries(groups).filter(([t]) => filter === '全部' || filter === t).map(([t, ids]) =>
          <div key={t} data-kind={t}>{!!ids.length && <h3>{t}关联 <small>{ids.length}</small></h3>}
            {!ids.length && filter === t && !state && <small>当前词库暂无此类关联</small>}
            {ids.map(k => {
              const w = index.get(k)!
              const score = t === '语义' ? semantic.get(k) : undefined
              return <button key={k} className="relation" onClick={() => pick(w)}>
                <span className="relation-text">
                  <span className="relation-title"><b>{w.word}</b><RootTag name={detectRoot(k)}/>
                    {score !== undefined && <span className="score">相似度 {(score * 100).toFixed(1)}%</span>}
                  </span>{formatWordMeaning(w)}
                </span><ChevronRight size={16}/></button>
            })}
          </div>)}
        {!related.length && !state && filter === '全部' && <small>当前词库暂无关联</small>}
      </section>}
    </div>
  </div>
}

function BookPicker({study, card, close}: {study: Study; card: Card; close: () => void}) {
  const [custom, setCustom] = useState('')
  // Keep empty books selectable until the picker closes, so the last removal can be undone.
  const [known, setKnown] = useState(() => study.list.flatMap(i => i.groups))
  const groups = study.get(card.word)?.groups ?? []
  const names = new Set([...known, ...study.list.flatMap(i => i.groups)])
  const name = custom.trim()
  return <Modal title={'选择单词本 · ' + card.word} close={close}>
    <form onSubmit={event => {
      event.preventDefault()
      if (!name || groups.includes(name)) return
      study.change(card,{kind:'book',name,value:true})
      setKnown([...names, name])
      setCustom('')
    }}>
      <input placeholder="新单词本名称" aria-label="新单词本名称" maxLength={40} value={custom} onChange={e => setCustom(e.target.value)}/>
      <button className="primary" disabled={!name || groups.includes(name)}>{names.has(name) ? '加入' : '新建并加入'}</button>
    </form>
    <div className="book-list">{[...names].map(book => {
      const included = groups.includes(book)
      return <button key={book} aria-pressed={included} onClick={() =>
        study.change(card,{kind:'book',name:book,value:!included})}>
        {book}{included && <Check size={18}/>}
      </button>
    })}</div>
    <div className="modal-actions"><button className="primary" onClick={close}>完成</button></div>
  </Modal>
}

import { useState } from 'react'
import { ChevronRight, Download, Star, Upload, Volume2 } from 'lucide-react'
import { books, levels, normalize, pack, unpack, type Card, type Item } from '../learning'
import { configKeys, loadConfig, type Config, type Study } from '../useStudy'
import { remember } from '../utils/preferences'
import { validRepo } from '../github'
import { Ratings, speak } from './WordAssociator'
import { Modal } from './Feedback'

type Props = { study: Study; explore: () => void }
export function Library({study, choose, explore}: Props & {choose: (card: Card) => void}) {
  const [filter,setFilter] = useState('全部')
  const [q,setQ] = useState('')
  const [limit,setLimit] = useState(60)
  const names = new Set(study.list.flatMap(i => i.groups))
  const filters = ['全部','收藏',...levels, '笔记','AI', ...[...names].map(n => '本 · ' + n)]
  const result = study.list.filter(i => (filter === '全部' || (filter === '收藏' && i.star) ||
    i.review?.value === filter || (filter === '笔记' && i.note) || (filter === 'AI' && i.ai.length) ||
    i.groups.some(g => '本 · ' + g === filter)) && normalize([i.word,i.mean,i.note].join(' ')).includes(normalize(q)))
  result.sort((a,b) => b.at-a.at)
  return <div className="sheet">
    <h2>我的单词本 <small>{study.list.length} 词</small></h2>
    <input placeholder="搜索单词、释义或笔记" value={q} onChange={e => setQ(e.target.value)}/>
    <div className="chips">{filters.map(f => <button aria-pressed={filter === f} key={f} onClick={() => {setFilter(f);setLimit(60)}}>{f}</button>)}</div>
    {result.slice(0,limit).map(i => <button className="relation" key={i.word} onClick={() => choose(i)}>
      <span><b>{i.word} {i.star && <Star size={15} fill="#f8c871"/>}</b>{i.mean}
        <small>{[books[i.source],i.review?.value,...i.groups,i.ai.length ? 'AI × ' + i.ai.length : ''].filter(Boolean).join(' · ')}</small>
      </span><ChevronRight size={18}/></button>)}
    {result.length > limit && <button onClick={() => setLimit(limit+60)}>加载更多</button>}
    {!result.length && <div className="empty">{study.list.length ? '没有匹配的记录' : '收藏、标记或写下笔记，单词就会出现在这里。'}
      <button className="primary" onClick={explore}>去探索</button></div>}
  </div>
}

export function Review({study, due, explore}: Props & {due: Item[]}) {
  const [shown, setShown] = useState('')
  const current = due.reduce<Item | undefined>((first,item) =>
    !first || (item.review?.due ?? item.at) < (first.review?.due ?? first.at) ? item : first, undefined)
  const question = current && JSON.stringify([current.word,current.review?.uid])
  const today = new Date().toDateString()
  const reviewed = study.rows.filter(e => e.kind === 'review' && new Date(e.at).toDateString() === today)
  return <div className="sheet">
    <h2>今日复习</h2>
    <div className="stats"><span>待复习 <b>{due.length}</b> 词</span><span>今日已练 <b>{reviewed.length}</b> 次</span><span>已掌握 <b>{study.list.filter(i => i.review?.value === '掌握').length}</b> 词</span></div>
    {current ? <section className="flash">
      <h1>{current.word}</h1><button onClick={() => speak(current.word)}><Volume2 size={20}/>朗读</button>
      {shown === question ? <>
        <p>{current.mean}</p>{current.note && <p>{current.note}</p>}
        <Ratings study={study} card={current} review/>
        <small>陌生 10 分钟后，模糊 1 天后，认识 3 天后，掌握 7 至 30 天后再复习。</small>
      </> : <button className="primary" onClick={() => setShown(question!)}>显示释义</button>}
    </section> : <div className="empty">暂时没有待复习的单词。<button className="primary" onClick={explore}>继续探索</button></div>}
  </div>
}

interface SettingsProps {
  children: React.ReactNode
  notify: (message: string) => void
  study: Study; config: Config; setConfig: (config: Config) => void
  auto: boolean; setAuto: (on: boolean) => void
}
export function Preferences({ study, config, setConfig, auto, setAuto, children, notify }: SettingsProps) {
  const [repo, setRepo] = useState(config.repo || 'shalom-lab/word-ocean')
  const [token, setToken] = useState('')
  const [aiKey, setKey] = useState('')
  const [url, setUrl] = useState(config.url)
  const [model, setModel] = useState(config.model)
  const [action, ask] = useState<{label: string; detail: string; accept: () => void}>()
  function update(patch: Partial<Config>) {
    try {
      // Never leave an old credential paired with a newly saved destination.
      const secret = 'token' in patch ? 'token' : 'aiKey'
      localStorage.removeItem(configKeys[secret])
      for (const k of Object.keys(patch) as (keyof Config)[]) {
        if (k === secret) continue
        const v = patch[k]
        if (v) localStorage.setItem(configKeys[k], v)
        else localStorage.removeItem(configKeys[k])
      }
      if (patch[secret]) localStorage.setItem(configKeys[secret], patch[secret])
      setConfig(loadConfig())
      notify('已更新本机设置')
    } catch { setConfig(loadConfig()); notify('设置保存失败，请检查浏览器存储权限') }
  }
  function connect() {
    if (!validRepo(repo.trim()) || !(token.trim() || config.token)) return notify('请填写仓库名和 Token')
    ask({label:'开启同步', detail:'本机全部学习记录、笔记和 AI 内容会与 ' + repo.trim() +
      ' 合并。公开仓库的提交历史对所有人可见，断开同步不会清除历史。', accept: () => {
      update({repo:repo.trim(), token:token.trim() || config.token})
      setToken('')
    }})
  }
  function saveAI() {
    try {
      const api = new URL(url.trim())
      if (api.protocol !== 'https:' || api.username || api.password || api.search || api.hash) throw new Error()
      if (!model.trim() || !(aiKey.trim() || config.aiKey)) throw new Error()
      if (config.url && api.origin !== new URL(config.url).origin && !aiKey.trim())
        return notify('服务地址变更，请重新输入对应密钥')
      update({url:api.href, model:model.trim(), aiKey:aiKey.trim() || config.aiKey})
      setKey('')
    } catch { notify('请填写 HTTPS 接口地址、模型和密钥') }
  }
  return <div className="sheet settings">
    <h2>我的学习</h2>
    <div className="stats"><span>共积累 <b>{study.list.length}</b> 词</span><span>收藏 <b>{study.list.filter(i => i.star).length}</b> 词</span><span>练习 <b>{study.rows.filter(e => e.kind === 'review').length}</b> 次</span></div>
    <label className="toggle-row">
      <Volume2 size={20} aria-hidden="true"/><span>选词自动朗读美音</span>
      <input type="checkbox" role="switch" checked={auto} onChange={e => {setAuto(e.target.checked);remember('ocean-speech',e.target.checked?'on':'off')}}/>
    </label>
    {children}
    {action && <Modal title={action.label} close={() => ask(undefined)}>
      <p>{action.detail}</p>
      <div className="modal-actions">
        <button onClick={() => ask(undefined)}>取消</button>
        <button className="primary" onClick={() => { ask(undefined); action.accept() }}>确认{action.label}</button>
      </div>
    </Modal>}
    <section>
      <h3>GitHub 同步 · {config.token ? '已保存' : '未设置'}</h3>
      <p>当前状态 {study.status}</p>
      <p>使用仅授权目标仓库、具有 Contents 读写权限的细粒度 Token。密钥保存在此浏览器，同源页面可读取，请仅在可信设备和站点设置。</p>
      <p className="warning">默认仓库公开。笔记、AI 内容和复习记录将公开保留在 word-ocean-data 分支的提交历史中。</p>
      <label>仓库<input value={repo} onChange={e => setRepo(e.target.value)} placeholder="owner/name"/></label>
      <label>GitHub Token<input type="password" autoComplete="off" placeholder={config.token ? '已保存，留空沿用' : '未设置'} value={token} onChange={e => setToken(e.target.value)}/></label>
      <div className="actions"><button className="primary" onClick={connect}>保存并同步</button>
        {config.token && <><button onClick={study.retry}>立即同步</button>
          <button onClick={() => ask({label:'断开同步', detail:'清除本机 GitHub 配置，保留本机和仓库中的学习记录。',
            accept: () => {update({repo:'',token:''});setToken('');setRepo('')}})}>断开同步</button></>}</div>
    </section>
    <section>
      <h3>AI 学习助手 · {config.aiKey ? '已保存' : '未设置'}</h3>
      <p>使用支持浏览器跨域的 OpenAI 兼容服务。密钥保存在本机，点击生成时直连指定服务，可能产生费用。</p>
      <label>接口地址<input placeholder="https://…/v1" value={url} onChange={e => setUrl(e.target.value)}/></label>
      <label>模型<input placeholder="模型名称" value={model} onChange={e => setModel(e.target.value)}/></label>
      <label>API Key<input type="password" autoComplete="off" placeholder={config.aiKey ? '已保存，留空沿用' : '未设置'} value={aiKey} onChange={e => setKey(e.target.value)}/></label>
      <div className="actions"><button className="primary" onClick={saveAI}>保存 AI 配置</button>
        {config.aiKey && <button onClick={() => ask({label:'清除 AI 配置', detail:'移除本机密钥和模型设置，保留已生成的内容。', accept: () => {
          update({aiKey:'',url:'',model:''});setKey('');setUrl('');setModel('')
        }})}>清除 AI 配置</button>}</div>
    </section>
    <section>
      <h3>数据备份</h3><p>备份包含学习数据，不含密钥。导入将与当前记录合并，已开启同步时也会上传至 GitHub。</p>
      <div className="actions"><button disabled={!study.ready} onClick={() => {
        const a = document.createElement('a')
        a.href = URL.createObjectURL(new Blob([pack(study.rows)],{type:'application/json'}))
        a.download = 'word-ocean-' + Date.now() + '.json'; a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 5000)
      }}><Download size={17}/>导出 JSON</button>
      <label className="import"><Upload size={17}/>导入备份<input type="file" accept=".json" disabled={!study.ready} onChange={async e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        try {
          const rows = unpack(await file.text())
          ask({label:'合并备份',detail:'将合并 ' + rows.length + ' 条记录。' + (config.token ? '合并后会同步至 GitHub。':''),
            accept: async () => notify(await study.persist(rows) ? '已合并备份' : '保存失败')})
        } catch {notify('备份格式不正确，未导入')}
      }}/></label></div>
      <a href="https://github.com/shalom-lab/word-ocean" rel="noreferrer" target="_blank">查看 GitHub 项目</a>
    </section>
  </div>
}

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { Copy, Github, Share2, X } from 'lucide-react'
import { validRepo } from '../github'

export function Modal({title, close, children}: {title: string; close: () => void; children: ReactNode}) {
  const ref = useRef<HTMLDialogElement>(null)
  const label = useId()
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby={label} onCancel={close}
    onClick={e => { if (e.target === e.currentTarget) close() }}>
    <div className="modal-body">
      <div className="heading">
        <h2 id={label}>{title}</h2>
        <button aria-label="关闭" onClick={close}><X size={19}/></button>
      </div>
      {children}
    </div>
  </dialog>
}

export function useToasts() {
  const [messages, setMessages] = useState<string[]>([])
  const notify = useCallback((message: string) => {
    setMessages(queue => queue.includes(message) ? queue : [...queue, message])
  }, [])
  const current = messages[0]
  useEffect(() => {
    if (!current) return
    const timer = window.setTimeout(() => setMessages(queue => queue.slice(1)), 2800)
    return () => clearTimeout(timer)
  }, [current])
  return { notify, toast: <div role="status" className="toast">{current}</div> }
}

export function SiteLinks({repo, notify}: {repo: string; notify: (message: string) => void}) {
  const [sharing, setSharing] = useState(false)
  const [copyFailed, setCopyFailed] = useState(false)
  const url = new URL(import.meta.env.BASE_URL, location.origin).href
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      setSharing(false)
      notify('已复制词海链接')
    } catch { setCopyFailed(true) }
  }
  return <>
    {validRepo(repo) && <a className="tool" href={'https://github.com/' + repo} target="_blank" rel="noreferrer"
      aria-label="学习数据仓库" title="学习数据仓库"><Github size={19}/></a>}
    <button className="tool" title="分享词海" aria-label="分享词海" aria-haspopup="dialog"
      onClick={() => { setSharing(true); setCopyFailed(false) }}><Share2 size={18}/></button>
    {sharing && <Modal title="分享词海" close={() => setSharing(false)}>
      <div className="share-links">
        <button onClick={copy}><Copy size={16}/>复制链接</button>
        <a target="_blank" rel="noreferrer" href={'https://service.weibo.com/share/share.php?title=词海&url=' + encodeURIComponent(url)}>微博</a>
        <a target="_blank" rel="noreferrer" href={'https://twitter.com/intent/tweet?text=词海&url=' + encodeURIComponent(url)}>X</a>
      </div>
      {copyFailed && <input aria-label="词海链接" readOnly value={url} onFocus={e => e.target.select()}/>}
    </Modal>}
  </>
}

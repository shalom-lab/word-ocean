import { useEffect, useState } from 'react'
import { Download } from 'lucide-react'

interface InstallEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// Keep listening while exploring, but show the control only on the settings page.
export function useInstall() {
  const [offer, setOffer] = useState<InstallEvent>()
  const [installed, setInstalled] = useState(() => matchMedia('(display-mode: standalone)').matches)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    function available(event: Event) {
      event.preventDefault()
      setOffer(event as InstallEvent)
      setFailed(false)
    }
    const done = () => setInstalled(true)
    window.addEventListener('beforeinstallprompt', available)
    window.addEventListener('appinstalled', done)
    return () => {
      window.removeEventListener('beforeinstallprompt', available)
      window.removeEventListener('appinstalled', done)
    }
  }, [])
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  if (installed || (!ios && !offer && !failed)) return null
  async function install() {
    if (!offer) return
    setOffer(undefined)
    try {
      await offer.prompt()
      if ((await offer.userChoice).outcome === 'accepted') setInstalled(true)
    } catch { setFailed(true) }
  }
  return <section>
    <h3>安装词海</h3>
    {offer ? <button className="primary" onClick={install}><Download size={17}/>添加到主屏幕</button>
      : <p>{ios ? '用 Safari 打开词海，点分享，选择「添加到主屏幕」，再点「添加」。' : '请在浏览器菜单中选择安装应用。'}</p>}
  </section>
}

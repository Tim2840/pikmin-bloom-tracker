import { MutableRefObject, useEffect, useRef, useState } from 'react'
import PikIcon from './PikIcon'
import { lockScroll } from '../lib/scrollLock'
import { useSettingsStore } from '../stores/useSettingsStore'
import { isUpdateFinished, nextProgress } from '../lib/updateProgress'
import { needsRefresh } from '../lib/swLogic'

// 瀏覽器只在開啟頁面時才檢查新版；常駐在桌面的 App 可能很久不會檢查，所以每小時、以及切回 App 時主動檢查一次
const CHECK_INTERVAL_MS = 60 * 60 * 1000
const TICK_MS = 50
const RELOAD_DELAY_MS = 400 // 讓使用者看到 100%

// 更新進度畫面：蓋住整個畫面、擋住操作（更新中不能再點），進度到 100% 後重新載入
function UpdatingOverlay({ controlled, activate }: { controlled: MutableRefObject<boolean>; activate: () => void }) {
  const effects = useSettingsStore(s => s.settings.effects)
  const [progress, setProgress] = useState(0)
  const activateRef = useRef(activate)
  activateRef.current = activate

  useEffect(() => {
    const unlock = lockScroll()
    const startedAt = Date.now()
    let current = 0
    let reloadTimer: ReturnType<typeof setTimeout> | undefined
    activateRef.current()
    const tick = setInterval(() => {
      current = nextProgress(current, isUpdateFinished(controlled.current, Date.now() - startedAt))
      setProgress(current)
      if (current >= 100 && reloadTimer === undefined) {
        reloadTimer = setTimeout(() => window.location.reload(), RELOAD_DELAY_MS)
      }
    }, TICK_MS)
    return () => { clearInterval(tick); clearTimeout(reloadTimer); unlock() }
  }, [controlled])

  const pct = Math.floor(progress)
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="更新中"
      className="fixed inset-0 z-[70] bg-stone-900/50 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="bg-white rounded-3xl w-full max-w-xs p-6 shadow-xl text-center">
        <PikIcon name="mushroom" mood="happy" className={`w-20 h-20 ${effects ? 'fx-bob' : ''}`} />
        <p className="text-xl font-black text-stone-800 mt-2">更新中</p>
        <p className="text-4xl font-black text-lime-700 tabular-nums mt-1">{pct}%</p>
        <div
          role="progressbar"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct}
          className="mt-4 h-4 rounded-full bg-stone-200 overflow-hidden"
        >
          <div className="h-full rounded-full bg-lime-600" style={{ width: `${progress}%`, transition: 'width 80ms linear' }} />
        </div>
      </div>
    </div>
  )
}

// Service Worker 與頁面之間的訊息（見 src/sw.ts）
type SwMessage =
  | { type: 'STATE'; approved: string | null; latest: string }
  | { type: 'APPROVED'; approved: string }

// 偵測到新版時，在畫面下方出現一條提示；按「更新」才開始更新。
// 新版在背景下載好之後不會自己上場：不管把 App 關掉重開幾次，沒按「更新」都還是舊版。
export default function UpdatePrompt() {
  const [updating, setUpdating] = useState(false)
  const [latest, setLatest] = useState<string | null>(null)
  const myVersion = useRef<string | null>(null) // 這個頁面載入時跑的版本（當時的「已核准版本」）
  const controlled = useRef(false) // 已核准最新版（Service Worker 回報）

  useEffect(() => {
    if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return
    const sw = navigator.serviceWorker
    const ask = () => sw.controller?.postMessage({ type: 'GET_STATE' })
    const onMessage = (e: MessageEvent<SwMessage>) => {
      const msg = e.data
      if (msg?.type === 'STATE') {
        if (myVersion.current === null) myVersion.current = msg.approved
        setLatest(msg.latest)
      } else if (msg?.type === 'APPROVED') {
        controlled.current = true
      }
    }
    sw.addEventListener('message', onMessage)
    sw.addEventListener('controllerchange', ask)

    let timer: ReturnType<typeof setInterval> | undefined
    const onVisible = () => { if (document.visibilityState === 'visible') check() }
    let registration: ServiceWorkerRegistration | undefined
    const check = () => { registration?.update().catch(() => { /* 離線時略過 */ }) }

    sw.register(`${import.meta.env.BASE_URL}sw.js`, { scope: import.meta.env.BASE_URL })
      .then(reg => {
        registration = reg
        timer = setInterval(check, CHECK_INTERVAL_MS)
        document.addEventListener('visibilitychange', onVisible)
      })
      .catch(() => { /* 註冊失敗就維持原狀，不影響使用 */ })
    void sw.ready.then(ask)

    return () => {
      sw.removeEventListener('message', onMessage)
      sw.removeEventListener('controllerchange', ask)
      document.removeEventListener('visibilitychange', onVisible)
      clearInterval(timer)
    }
  }, [])

  // 按下「更新」：請 Service Worker 改提供最新版，完成後由進度畫面重新載入
  const approve = () => {
    const worker = navigator.serviceWorker?.controller
    if (worker) worker.postMessage({ type: 'APPROVE_LATEST' })
    else controlled.current = true // 沒有可溝通的 Service Worker：直接重新載入
  }

  if (updating) return <UpdatingOverlay controlled={controlled} activate={approve} />
  if (!needsRefresh(myVersion.current, latest)) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-x-0 mx-auto bottom-24 md:bottom-6 z-40 flex items-center gap-3 w-max max-w-[calc(100vw-2rem)] pl-4 pr-2 py-2 rounded-full bg-white border-2 border-lime-600 shadow-xl animate-scale-up"
    >
      <PikIcon name="mushroom" mood="happy" className="w-9 h-9" />
      <span className="text-lg font-black text-stone-800 whitespace-nowrap">有新版本</span>
      <button
        onClick={() => setUpdating(true)}
        className="accessible-target shrink-0 whitespace-nowrap px-5 rounded-full bg-lime-600 hover:bg-lime-700 active:scale-95 text-white text-lg font-extrabold transition-all"
      >
        更新
      </button>
    </div>
  )
}

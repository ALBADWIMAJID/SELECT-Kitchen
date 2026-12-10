import type { PwaCommand, PwaStatusMessage } from './protocol.ts'

declare const __SELECT_APP_VERSION__: string

type InstallPrompt = Event & {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}
type Availability = 'available' | 'development' | 'unsupported'
type StorageAccess = 'granted' | 'denied' | 'checking'
export interface PwaViewState {
  availability: Availability
  appVersion: string
  phase: PwaStatusMessage['state'] | 'UPDATE_AVAILABLE'
  ready: boolean
  online: boolean
  download: PwaStatusMessage | undefined
  updatedAt: string | null
  reason: PwaStatusMessage['reason']
  retry: boolean
  updateFailed: boolean
  activating: boolean
  installed: boolean
  installable: boolean
  persistence: StorageAccess | undefined
  canPersist: boolean
}

function isStatus(value: unknown): value is PwaStatusMessage {
  if (!value || typeof value !== 'object' || !('type' in value)) return false
  const status = value as PwaStatusMessage
  return (
    status.type === 'SELECT_STATUS' &&
    ['READY', 'NOT_READY', 'FAILED', 'DOWNLOADING'].includes(status.state) &&
    Number.isInteger(status.total) &&
    Number.isInteger(status.completed) &&
    status.completed >= 0 &&
    status.completed <= status.total &&
    typeof status.version === 'string' &&
    typeof status.appVersion === 'string'
  )
}

function request(
  worker: ServiceWorker,
  type: PwaCommand['type'],
  timeout = 12000,
): Promise<PwaStatusMessage> {
  return new Promise((resolve, reject) => {
    const channel = new MessageChannel()
    const close = () => {
      window.clearTimeout(timer)
      channel.port1.close()
    }
    const timer = window.setTimeout(() => {
      close()
      reject(new Error('Service worker status timed out'))
    }, timeout)
    channel.port1.onmessage = ({ data }: MessageEvent<unknown>) => {
      close()
      if (isStatus(data)) resolve(data)
      else reject(new Error('Unexpected service worker status'))
    }
    try {
      worker.postMessage({ type } satisfies PwaCommand, [channel.port2])
    } catch (error) {
      close()
      channel.port2.close()
      reject(error)
    }
  })
}

export function createPwaClient() {
  const availability: Availability = import.meta.env.DEV
    ? 'development'
    : isSecureContext && 'serviceWorker' in navigator && navigator.serviceWorker
      ? 'available'
      : 'unsupported'
  const container = availability === 'available' ? navigator.serviceWorker : undefined
  const scope = new URL(import.meta.env.BASE_URL, document.baseURI)
  const script = new URL('sw.js', scope)
  const standalone = matchMedia('(display-mode: standalone)')
  const storage = navigator.storage
  const subscribers = new Set<(state: PwaViewState) => void>()
  const observed = new WeakSet<ServiceWorker>()
  const statuses = new WeakMap<ServiceWorker, PwaStatusMessage>()
  const checks = new WeakSet<ServiceWorker>()
  const appVersion = __SELECT_APP_VERSION__

  let registration: ServiceWorkerRegistration | undefined
  let controller = scopedController()
  let installPrompt: InstallPrompt | undefined
  let installObserved = false
  let registerFailed = false
  let updateFailed = false
  let retrying = false
  let probing = false
  let reloadAvailable = false
  let activation: ServiceWorker | undefined
  let persistence: StorageAccess | undefined
  let freeBytes: number | undefined
  let lastFailure: PwaStatusMessage['reason']

  function installed() {
    return (
      standalone.matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true ||
      installObserved
    )
  }
  function scopedController() {
    const current = container?.controller
    return current?.scriptURL === script.href ? current : undefined
  }
  function activeWorker() {
    return scopedController() ?? registration?.active ?? undefined
  }
  function activeStatus() {
    const worker = activeWorker()
    return worker && statuses.get(worker)
  }
  function state(): PwaViewState {
    const active = activeStatus()
    const installing = registration?.installing
    const waiting = registration?.waiting
    const pending = statuses.get(waiting ?? installing ?? activeWorker()!)
    const ready = active?.state === 'READY' && Boolean(scopedController())
    const updateAvailable = ready && (reloadAvailable || (!!waiting && pending?.state === 'READY'))
    const failed =
      registerFailed || active?.state === 'FAILED' || (!ready && pending?.state === 'FAILED')
    const download = pending?.state === 'DOWNLOADING' ? pending : undefined
    const online = navigator.onLine
    const phase = updateAvailable
      ? 'UPDATE_AVAILABLE'
      : ready
        ? 'READY'
        : download || retrying || installing
          ? 'DOWNLOADING'
          : failed
            ? 'FAILED'
            : 'NOT_READY'

    return {
      availability,
      appVersion,
      phase,
      ready,
      online,
      download,
      updatedAt: active?.updatedAt ?? null,
      reason:
        active?.reason ??
        pending?.reason ??
        lastFailure ??
        (failed && freeBytes === 0 ? 'quota' : undefined),
      retry: Boolean(
        container &&
          !retrying &&
          !activation &&
          (failed || updateFailed || active?.state === 'NOT_READY'),
      ),
      updateFailed: updateFailed && ready,
      activating: Boolean(activation),
      installed: installed(),
      installable: Boolean(installPrompt && !installed()),
      persistence,
      canPersist: Boolean(storage?.persist),
    }
  }
  function publish() {
    const current = state()
    for (const subscriber of subscribers) subscriber(current)
  }
  function accept(worker: ServiceWorker, message: PwaStatusMessage) {
    statuses.set(worker, message)
    if (message.state === 'FAILED') lastFailure = message.reason
    if (worker === registration?.waiting) updateFailed = message.state === 'FAILED'
    if (worker === activeWorker() && message.state === 'READY') registerFailed = false
    publish()
  }
  async function check(worker: ServiceWorker) {
    if (checks.has(worker) || worker.state === 'redundant') return
    checks.add(worker)
    try {
      accept(worker, await request(worker, 'SELECT_CHECK'))
    } catch {
      if (worker === activeWorker()) statuses.delete(worker)
      publish()
    } finally {
      checks.delete(worker)
    }
  }
  function observe(worker: ServiceWorker | null | undefined) {
    if (!worker || observed.has(worker)) return
    observed.add(worker)
    worker.addEventListener('statechange', () => {
      if (worker.state === 'redundant' && worker !== controller && !registration?.waiting) {
        if (activeWorker()) updateFailed = true
        else registerFailed = true
      }
      refresh()
    })
  }
  function refresh() {
    const workers = new Set([
      activeWorker(),
      registration?.installing ?? undefined,
      registration?.waiting ?? undefined,
    ])
    for (const worker of workers) {
      if (worker) {
        observe(worker)
        void check(worker)
      }
    }
    publish()
  }
  async function connect(retry = false) {
    if (!container) return
    const found = await container.getRegistration(scope.href)
    const existing = found?.scope === scope.href ? found : undefined
    const reg =
      existing ??
      (await container.register(script, {
        scope: scope.pathname,
        updateViaCache: 'none',
      }))
    if (registration !== reg) {
      registration = reg
      reg.addEventListener('updatefound', refresh)
    }
    if (retry && existing && !reg.installing) await reg.update()
    if (!reg.installing && !reg.waiting && !reg.active) registerFailed = true
    refresh()
  }
  async function probeUpdate() {
    if (
      !registration?.active ||
      registration.waiting ||
      registration.installing ||
      probing ||
      !navigator.onLine
    )
      return
    probing = true
    try {
      await registration.update()
    } catch {
      // The installed release remains available on an unreachable network.
    } finally {
      probing = false
    }
  }
  async function retry() {
    if (!state().retry) return
    retrying = true
    updateFailed = false
    registerFailed = false
    lastFailure = undefined
    publish()
    try {
      const active = activeWorker()
      const waiting = registration?.waiting
      if (active && activeStatus()?.state !== 'READY') {
        accept(active, await request(active, 'SELECT_RETRY', 120000))
      } else if (waiting) {
        accept(waiting, await request(waiting, 'SELECT_RETRY', 120000))
      } else {
        await connect(true)
      }
    } catch {
      if (activeStatus()?.state === 'READY') updateFailed = true
      else registerFailed = true
    } finally {
      retrying = false
      refresh()
    }
  }
  async function activate() {
    if (state().phase !== 'UPDATE_AVAILABLE' || activation) return
    if (reloadAvailable) {
      location.reload()
      return
    }
    const waiting = registration?.waiting
    if (!waiting) return
    activation = waiting
    publish()
    try {
      const result = await request(waiting, 'SELECT_ACTIVATE')
      if (result.state !== 'READY') throw Error('Update verification failed')
      window.setTimeout(() => {
        if (activation !== waiting) return
        activation = undefined
        updateFailed = true
        refresh()
      }, 12000)
    } catch {
      activation = undefined
      updateFailed = true
      refresh()
    }
  }
  async function install() {
    const prompt = installPrompt
    if (!prompt || installed()) return
    installPrompt = undefined
    publish()
    try {
      await prompt.prompt()
      await prompt.userChoice
    } catch {
      // The manual instructions remain available.
    }
  }
  async function inspectStorage() {
    const [persisted, estimate] = await Promise.allSettled([
      storage?.persisted?.(),
      storage?.estimate?.(),
    ])
    if (persisted.status === 'fulfilled' && persisted.value) persistence = 'granted'
    if (estimate.status === 'fulfilled') {
      const { usage, quota } = estimate.value ?? {}
      if (usage !== undefined && quota !== undefined) freeBytes = Math.max(0, quota - usage)
    }
    publish()
  }
  async function persist() {
    if (!storage?.persist || persistence) return
    persistence = 'checking'
    publish()
    try {
      persistence = (await storage.persist()) ? 'granted' : 'denied'
    } catch {
      persistence = 'denied'
    }
    publish()
  }
  function start() {
    if (!container) return
    window.addEventListener('beforeinstallprompt', (event) => {
      if (installed()) return
      const prompt = event as InstallPrompt
      if (typeof prompt.prompt !== 'function') return
      event.preventDefault()
      installPrompt = prompt
      publish()
    })
    window.addEventListener('appinstalled', () => {
      installObserved = true
      installPrompt = undefined
      publish()
    })
    standalone.addEventListener('change', publish)
    container.addEventListener('message', (event) => {
      const { data, source } = event
      if (!isStatus(data)) return
      for (const worker of [activeWorker(), registration?.waiting, registration?.installing]) {
        if (worker && source === worker) accept(worker, data)
      }
    })
    container.addEventListener('controllerchange', () => {
      const next = scopedController()
      if (next && next === activation) {
        location.reload()
        return
      }
      reloadAvailable = Boolean(controller && next && next !== controller)
      controller = next
      refresh()
    })
    window.addEventListener('online', () => {
      refresh()
      void probeUpdate()
    })
    window.addEventListener('offline', refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        refresh()
        void probeUpdate()
      }
    })
    window.setInterval(() => {
      if (!document.hidden) refresh()
    }, 30000)
    window.setInterval(() => {
      if (!document.hidden) void probeUpdate()
    }, 300000)
    void connect()
      .then(probeUpdate)
      .catch(() => {
        registerFailed = true
        refresh()
      })
  }
  return {
    start,
    retry,
    activate,
    install,
    persist,
    inspect() {
      refresh()
      void inspectStorage()
      void probeUpdate()
    },
    subscribe(callback: (value: PwaViewState) => void) {
      subscribers.add(callback)
      callback(state())
    },
  }
}

export type PwaClient = ReturnType<typeof createPwaClient>

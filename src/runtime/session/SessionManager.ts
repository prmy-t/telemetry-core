import type { PageContext, DeviceContext } from '../types'

export interface SessionState {
  id: string
  startedAt: number
  lastActivityAt: number
  lastHeartbeatAt: number
  lastActiveStartAt: number
  totalActiveTime: number
  activeTimeSinceLastHeartbeat: number
  isNew: boolean
  isActive: boolean
}

export interface SessionApiConfig {
  endpoint: string
  heartbeatInterval: number
  inactivityTimeout: number
  timeout: number
  debug: boolean
  getPageContext: () => PageContext
  getDeviceContext: () => DeviceContext
  /** Optional: returns user object to send with session API calls */
  getUserContext?: () => Record<string, unknown>
  appVersion?: string
  environment?: string
}

export interface SessionOpenPayload {
  sessionId: string
  userAgent: string
  language: string
  referrer: string
  url: string
  viewport: { width: number; height: number }
  appVersion?: string
  environment?: string
  user?: Record<string, unknown>
}

export interface SessionHeartbeatPayload {
  sessionId: string
  pageUrl: string
  isActive: boolean
  activeTimeSinceLastHeartbeat: number
  totalActiveTime: number
  triggeredBy: string
  user?: Record<string, unknown>
}

export interface SessionClosePayload {
  sessionId: string
  sessionDuration: number
  totalActiveTime: number
  user?: Record<string, unknown>
}

const DEFAULT_TIMEOUT = 30 * 60 * 1000
const DEFAULT_HEARTBEAT_INTERVAL = 30 * 1000
const DEFAULT_INACTIVITY_TIMEOUT = 10 * 1000
const DEFAULT_STORAGE_KEY = 'veloce_telemetry_session'

function generateSessionId(): string {
  const timestamp = Date.now().toString(36)
  const randomPart = Math.random().toString(36).substring(2, 15)
  return `${timestamp}-${randomPart}`
}

export class SessionManager {
  private state: SessionState
  private config: SessionApiConfig
  private isSessionActive: boolean = false
  private inactivityTimerId: ReturnType<typeof setTimeout> | null = null
  private boundActivityHandler: () => void

  constructor(config: Partial<SessionApiConfig> & Pick<SessionApiConfig, 'endpoint' | 'getPageContext' | 'getDeviceContext'>) {
    this.config = {
      endpoint: config.endpoint,
      heartbeatInterval: config.heartbeatInterval ?? DEFAULT_HEARTBEAT_INTERVAL,
      inactivityTimeout: config.inactivityTimeout ?? DEFAULT_INACTIVITY_TIMEOUT,
      timeout: config.timeout ?? DEFAULT_TIMEOUT,
      debug: config.debug ?? false,
      getPageContext: config.getPageContext,
      getDeviceContext: config.getDeviceContext,
      getUserContext: config.getUserContext,
      appVersion: config.appVersion,
      environment: config.environment
    }

    this.state = this.initializeSession()
    this.boundActivityHandler = this.handleUserActivity.bind(this)
  }

  private initializeSession(): SessionState {
    const stored = this.loadFromStorage()
    const now = Date.now()
    
    if (stored && this.isSessionValid(stored)) {
      const state: SessionState = {
        ...stored,
        lastActivityAt: now,
        lastActiveStartAt: now,
        isNew: false,
        isActive: true
      }
      this.saveToStorage(state)
      return state
    }

    const newState: SessionState = {
      id: generateSessionId(),
      startedAt: now,
      lastActivityAt: now,
      lastHeartbeatAt: 0,
      lastActiveStartAt: now,
      totalActiveTime: 0,
      activeTimeSinceLastHeartbeat: 0,
      isNew: true,
      isActive: true
    }
    this.saveToStorage(newState)
    return newState
  }

  private isSessionValid(state: SessionState): boolean {
    return Date.now() - state.lastActivityAt < this.config.timeout
  }

  private loadFromStorage(): SessionState | null {
    try {
      const stored = sessionStorage.getItem(DEFAULT_STORAGE_KEY)
      if (stored) {
        return JSON.parse(stored) as SessionState
      }
    } catch {
      // sessionStorage not available or parse error
    }
    return null
  }

  private saveToStorage(state: SessionState): void {
    try {
      sessionStorage.setItem(DEFAULT_STORAGE_KEY, JSON.stringify(state))
    } catch {
      // sessionStorage not available
    }
  }

  private clearStorage(): void {
    try {
      sessionStorage.removeItem(DEFAULT_STORAGE_KEY)
    } catch {
      // sessionStorage not available
    }
  }

  private getEndpointUrl(action: 'open' | 'heartbeat' | 'close'): string {
    const base = this.config.endpoint.replace(/\/$/, '')
    return `${base}/${action}`
  }

  private updateActiveTime(): void {
    if (this.state.isActive && this.state.lastActiveStartAt > 0) {
      const now = Date.now()
      const activeInterval = now - this.state.lastActiveStartAt
      this.state.totalActiveTime += activeInterval
      this.state.activeTimeSinceLastHeartbeat += activeInterval
      this.state.lastActiveStartAt = now
      this.saveToStorage(this.state)
    }
  }

  private setupActivityListeners(): void {
    if (typeof window === 'undefined') return

    const events = ['keydown', 'scroll', 'mousemove', 'click', 'touchstart']
    events.forEach(event => {
      window.addEventListener(event, this.boundActivityHandler, { passive: true })
    })

    this.resetInactivityTimer()

    if (this.config.debug) {
      console.log('[veloce-telemetry] Activity listeners set up')
    }
  }

  private removeActivityListeners(): void {
    if (typeof window === 'undefined') return

    const events = ['keydown', 'scroll', 'mousemove', 'click', 'touchstart']
    events.forEach(event => {
      window.removeEventListener(event, this.boundActivityHandler)
    })

    if (this.inactivityTimerId) {
      clearTimeout(this.inactivityTimerId)
      this.inactivityTimerId = null
    }
  }

  private handleUserActivity(): void {
    const wasInactive = !this.state.isActive
    const now = Date.now()
    
    if (wasInactive) {
      this.state.lastActiveStartAt = now
      if (this.config.debug) {
        console.log('[veloce-telemetry] User became ACTIVE')
      }
    }
    
    this.state.isActive = true
    this.state.lastActivityAt = now
    this.saveToStorage(this.state)
    
    this.resetInactivityTimer()
  }

  private resetInactivityTimer(): void {
    if (this.inactivityTimerId) {
      clearTimeout(this.inactivityTimerId)
    }

    this.inactivityTimerId = setTimeout(() => {
      this.markInactive()
    }, this.config.inactivityTimeout)
  }

  private markInactive(): void {
    if (!this.state.isActive) return

    this.updateActiveTime()
    
    this.state.isActive = false
    this.state.lastActiveStartAt = 0
    this.saveToStorage(this.state)

    if (this.config.debug) {
      console.log('[veloce-telemetry] User became INACTIVE. Total active time:', this.formatDuration(this.state.totalActiveTime))
    }
  }

  private formatDuration(ms: number): string {
    const seconds = Math.floor(ms / 1000)
    if (seconds < 60) return `${seconds}s`
    const minutes = Math.floor(seconds / 60)
    return `${minutes}m ${seconds % 60}s`
  }

  async open(): Promise<void> {
    this.isSessionActive = true
    
    const deviceContext = this.config.getDeviceContext()
    const pageContext = this.config.getPageContext()
    
    const payload: SessionOpenPayload = {
      sessionId: this.state.id,
      userAgent: deviceContext.userAgent,
      language: deviceContext.language,
      referrer: pageContext.referrer,
      url: pageContext.url,
      viewport: deviceContext.viewport,
      appVersion: this.config.appVersion,
      environment: this.config.environment
    }
    const user = this.config.getUserContext?.()
    if (user && Object.keys(user).length > 0) {
      payload.user = user
    }
    if (this.config.debug) {
      console.log('[veloce-telemetry] Session OPEN:', payload.sessionId, 'user in payload:', payload.user ?? '(none)')
    }

    try {
      const body = JSON.stringify(payload)
      if (this.config.debug && payload.user) {
        console.log('[veloce-telemetry] Session OPEN request body includes user:', !!payload.user)
      }
      const response = await fetch(this.getEndpointUrl('open'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body
      })

      if (!response.ok && this.config.debug) {
        console.warn('[veloce-telemetry] Session open failed:', response.status)
      }
    } catch (error) {
      if (this.config.debug) {
        console.warn('[veloce-telemetry] Session open error:', error)
      }
    }

    this.setupActivityListeners()
  }

  private async sendHeartbeat(triggeredBy: string): Promise<void> {
    this.updateActiveTime()
    
    const pageContext = this.config.getPageContext()
    
    const payload: SessionHeartbeatPayload = {
      sessionId: this.state.id,
      pageUrl: pageContext.url,
      isActive: this.state.isActive,
      activeTimeSinceLastHeartbeat: this.state.activeTimeSinceLastHeartbeat,
      totalActiveTime: this.state.totalActiveTime,
      triggeredBy
    }
    const user = this.config.getUserContext?.()
    if (user && Object.keys(user).length > 0) {
      payload.user = user
    }
    if (this.config.debug) {
      console.log('[veloce-telemetry] Session HEARTBEAT user in payload:', payload.user ?? '(none)')
    }

    if (this.config.debug) {
      console.log('[veloce-telemetry] Session HEARTBEAT:', { 
        sessionId: payload.sessionId, 
        isActive: payload.isActive,
        activeTimeSinceLastHeartbeat: this.formatDuration(payload.activeTimeSinceLastHeartbeat),
        totalActiveTime: this.formatDuration(payload.totalActiveTime),
        triggeredBy: payload.triggeredBy
      })
    }

    this.state.lastHeartbeatAt = Date.now()
    this.state.activeTimeSinceLastHeartbeat = 0
    this.saveToStorage(this.state)

    try {
      const response = await fetch(this.getEndpointUrl('heartbeat'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })

      if (!response.ok && this.config.debug) {
        console.warn('[veloce-telemetry] Session heartbeat failed:', response.status)
      }
    } catch (error) {
      if (this.config.debug) {
        console.warn('[veloce-telemetry] Session heartbeat error:', error)
      }
    }
  }

  onApiIntercepted(apiUrl: string): void {
    this.sendHeartbeatIfDue(`api:${apiUrl}`)
  }

  /**
   * Send a heartbeat if enough time has passed since the last one.
   * Used by the fetch interceptor (when interceptApi is true) and by the timer (when interceptApi is false).
   */
  sendHeartbeatIfDue(triggeredBy: string): void {
    if (!this.isSessionActive) return
    if (!this.state.isActive) {
      if (this.config.debug) {
        console.log('[veloce-telemetry] Heartbeat skipped (user INACTIVE), triggeredBy:', triggeredBy)
      }
      return
    }

    const now = Date.now()
    const timeSinceLastHeartbeat = now - this.state.lastHeartbeatAt

    if (timeSinceLastHeartbeat >= this.config.heartbeatInterval) {
      if (this.config.debug) {
        console.log('[veloce-telemetry] Sending heartbeat (', Math.round(timeSinceLastHeartbeat / 1000), 's since last), triggeredBy:', triggeredBy)
      }
      this.sendHeartbeat(triggeredBy)
    } else if (this.config.debug && triggeredBy.startsWith('api:')) {
      console.log('[veloce-telemetry] API intercepted, heartbeat not needed (', Math.round(timeSinceLastHeartbeat / 1000), 's since last)')
    }
  }

  close(): void {
    this.updateActiveTime()
    
    const payload: SessionClosePayload = {
      sessionId: this.state.id,
      sessionDuration: Date.now() - this.state.startedAt,
      totalActiveTime: this.state.totalActiveTime
    }
    const user = this.config.getUserContext?.()
    if (user && Object.keys(user).length > 0) {
      payload.user = user
    }

    if (this.config.debug) {
      console.log('[veloce-telemetry] Session CLOSE:', {
        sessionId: payload.sessionId,
        sessionDuration: this.formatDuration(payload.sessionDuration),
        totalActiveTime: this.formatDuration(payload.totalActiveTime)
      })
    }

    const url = this.getEndpointUrl('close')
    const data = JSON.stringify(payload)

    if (navigator.sendBeacon) {
      navigator.sendBeacon(url, new Blob([data], { type: 'application/json' }))
    } else {
      fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: data,
        keepalive: true
      }).catch(() => {
        // Ignore errors on close - page is unloading
      })
    }

    this.clearStorage()
  }

  getSessionId(): string {
    return this.state.id
  }

  getSessionState(): Readonly<SessionState> {
    return { ...this.state }
  }

  isNewSession(): boolean {
    return this.state.isNew
  }

  isUserActive(): boolean {
    return this.state.isActive
  }

  getLastHeartbeatAt(): number {
    return this.state.lastHeartbeatAt
  }

  getTotalActiveTime(): number {
    if (this.state.isActive && this.state.lastActiveStartAt > 0) {
      return this.state.totalActiveTime + (Date.now() - this.state.lastActiveStartAt)
    }
    return this.state.totalActiveTime
  }

  getHeartbeatInterval(): number {
    return this.config.heartbeatInterval
  }

  destroy(): void {
    this.isSessionActive = false
    this.removeActivityListeners()
    this.close()
  }
}

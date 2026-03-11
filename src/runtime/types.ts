export type TelemetryEventType = 'performance' | 'error' | 'pageview' | 'interaction' | 'custom' | 'session'

export interface PageContext {
  url: string
  path: string
  title: string
  referrer: string
}

export interface DeviceContext {
  userAgent: string
  language: string
  viewport: {
    width: number
    height: number
  }
  connection?: string
}

export interface TelemetryEvent {
  type: TelemetryEventType
  name: string
  timestamp: number
  sessionId: string
  page: PageContext
  device: DeviceContext
  data: Record<string, unknown>
  userId?: string
  userTraits?: Record<string, unknown>
  appVersion?: string
  environment?: string
}

export interface PerformanceMetric {
  name: 'LCP' | 'FID' | 'CLS' | 'TTFB' | 'FCP' | 'INP'
  value: number
  rating: 'good' | 'needs-improvement' | 'poor'
  delta: number
  id: string
  navigationType: string
  entries: PerformanceEntry[]
}

export interface ErrorData {
  message: string
  stack?: string
  type: 'error' | 'unhandledrejection' | 'vue-error'
  filename?: string
  lineno?: number
  colno?: number
  componentName?: string
  componentTrace?: string
}

export interface PageViewData {
  loadTime?: number
  navigationType: 'hard' | 'soft'
  previousPath?: string
}

export interface InteractionData {
  interactionType: 'click' | 'scroll' | 'form' | 'api_call'
  element?: {
    tagName: string
    id?: string
    className?: string
    text?: string
    href?: string
    name?: string
  }
  scrollDepth?: number
  formId?: string
  formName?: string
}

export interface ApiCallData {
  method: string
  url: string
  status: number
  duration: number
  error?: string
  requestType: 'fetch' | 'xhr'
}

export interface TelemetryContext {
  userId?: string
  userTraits?: Record<string, unknown>
  customContext?: Record<string, unknown>
}

export interface TelemetryInstance {
  /**
   * Track a custom event
   */
  track: (eventName: string, data?: Record<string, unknown>) => void
  
  /**
   * Identify a user
   */
  identify: (userId: string, traits?: Record<string, unknown>) => void
  
  /**
   * Set persistent context that will be added to all events
   */
  setContext: (context: Record<string, unknown>) => void
  
  /**
   * Manually flush pending events
   */
  flush: () => Promise<void>
  
  /**
   * Get the current session ID
   */
  getSessionId: () => string
  
  /**
   * Check if user is currently active (not idle)
   */
  isUserActive: () => boolean
  
  /**
   * Get timestamp of last heartbeat (0 if never)
   */
  getLastHeartbeatAt: () => number
  
  /**
   * Get total active time in milliseconds
   */
  getTotalActiveTime: () => number
}

export interface TransportOptions {
  endpoint: string
  batchSize: number
  flushInterval: number
  debug: boolean
}

export interface TransportInstance {
  send: (event: TelemetryEvent) => void
  flush: () => Promise<void>
  destroy: () => void
}

export interface CollectorContext {
  transport: TransportInstance
  getSessionId: () => string
  getPageContext: () => PageContext
  getDeviceContext: () => DeviceContext
  getUserContext: () => TelemetryContext
  refreshSessionActivity: () => void
  sendHeartbeatIfNeeded: () => void
  options: {
    appVersion?: string
    environment?: string
    debug: boolean
  }
}

export interface Collector {
  init: (context: CollectorContext) => void
  destroy: () => void
}

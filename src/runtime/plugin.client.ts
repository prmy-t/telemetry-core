import { defineNuxtPlugin, useRuntimeConfig } from '#app'
import type { TelemetryInstance, TelemetryContext, PageContext, DeviceContext } from './types'
import { SessionManager } from './session'
import type { ResolvedModuleOptions } from '../types'

function shouldTrack(options: ResolvedModuleOptions): boolean {
  if (!options.enabled) return false
  
  if (options.respectDoNotTrack) {
    const dnt = navigator.doNotTrack || (window as unknown as { doNotTrack?: string }).doNotTrack
    if (dnt === '1' || dnt === 'yes') {
      console.log('[veloce-telemetry] Do Not Track enabled, telemetry disabled')
      return false
    }
  }
  
  if (options.sampleRate < 1) {
    const sampled = Math.random() < options.sampleRate
    if (!sampled) {
      console.log('[veloce-telemetry] Session not sampled')
      return false
    }
  }
  
  return true
}

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  const options = config.public.veloceTelemetry as ResolvedModuleOptions

  if (options?.session && options.debug) {
    const u = options.session.user
    if (!u) {
      console.log('[veloce-telemetry] To send user with session calls, add session.user in nuxt.config: { source: "localStorage", storageKey: "veloce-user-data", fields: ["name", "email"] }')
    }
  }

  // Create noop telemetry instance for when tracking is disabled
  const noopTelemetry: TelemetryInstance = {
    track: () => {},
    identify: () => {},
    setContext: () => {},
    flush: async () => {},
    getSessionId: () => '',
    isUserActive: () => false,
    getLastHeartbeatAt: () => 0,
    getTotalActiveTime: () => 0
  }
  
  if (!shouldTrack(options)) {
    nuxtApp.provide('veloceTelemetry', noopTelemetry)
    return
  }
  
  let userContext: TelemetryContext = {}
  let originalFetch: typeof window.fetch | null = null
  let heartbeatTimerId: ReturnType<typeof setInterval> | null = null
  
  function getPageContext(): PageContext {
    return {
      url: window.location.href,
      path: window.location.pathname,
      title: document.title,
      referrer: document.referrer
    }
  }
  
  function getDeviceContext(): DeviceContext {
    const connection = (navigator as Navigator & { connection?: { effectiveType?: string } }).connection
    
    return {
      userAgent: navigator.userAgent,
      language: navigator.language,
      viewport: {
        width: window.innerWidth,
        height: window.innerHeight
      },
      connection: connection?.effectiveType
    }
  }

  /** Build user object from storage when session.user is configured */
  function getUserContext(): Record<string, unknown> {
    const userConfig = options.session.user
    if (!userConfig?.storageKey || !userConfig?.fields?.length) return {}

    const storage = userConfig.source === 'localStorage' ? localStorage : sessionStorage
    try {
      const raw = storage.getItem(userConfig.storageKey)
      if (!raw) {
        if (options.debug) {
          console.log('[veloce-telemetry] User context: no value at', userConfig.source, userConfig.storageKey)
        }
        return {}
      }

      let data: Record<string, unknown>
      try {
        data = JSON.parse(raw) as Record<string, unknown>
      } catch {
        if (options.debug) {
          console.warn('[veloce-telemetry] User context: value at', userConfig.storageKey, 'is not valid JSON. Use JSON.stringify() when setting the value.')
        }
        return {}
      }
      if (!data || typeof data !== 'object') return {}

      const out: Record<string, unknown> = {}
      for (const field of userConfig.fields) {
        if (Object.prototype.hasOwnProperty.call(data, field)) {
          out[field] = data[field]
        }
      }
      if (options.debug && Object.keys(out).length > 0) {
        console.log('[veloce-telemetry] User context:', out)
      }
      return out
    } catch (e) {
      if (options.debug) {
        console.warn('[veloce-telemetry] User context error:', e)
      }
      return {}
    }
  }

  const hasUserConfig = !!(options.session?.user?.storageKey && options.session?.user?.fields?.length)
  if (options.debug) {
    console.log('[veloce-telemetry] session.user config:', hasUserConfig ? options.session.user : 'not set')
    if (hasUserConfig) {
      const sampled = getUserContext()
      console.log('[veloce-telemetry] getUserContext() at init:', Object.keys(sampled).length ? sampled : '(empty – set localStorage and refresh or trigger heartbeat)')
    }
  }

  // Initialize SessionManager
  const sessionManager = new SessionManager({
    endpoint: options.session.endpoint,
    heartbeatInterval: options.session.heartbeatInterval,
    inactivityTimeout: options.session.inactivityTimeout,
    timeout: options.session.timeout,
    debug: options.debug,
    getPageContext,
    getDeviceContext,
    getUserContext: hasUserConfig ? getUserContext : undefined,
    appVersion: options.appVersion,
    environment: options.environment
  })

  // Check if URL is a session endpoint (to avoid intercepting our own calls)
  function isSessionEndpoint(url: string): boolean {
    try {
      const parsedUrl = new URL(url, window.location.origin)
      const sessionBase = new URL(options.session.endpoint, window.location.origin)
      return parsedUrl.pathname.startsWith(sessionBase.pathname)
    } catch {
      return url.includes(options.session.endpoint)
    }
  }

  // Convert a simple pattern (with * wildcard) to a regex
  function patternToRegex(pattern: string): RegExp {
    const escaped = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')  // Escape regex special chars except *
      .replace(/\*/g, '.*')                    // Convert * to .*
    return new RegExp(`^${escaped}$`)
  }

  // Check if URL matches any pattern in the list
  function matchesAnyPattern(url: string, pathname: string, patterns: string[]): boolean {
    return patterns.some(pattern => {
      const regex = patternToRegex(pattern)
      return regex.test(url) || regex.test(pathname)
    })
  }

  // Check if URL should be intercepted for heartbeat
  function shouldInterceptUrl(url: string): boolean {
    try {
      const parsedUrl = new URL(url, window.location.origin)
      const pathname = parsedUrl.pathname
      
      // Ignore non-http protocols (extensions, data URIs, etc.)
      if (!parsedUrl.protocol.startsWith('http')) {
        return false
      }
      
      // Built-in framework internal paths (always ignored)
      const builtInIgnored = [
        '/_nuxt/',      // Nuxt internal (builds, HMR, chunks)
        '/_next/',      // Next.js internal
        '/__nuxt',      // Nuxt devtools
        '/__vite',      // Vite HMR
        '/@vite/',      // Vite client
        '/@fs/',        // Vite filesystem
        '/node_modules/', // Dev server node_modules
      ]
      
      if (builtInIgnored.some(prefix => pathname.startsWith(prefix))) {
        return false
      }
      
      // Ignore source maps
      if (pathname.endsWith('.map')) {
        return false
      }
      
      // Check user-configured ignored patterns
      if (options.session.ignoredUrlPatterns.length > 0) {
        if (matchesAnyPattern(url, pathname, options.session.ignoredUrlPatterns)) {
          return false
        }
      }
      
      // If allowedUrlPatterns is set, only allow matching URLs
      if (options.session.allowedUrlPatterns.length > 0) {
        return matchesAnyPattern(url, pathname, options.session.allowedUrlPatterns)
      }
      
      return true
    } catch {
      // If URL parsing fails, use simple string matching for built-in ignores
      const builtInIgnored = ['/_nuxt/', '/_next/', '/__nuxt', '/__vite', '.map']
      return !builtInIgnored.some(pattern => url.includes(pattern))
    }
  }

  // Intercept fetch calls to trigger heartbeat
  function setupFetchInterceptor(): void {
    if (typeof window === 'undefined' || !window.fetch) return

    originalFetch = window.fetch

    window.fetch = async function(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      let url: string
      
      if (typeof input === 'string') {
        url = input
      } else if (input instanceof URL) {
        url = input.toString()
      } else {
        url = input.url
      }

      // Don't intercept session endpoints or filtered URLs
      if (isSessionEndpoint(url) || !shouldInterceptUrl(url)) {
        return originalFetch!.call(window, input, init)
      }

      if (options.debug) {
        console.log('[veloce-telemetry] API intercepted:', url)
      }

      // Notify session manager of API call (will send heartbeat if needed)
      sessionManager.onApiIntercepted(url)

      // Call original fetch
      return originalFetch!.call(window, input, init)
    }

    if (options.debug) {
      console.log('[veloce-telemetry] Fetch interceptor set up')
    }
  }

  // Restore original fetch
  function restoreFetchInterceptor(): void {
    if (originalFetch && typeof window !== 'undefined') {
      window.fetch = originalFetch
      originalFetch = null
    }
  }

  // Open session (non-blocking)
  if (options.session.enabled) {
    sessionManager.open()
    
    // Setup API interception if enabled (when false, fetch is left unchanged)
    if (options.session.interceptApi) {
      setupFetchInterceptor()
    } else {
      // No fetch interception: send heartbeats on a timer so the session still gets periodic updates
      heartbeatTimerId = setInterval(() => {
        sessionManager.sendHeartbeatIfDue('timer')
      }, options.session.heartbeatInterval)
    }
  }
  
  // Simple track function
  function track(eventName: string, data: Record<string, unknown> = {}) {
    if (options.debug) {
      console.log('[veloce-telemetry] Track event:', eventName, data)
    }
  }
  
  function identify(userId: string, traits: Record<string, unknown> = {}) {
    userContext.userId = userId
    userContext.userTraits = { ...userContext.userTraits, ...traits }
    
    if (options.debug) {
      console.log('[veloce-telemetry] User identified:', userId, traits)
    }
  }
  
  function setContext(context: Record<string, unknown>) {
    userContext.customContext = { ...userContext.customContext, ...context }
    
    if (options.debug) {
      console.log('[veloce-telemetry] Context updated:', context)
    }
  }
  
  async function flush() {
    if (options.debug) {
      console.log('[veloce-telemetry] Flush called')
    }
  }
  
  function getSessionId() {
    return sessionManager.getSessionId()
  }
  
  function isUserActive() {
    return sessionManager.isUserActive()
  }
  
  function getLastHeartbeatAt() {
    return sessionManager.getLastHeartbeatAt()
  }
  
  function getTotalActiveTime() {
    return sessionManager.getTotalActiveTime()
  }
  
  const telemetry: TelemetryInstance = {
    track,
    identify,
    setContext,
    flush,
    getSessionId,
    isUserActive,
    getLastHeartbeatAt,
    getTotalActiveTime
  }
  
  nuxtApp.provide('veloceTelemetry', telemetry)
  
  // Cleanup on page unload
  if (typeof window !== 'undefined') {
    window.addEventListener('beforeunload', () => {
      restoreFetchInterceptor()
      if (heartbeatTimerId) {
        clearInterval(heartbeatTimerId)
        heartbeatTimerId = null
      }
      if (options.session.enabled) {
        sessionManager.destroy()
      }
    })
  }
  
  if (options.debug) {
    console.log('[veloce-telemetry] Plugin loaded', {
      sessionEndpoint: options.session.endpoint,
      sessionId: sessionManager.getSessionId(),
      heartbeatInterval: options.session.heartbeatInterval,
      inactivityTimeout: options.session.inactivityTimeout
    })
  }
})

import type { Collector, CollectorContext, TelemetryEvent, ApiCallData } from '../types'

export interface ApiInterceptorOptions {
  sessionEndpoint: string
  activityEndpoint: string
  filter?: (url: string) => boolean
}

export function createApiInterceptor(options: ApiInterceptorOptions): Collector {
  let context: CollectorContext | null = null
  let originalFetch: typeof window.fetch | null = null
  let originalXhrOpen: typeof XMLHttpRequest.prototype.open | null = null
  let originalXhrSend: typeof XMLHttpRequest.prototype.send | null = null

  function isTelemetryUrl(url: string): boolean {
    try {
      const parsedUrl = new URL(url, window.location.origin)
      const sessionBase = new URL(options.sessionEndpoint, window.location.origin)
      const activityBase = new URL(options.activityEndpoint, window.location.origin)
      
      return parsedUrl.pathname.startsWith(sessionBase.pathname) ||
             parsedUrl.pathname.startsWith(activityBase.pathname)
    } catch {
      return url.includes(options.sessionEndpoint) || url.includes(options.activityEndpoint)
    }
  }

  function shouldTrackUrl(url: string): boolean {
    if (isTelemetryUrl(url)) return false
    if (options.filter && !options.filter(url)) return false
    return true
  }

  function createEvent(data: ApiCallData): TelemetryEvent {
    if (!context) throw new Error('API interceptor not initialized')

    const userContext = context.getUserContext()
    
    return {
      type: 'interaction',
      name: 'api_call',
      timestamp: Date.now(),
      sessionId: context.getSessionId(),
      page: context.getPageContext(),
      device: context.getDeviceContext(),
      data: {
        method: data.method,
        url: data.url,
        status: data.status,
        duration: data.duration,
        error: data.error,
        requestType: data.requestType
      },
      userId: userContext.userId,
      userTraits: userContext.userTraits,
      appVersion: context.options.appVersion,
      environment: context.options.environment
    }
  }

  function trackApiCall(data: ApiCallData): void {
    if (!context) return

    context.refreshSessionActivity()
    context.sendHeartbeatIfNeeded()

    if (context.options.debug) {
      console.log('[veloce-telemetry] API call:', data.method, data.url, data.status, `${Math.round(data.duration)}ms`)
    }

    const event = createEvent(data)
    context.transport.send(event)
  }

  function interceptFetch(): void {
    if (typeof window === 'undefined' || !window.fetch) return

    originalFetch = window.fetch

    window.fetch = async function(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
      const startTime = performance.now()
      
      let url: string
      let method: string

      if (typeof input === 'string') {
        url = input
        method = init?.method || 'GET'
      } else if (input instanceof URL) {
        url = input.toString()
        method = init?.method || 'GET'
      } else {
        url = input.url
        method = input.method || init?.method || 'GET'
      }

      if (!shouldTrackUrl(url)) {
        return originalFetch!.call(window, input, init)
      }

      const responsePromise = originalFetch!.call(window, input, init)

      responsePromise
        .then((response) => {
          trackApiCall({
            method: method.toUpperCase(),
            url,
            status: response.status,
            duration: performance.now() - startTime,
            requestType: 'fetch'
          })
        })
        .catch((error) => {
          trackApiCall({
            method: method.toUpperCase(),
            url,
            status: 0,
            duration: performance.now() - startTime,
            error: error instanceof Error ? error.message : String(error),
            requestType: 'fetch'
          })
        })

      return responsePromise
    }
  }

  function interceptXhr(): void {
    if (typeof window === 'undefined' || !window.XMLHttpRequest) return

    originalXhrOpen = XMLHttpRequest.prototype.open
    originalXhrSend = XMLHttpRequest.prototype.send

    XMLHttpRequest.prototype.open = function(
      method: string,
      url: string | URL,
      async: boolean = true,
      username?: string | null,
      password?: string | null
    ): void {
      const urlString = typeof url === 'string' ? url : url.toString()
      
      ;(this as XMLHttpRequest & { _telemetryData?: { method: string; url: string; startTime: number } })._telemetryData = {
        method: method.toUpperCase(),
        url: urlString,
        startTime: 0
      }

      return originalXhrOpen!.call(this, method, url, async, username, password)
    }

    XMLHttpRequest.prototype.send = function(body?: Document | XMLHttpRequestBodyInit | null): void {
      const xhr = this as XMLHttpRequest & { _telemetryData?: { method: string; url: string; startTime: number } }
      
      if (xhr._telemetryData && shouldTrackUrl(xhr._telemetryData.url)) {
        xhr._telemetryData.startTime = performance.now()

        const handleComplete = () => {
          if (xhr._telemetryData) {
            trackApiCall({
              method: xhr._telemetryData.method,
              url: xhr._telemetryData.url,
              status: xhr.status,
              duration: performance.now() - xhr._telemetryData.startTime,
              error: xhr.status === 0 ? 'Network error' : undefined,
              requestType: 'xhr'
            })
          }
        }

        xhr.addEventListener('load', handleComplete)
        xhr.addEventListener('error', handleComplete)
        xhr.addEventListener('abort', () => {
          if (xhr._telemetryData) {
            trackApiCall({
              method: xhr._telemetryData.method,
              url: xhr._telemetryData.url,
              status: 0,
              duration: performance.now() - xhr._telemetryData.startTime,
              error: 'Request aborted',
              requestType: 'xhr'
            })
          }
        })
      }

      return originalXhrSend!.call(this, body)
    }
  }

  function restoreFetch(): void {
    if (originalFetch && typeof window !== 'undefined') {
      window.fetch = originalFetch
      originalFetch = null
    }
  }

  function restoreXhr(): void {
    if (typeof window !== 'undefined' && window.XMLHttpRequest) {
      if (originalXhrOpen) {
        XMLHttpRequest.prototype.open = originalXhrOpen
        originalXhrOpen = null
      }
      if (originalXhrSend) {
        XMLHttpRequest.prototype.send = originalXhrSend
        originalXhrSend = null
      }
    }
  }

  function init(ctx: CollectorContext): void {
    context = ctx

    if (context.options.debug) {
      console.log('[veloce-telemetry] API interceptor initialized')
    }

    interceptFetch()
    interceptXhr()
  }

  function destroy(): void {
    restoreFetch()
    restoreXhr()
    context = null
  }

  return {
    init,
    destroy
  }
}

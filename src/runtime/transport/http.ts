import type { TelemetryEvent, TransportOptions, TransportInstance } from '../types'

const MAX_RETRIES = 3
const INITIAL_RETRY_DELAY = 1000

export function createHttpTransport(options: TransportOptions): TransportInstance {
  const { endpoint, batchSize, flushInterval, debug } = options
  
  let eventQueue: TelemetryEvent[] = []
  let flushTimer: ReturnType<typeof setTimeout> | null = null
  let isOnline = typeof navigator !== 'undefined' ? navigator.onLine : true
  let retryQueue: TelemetryEvent[] = []

  function log(...args: unknown[]) {
    if (debug) {
      console.log('[veloce-telemetry]', ...args)
    }
  }

  function startFlushTimer() {
    if (flushTimer) return
    
    flushTimer = setTimeout(() => {
      flushTimer = null
      flush()
    }, flushInterval)
  }

  function stopFlushTimer() {
    if (flushTimer) {
      clearTimeout(flushTimer)
      flushTimer = null
    }
  }

  async function sendBatch(events: TelemetryEvent[], retryCount = 0): Promise<boolean> {
    if (!endpoint || events.length === 0) return true

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ events }),
        keepalive: true
      })

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`)
      }

      log(`Sent ${events.length} events successfully`)
      return true
    } catch (error) {
      log(`Failed to send events:`, error)

      if (retryCount < MAX_RETRIES) {
        const delay = INITIAL_RETRY_DELAY * Math.pow(2, retryCount)
        log(`Retrying in ${delay}ms (attempt ${retryCount + 1}/${MAX_RETRIES})`)
        
        await new Promise(resolve => setTimeout(resolve, delay))
        return sendBatch(events, retryCount + 1)
      }

      retryQueue.push(...events)
      log(`Max retries reached, queued ${events.length} events for later`)
      return false
    }
  }

  function sendBeacon(events: TelemetryEvent[]): boolean {
    if (!endpoint || events.length === 0) return true
    
    if (typeof navigator !== 'undefined' && navigator.sendBeacon) {
      const blob = new Blob([JSON.stringify({ events })], { type: 'application/json' })
      const sent = navigator.sendBeacon(endpoint, blob)
      log(`Beacon ${sent ? 'sent' : 'failed'} with ${events.length} events`)
      return sent
    }
    
    return false
  }

  async function flush(): Promise<void> {
    stopFlushTimer()

    if (!isOnline) {
      log('Offline, skipping flush')
      return
    }

    const eventsToSend = [...retryQueue, ...eventQueue]
    eventQueue = []
    retryQueue = []

    if (eventsToSend.length === 0) return

    await sendBatch(eventsToSend)
  }

  function send(event: TelemetryEvent) {
    log('Queueing event:', event.type, event.name)
    eventQueue.push(event)

    if (eventQueue.length >= batchSize) {
      flush()
    } else {
      startFlushTimer()
    }
  }

  function handleOnline() {
    log('Back online, flushing queued events')
    isOnline = true
    flush()
  }

  function handleOffline() {
    log('Went offline')
    isOnline = false
  }

  function handleBeforeUnload() {
    const allEvents = [...retryQueue, ...eventQueue]
    if (allEvents.length > 0) {
      sendBeacon(allEvents)
    }
  }

  function handleVisibilityChange() {
    if (document.visibilityState === 'hidden') {
      const allEvents = [...retryQueue, ...eventQueue]
      if (allEvents.length > 0) {
        const sent = sendBeacon(allEvents)
        if (sent) {
          eventQueue = []
          retryQueue = []
        }
      }
    }
  }

  if (typeof window !== 'undefined') {
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    window.addEventListener('beforeunload', handleBeforeUnload)
    document.addEventListener('visibilitychange', handleVisibilityChange)
  }

  function destroy() {
    stopFlushTimer()
    
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
      window.removeEventListener('beforeunload', handleBeforeUnload)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }

    const allEvents = [...retryQueue, ...eventQueue]
    if (allEvents.length > 0) {
      sendBeacon(allEvents)
    }
    
    eventQueue = []
    retryQueue = []
  }

  return {
    send,
    flush,
    destroy
  }
}

import type { Collector, CollectorContext, TelemetryEvent, ErrorData } from '../types'

export function createErrorCollector(): Collector {
  let context: CollectorContext | null = null
  let originalOnError: OnErrorEventHandler | null = null
  let originalOnUnhandledRejection: ((event: PromiseRejectionEvent) => void) | null = null

  function createEvent(errorData: ErrorData): TelemetryEvent {
    if (!context) throw new Error('Error collector not initialized')

    const userContext = context.getUserContext()
    
    return {
      type: 'error',
      name: errorData.type,
      timestamp: Date.now(),
      sessionId: context.getSessionId(),
      page: context.getPageContext(),
      device: context.getDeviceContext(),
      data: {
        message: errorData.message,
        stack: errorData.stack,
        errorType: errorData.type,
        filename: errorData.filename,
        lineno: errorData.lineno,
        colno: errorData.colno,
        componentName: errorData.componentName,
        componentTrace: errorData.componentTrace
      },
      userId: userContext.userId,
      userTraits: userContext.userTraits,
      appVersion: context.options.appVersion,
      environment: context.options.environment
    }
  }

  function handleError(
    message: string | Event,
    source?: string,
    lineno?: number,
    colno?: number,
    error?: Error
  ): boolean {
    if (!context) return false

    const errorData: ErrorData = {
      message: error?.message || (typeof message === 'string' ? message : 'Unknown error'),
      stack: error?.stack,
      type: 'error',
      filename: source,
      lineno,
      colno
    }

    if (context.options.debug) {
      console.log('[veloce-telemetry] Error captured:', errorData.message)
    }

    const event = createEvent(errorData)
    context.transport.send(event)

    return false
  }

  function handleUnhandledRejection(event: PromiseRejectionEvent) {
    if (!context) return

    const reason = event.reason
    const errorData: ErrorData = {
      message: reason instanceof Error ? reason.message : String(reason),
      stack: reason instanceof Error ? reason.stack : undefined,
      type: 'unhandledrejection'
    }

    if (context.options.debug) {
      console.log('[veloce-telemetry] Unhandled rejection:', errorData.message)
    }

    const telemetryEvent = createEvent(errorData)
    context.transport.send(telemetryEvent)
  }

  function init(ctx: CollectorContext) {
    context = ctx

    if (context.options.debug) {
      console.log('[veloce-telemetry] Error collector initialized')
    }

    if (typeof window !== 'undefined') {
      originalOnError = window.onerror
      window.onerror = (message, source, lineno, colno, error) => {
        handleError(message, source, lineno, colno, error)
        if (originalOnError) {
          return originalOnError.call(window, message, source, lineno, colno, error)
        }
        return false
      }

      originalOnUnhandledRejection = window.onunhandledrejection
      window.onunhandledrejection = (event: PromiseRejectionEvent) => {
        handleUnhandledRejection(event)
        if (originalOnUnhandledRejection) {
          originalOnUnhandledRejection(event)
        }
      }
    }
  }

  function destroy() {
    if (typeof window !== 'undefined') {
      if (originalOnError !== null) {
        window.onerror = originalOnError
      }
      if (originalOnUnhandledRejection !== null) {
        window.onunhandledrejection = originalOnUnhandledRejection
      }
    }
    context = null
  }

  return {
    init,
    destroy
  }
}

export function createVueErrorHandler(
  context: CollectorContext,
  transport: CollectorContext['transport']
) {
  return function handleVueError(
    error: unknown,
    instance: unknown,
    info: string
  ) {
    const err = error instanceof Error ? error : new Error(String(error))
    
    const componentName = instance && typeof instance === 'object' && 'type' in instance
      ? (instance as { type?: { name?: string } }).type?.name
      : undefined

    const errorData: ErrorData = {
      message: err.message,
      stack: err.stack,
      type: 'vue-error',
      componentName,
      componentTrace: info
    }

    if (context.options.debug) {
      console.log('[veloce-telemetry] Vue error:', errorData.message, 'in', componentName)
    }

    const userContext = context.getUserContext()
    
    const event: TelemetryEvent = {
      type: 'error',
      name: 'vue-error',
      timestamp: Date.now(),
      sessionId: context.getSessionId(),
      page: context.getPageContext(),
      device: context.getDeviceContext(),
      data: {
        message: errorData.message,
        stack: errorData.stack,
        errorType: errorData.type,
        componentName: errorData.componentName,
        componentTrace: errorData.componentTrace
      },
      userId: userContext.userId,
      userTraits: userContext.userTraits,
      appVersion: context.options.appVersion,
      environment: context.options.environment
    }

    transport.send(event)
  }
}

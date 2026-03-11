import type { Router } from 'vue-router'
import type { Collector, CollectorContext, TelemetryEvent, PageViewData } from '../types'

export function createPageViewCollector(router: Router): Collector {
  let context: CollectorContext | null = null
  let removeGuard: (() => void) | null = null
  let isFirstPageView = true
  let previousPath: string | undefined

  function createEvent(data: PageViewData): TelemetryEvent {
    if (!context) throw new Error('PageView collector not initialized')

    const userContext = context.getUserContext()
    
    return {
      type: 'pageview',
      name: 'page_view',
      timestamp: Date.now(),
      sessionId: context.getSessionId(),
      page: context.getPageContext(),
      device: context.getDeviceContext(),
      data: {
        loadTime: data.loadTime,
        navigationType: data.navigationType,
        previousPath: data.previousPath
      },
      userId: userContext.userId,
      userTraits: userContext.userTraits,
      appVersion: context.options.appVersion,
      environment: context.options.environment
    }
  }

  function trackPageView(navigationType: 'hard' | 'soft') {
    if (!context) return

    let loadTime: number | undefined

    if (navigationType === 'hard' && typeof performance !== 'undefined') {
      const navEntry = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined
      if (navEntry) {
        loadTime = navEntry.loadEventEnd - navEntry.startTime
      }
    }

    const pageViewData: PageViewData = {
      loadTime,
      navigationType,
      previousPath
    }

    if (context.options.debug) {
      console.log('[veloce-telemetry] Page view:', context.getPageContext().path, navigationType)
    }

    const event = createEvent(pageViewData)
    context.transport.send(event)

    previousPath = context.getPageContext().path
  }

  function init(ctx: CollectorContext) {
    context = ctx

    if (context.options.debug) {
      console.log('[veloce-telemetry] PageView collector initialized')
    }

    if (isFirstPageView) {
      const checkAndTrack = () => {
        if (document.readyState === 'complete') {
          trackPageView('hard')
          isFirstPageView = false
        } else {
          window.addEventListener('load', () => {
            trackPageView('hard')
            isFirstPageView = false
          }, { once: true })
        }
      }
      
      checkAndTrack()
    }

    removeGuard = router.afterEach((to, from) => {
      if (to.path !== from.path) {
        trackPageView('soft')
      }
    })
  }

  function destroy() {
    if (removeGuard) {
      removeGuard()
      removeGuard = null
    }
    context = null
  }

  return {
    init,
    destroy
  }
}

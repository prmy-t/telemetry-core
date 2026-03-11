import { onLCP, onFID, onCLS, onTTFB, onFCP, onINP } from 'web-vitals'
import type { Metric } from 'web-vitals'
import type { Collector, CollectorContext, TelemetryEvent, PerformanceMetric } from '../types'

function metricToPerformanceMetric(metric: Metric): PerformanceMetric {
  return {
    name: metric.name as PerformanceMetric['name'],
    value: metric.value,
    rating: metric.rating,
    delta: metric.delta,
    id: metric.id,
    navigationType: metric.navigationType,
    entries: metric.entries
  }
}

export function createPerformanceCollector(): Collector {
  let context: CollectorContext | null = null

  function createEvent(metric: PerformanceMetric): TelemetryEvent {
    if (!context) throw new Error('Performance collector not initialized')

    const userContext = context.getUserContext()
    
    return {
      type: 'performance',
      name: metric.name,
      timestamp: Date.now(),
      sessionId: context.getSessionId(),
      page: context.getPageContext(),
      device: context.getDeviceContext(),
      data: {
        value: metric.value,
        rating: metric.rating,
        delta: metric.delta,
        metricId: metric.id,
        navigationType: metric.navigationType,
        entries: metric.entries.map(entry => ({
          name: entry.name,
          entryType: entry.entryType,
          startTime: entry.startTime,
          duration: entry.duration
        }))
      },
      userId: userContext.userId,
      userTraits: userContext.userTraits,
      appVersion: context.options.appVersion,
      environment: context.options.environment
    }
  }

  function handleMetric(metric: Metric) {
    if (!context) return

    const performanceMetric = metricToPerformanceMetric(metric)
    const event = createEvent(performanceMetric)
    
    if (context.options.debug) {
      console.log('[veloce-telemetry] Performance metric:', metric.name, metric.value, metric.rating)
    }
    
    context.transport.send(event)
  }

  function init(ctx: CollectorContext) {
    context = ctx

    if (context.options.debug) {
      console.log('[veloce-telemetry] Performance collector initialized')
    }

    onLCP(handleMetric)
    onFID(handleMetric)
    onCLS(handleMetric)
    onTTFB(handleMetric)
    onFCP(handleMetric)
    onINP(handleMetric)
  }

  function destroy() {
    context = null
  }

  return {
    init,
    destroy
  }
}

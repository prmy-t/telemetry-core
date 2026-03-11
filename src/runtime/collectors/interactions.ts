import type { Collector, CollectorContext, TelemetryEvent, InteractionData } from '../types'

export interface InteractionCollectorOptions {
  clicks: boolean
  scroll: boolean
  forms: boolean
}

export function createInteractionCollector(options: InteractionCollectorOptions): Collector {
  let context: CollectorContext | null = null
  let scrollDepthReported: Set<number> = new Set()
  let maxScrollDepth = 0

  function createEvent(data: InteractionData): TelemetryEvent {
    if (!context) throw new Error('Interaction collector not initialized')

    const userContext = context.getUserContext()
    
    return {
      type: 'interaction',
      name: data.interactionType,
      timestamp: Date.now(),
      sessionId: context.getSessionId(),
      page: context.getPageContext(),
      device: context.getDeviceContext(),
      data: {
        interactionType: data.interactionType,
        element: data.element,
        scrollDepth: data.scrollDepth,
        formId: data.formId,
        formName: data.formName
      },
      userId: userContext.userId,
      userTraits: userContext.userTraits,
      appVersion: context.options.appVersion,
      environment: context.options.environment
    }
  }

  function getElementInfo(element: Element): InteractionData['element'] {
    const text = element.textContent?.trim().slice(0, 100)
    
    return {
      tagName: element.tagName.toLowerCase(),
      id: element.id || undefined,
      className: element.className || undefined,
      text: text || undefined,
      href: element instanceof HTMLAnchorElement ? element.href : undefined,
      name: element instanceof HTMLInputElement || element instanceof HTMLButtonElement 
        ? element.name || undefined 
        : undefined
    }
  }

  function handleClick(event: MouseEvent) {
    if (!context) return

    const target = event.target as Element
    if (!target) return

    const clickableElement = target.closest('a, button, [role="button"], input[type="submit"], input[type="button"]') || target

    const interactionData: InteractionData = {
      interactionType: 'click',
      element: getElementInfo(clickableElement)
    }

    if (context.options.debug) {
      console.log('[veloce-telemetry] Click:', interactionData.element?.tagName, interactionData.element?.text?.slice(0, 20))
    }

    const telemetryEvent = createEvent(interactionData)
    context.transport.send(telemetryEvent)
  }

  function handleScroll() {
    if (!context) return

    const scrollTop = window.scrollY || document.documentElement.scrollTop
    const scrollHeight = document.documentElement.scrollHeight - window.innerHeight
    
    if (scrollHeight <= 0) return
    
    const scrollPercent = Math.round((scrollTop / scrollHeight) * 100)

    const thresholds = [25, 50, 75, 100]
    
    for (const threshold of thresholds) {
      if (scrollPercent >= threshold && !scrollDepthReported.has(threshold)) {
        scrollDepthReported.add(threshold)
        
        const interactionData: InteractionData = {
          interactionType: 'scroll',
          scrollDepth: threshold
        }

        if (context.options.debug) {
          console.log('[veloce-telemetry] Scroll depth:', threshold + '%')
        }

        const telemetryEvent = createEvent(interactionData)
        context.transport.send(telemetryEvent)
      }
    }

    maxScrollDepth = Math.max(maxScrollDepth, scrollPercent)
  }

  function handleFormSubmit(event: SubmitEvent) {
    if (!context) return

    const form = event.target as HTMLFormElement
    if (!form) return

    const interactionData: InteractionData = {
      interactionType: 'form',
      formId: form.id || undefined,
      formName: form.name || undefined,
      element: {
        tagName: 'form',
        id: form.id || undefined,
        className: form.className || undefined
      }
    }

    if (context.options.debug) {
      console.log('[veloce-telemetry] Form submit:', form.id || form.name || 'unnamed form')
    }

    const telemetryEvent = createEvent(interactionData)
    context.transport.send(telemetryEvent)
  }

  let scrollTimeout: ReturnType<typeof setTimeout> | null = null
  
  function debouncedScrollHandler() {
    if (scrollTimeout) {
      clearTimeout(scrollTimeout)
    }
    scrollTimeout = setTimeout(handleScroll, 100)
  }

  function resetScrollTracking() {
    scrollDepthReported.clear()
    maxScrollDepth = 0
  }

  function init(ctx: CollectorContext) {
    context = ctx
    resetScrollTracking()

    if (context.options.debug) {
      console.log('[veloce-telemetry] Interaction collector initialized')
    }

    if (typeof window !== 'undefined') {
      if (options.clicks) {
        document.addEventListener('click', handleClick, { capture: true, passive: true })
      }

      if (options.scroll) {
        window.addEventListener('scroll', debouncedScrollHandler, { passive: true })
      }

      if (options.forms) {
        document.addEventListener('submit', handleFormSubmit, { capture: true })
      }
    }
  }

  function destroy() {
    if (typeof window !== 'undefined') {
      if (options.clicks) {
        document.removeEventListener('click', handleClick, { capture: true })
      }

      if (options.scroll) {
        window.removeEventListener('scroll', debouncedScrollHandler)
        if (scrollTimeout) {
          clearTimeout(scrollTimeout)
          scrollTimeout = null
        }
      }

      if (options.forms) {
        document.removeEventListener('submit', handleFormSubmit, { capture: true })
      }
    }

    context = null
  }

  return {
    init,
    destroy
  }
}

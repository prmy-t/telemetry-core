import { useNuxtApp } from '#app'
import type { TelemetryInstance } from '../types'

const TELEMETRY_KEY = '$veloceTelemetry'

export function useTelemetry(): TelemetryInstance {
  const nuxtApp = useNuxtApp()
  
  const telemetry = nuxtApp[TELEMETRY_KEY] as TelemetryInstance | undefined
  
  if (!telemetry) {
    console.warn('[veloce-telemetry] Telemetry not initialized. Make sure the module is properly configured.')
    
    return {
      track: () => {},
      identify: () => {},
      setContext: () => {},
      flush: async () => {},
      getSessionId: () => '',
      isUserActive: () => false,
      getLastHeartbeatAt: () => 0,
      getTotalActiveTime: () => 0
    }
  }
  
  return telemetry
}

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

export interface TelemetryInstance {
  /**
   * Track a custom event (no-op in session-only mode)
   */
  track: (eventName: string, data?: Record<string, unknown>) => void

  /**
   * Identify a user (no-op in session-only mode)
   */
  identify: (userId: string, traits?: Record<string, unknown>) => void

  /**
   * Set persistent context (no-op in session-only mode)
   */
  setContext: (context: Record<string, unknown>) => void

  /**
   * Manually flush (no-op in session-only mode)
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

export interface SessionOptions {
  /**
   * Enable session tracking
   * @default true
   */
  enabled: boolean
  
  /**
   * The endpoint URL for session API calls (open/heartbeat/close)
   * @example '/api/session'
   */
  endpoint: string
  
  /**
   * Session timeout in milliseconds (for ending session after long inactivity)
   * @default 1800000 (30 minutes)
   */
  timeout: number
  
  /**
   * Heartbeat interval in milliseconds - heartbeat sent when activity detected after this interval
   * @default 30000 (30 seconds)
   */
  heartbeatInterval: number
  
  /**
   * User inactivity timeout in milliseconds - user marked inactive after no interaction
   * @default 10000 (10 seconds)
   */
  inactivityTimeout: number
  
  /**
   * Enable API interception for triggering heartbeats
   * @default true
   */
  interceptApi: boolean
  
  /**
   * Additional URL patterns to ignore for API interception (supports wildcards)
   * Built-in ignores: /_nuxt/, /_next/, /__vite, .map files
   * @example ['/api/health', '/analytics/*', '*.svg']
   * @default []
   */
  ignoredUrlPatterns: string[]
  
  /**
   * Only intercept URLs matching these patterns (if set, overrides default behavior)
   * Useful for whitelisting specific API paths
   * @example ['/api/*', '/graphql']
   * @default [] (intercept all non-ignored URLs)
   */
  allowedUrlPatterns: string[]

  /**
   * Optional user context to send with session API calls (open/heartbeat/close).
   * Reads from localStorage or sessionStorage and picks the specified fields into a `user` object.
   * @example { source: 'sessionStorage', storageKey: 'auth_user', fields: ['username', 'email', 'role'] }
   */
  user?: {
    /** Where to read the user data from */
    source: 'localStorage' | 'sessionStorage'
    /** Storage key that holds the user object (e.g. JSON string) */
    storageKey: string
    /** Field names to pick from the stored object and send as the `user` payload */
    fields: string[]
  }
}

export interface ModuleOptions {
  /**
   * Enable or disable all telemetry collection
   * @default true
   */
  enabled?: boolean

  /**
   * Log events to console for debugging
   * @default false
   */
  debug?: boolean

  /**
   * Percentage of sessions to track (0-1)
   * @default 1.0
   */
  sampleRate?: number

  /**
   * Respect the Do Not Track browser setting
   * @default true
   */
  respectDoNotTrack?: boolean

  /**
   * Application version for filtering events
   */
  appVersion?: string

  /**
   * Environment tag (e.g., 'production', 'staging', 'development')
   * @default 'production'
   */
  environment?: string

  /**
   * Session tracking configuration
   */
  session?: Partial<SessionOptions>
}

export interface ResolvedModuleOptions {
  enabled: boolean
  debug: boolean
  sampleRate: number
  respectDoNotTrack: boolean
  appVersion: string
  environment: string
  session: SessionOptions
}

declare module '@nuxt/schema' {
  interface NuxtConfig {
    veloceTelemetry?: ModuleOptions
  }
  interface NuxtOptions {
    veloceTelemetry?: ModuleOptions
  }
}

declare module 'nuxt/schema' {
  interface NuxtConfig {
    veloceTelemetry?: ModuleOptions
  }
  interface NuxtOptions {
    veloceTelemetry?: ModuleOptions
  }
}

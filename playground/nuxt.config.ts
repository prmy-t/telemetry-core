export default defineNuxtConfig({
  modules: ['../src/module'],
  
  veloceTelemetry: {
    enabled: true,
    debug: true,
    sampleRate: 1.0,
    respectDoNotTrack: false,
    appVersion: '1.0.0',
    environment: 'development',
    session: {
      enabled: true,
      endpoint: '/api/session',
      
      // Session timeout (ends session after this much inactivity)
      timeout: 30 * 60 * 1000,           // 30 minutes
      
      // Heartbeat interval (minimum gap between heartbeats)
      heartbeatInterval: 30 * 1000,      // 30 seconds
      
      // Inactivity timeout (marks user inactive after no interaction)
      inactivityTimeout: 10 * 1000,      // 10 seconds
      
      // API interception settings
      interceptApi: true,
      
      // User tracking configuration
      user: {
        storageKey: 'veloce-user-data',
        source: 'localStorage',
        fields: ['id', 'email', 'name']
      },
      
      // Additional URL patterns to ignore (supports * wildcard)
      // Built-in ignores: /_nuxt/, /_next/, /__vite, .map files
      ignoredUrlPatterns: [
        '/api/health',        // Health check endpoints
        '/api/ping',          // Ping endpoints
        '*.svg',              // SVG files
        '*.png',              // Image files
        '*.jpg',
      ],
      
      // Only intercept these patterns (empty = intercept all non-ignored)
      // Useful for whitelisting specific API paths
      allowedUrlPatterns: []  // e.g., ['/api/*', '/graphql']
    }
  },

  devtools: { enabled: true },

  compatibilityDate: '2024-01-01'
})

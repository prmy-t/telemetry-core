export default defineNuxtConfig({
  modules: ['../src/module'],
  
  telemetryCore: {
    enabled: true,
    debug: true,
    sampleRate: 1.0,
    respectDoNotTrack: false,
    appVersion: '1.0.0',
    environment: 'development',
    session: {
      endpoint: '/api/session',
      timeout: 1800,        // 30 minutes (seconds)
      heartbeatInterval: 30,   // 30 seconds
      inactivityTimeout: 10,   // 10 seconds
      interceptApi: true,
      
      // User tracking configuration
      user: {
        storageKey: 'telemetry-core-user-data',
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

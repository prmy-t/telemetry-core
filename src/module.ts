import { defineNuxtModule, addPlugin, createResolver, addImports } from '@nuxt/kit'
import type { ModuleOptions, ResolvedModuleOptions, SessionOptions } from './types'

export type { ModuleOptions }

const defaultSessionOptions: SessionOptions = {
  endpoint: '/api/session',
  timeout: 1800,        // 30 minutes (seconds)
  heartbeatInterval: 30,
  inactivityTimeout: 10,
  interceptApi: true,
  ignoredUrlPatterns: [],
  allowedUrlPatterns: []
}

function resolveOptions(options: ModuleOptions): ResolvedModuleOptions {
  const userSession = { ...defaultSessionOptions, ...options.session }
  const session = {
    ...userSession,
    timeout: (userSession.timeout ?? 1800) * 1000,
    heartbeatInterval: (userSession.heartbeatInterval ?? 30) * 1000,
    inactivityTimeout: (userSession.inactivityTimeout ?? 10) * 1000
  }

  return {
    enabled: options.enabled ?? true,
    debug: options.debug ?? false,
    sampleRate: options.sampleRate ?? 1.0,
    respectDoNotTrack: options.respectDoNotTrack ?? true,
    appVersion: options.appVersion ?? '',
    environment: options.environment ?? 'production',
    session
  }
}

export default defineNuxtModule<ModuleOptions>({
  meta: {
    name: 'telemetry-core',
    configKey: 'telemetryCore',
    compatibility: {
      nuxt: '^3.0.0'
    }
  },
  defaults: {
    enabled: true,
    debug: false,
    sampleRate: 1.0,
    respectDoNotTrack: true,
    appVersion: '',
    environment: 'production',
    session: {
      endpoint: '/api/session',
      timeout: 1800,
      heartbeatInterval: 30,
      inactivityTimeout: 10,
      interceptApi: true,
      ignoredUrlPatterns: [],
      allowedUrlPatterns: []
    }
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)
    const resolvedOptions = resolveOptions(options)

    if (!resolvedOptions.session.endpoint) {
      console.warn('[telemetry-core] No session endpoint configured.')
    }
    if (resolvedOptions.session.user) {
      console.log('[telemetry-core] session.user configured:', resolvedOptions.session.user.storageKey, resolvedOptions.session.user.fields)
    }

    nuxt.options.runtimeConfig.public.telemetryCore = resolvedOptions

    addPlugin({
      src: resolver.resolve('./runtime/plugin.client'),
      mode: 'client'
    })

    addImports([
      {
        name: 'useTelemetry',
        as: 'useTelemetry',
        from: resolver.resolve('./runtime/composables/useTelemetry')
      }
    ])
  }
})

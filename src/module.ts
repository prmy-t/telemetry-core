import { defineNuxtModule, addPlugin, createResolver, addImports } from '@nuxt/kit'
import type { ModuleOptions, ResolvedModuleOptions, SessionOptions } from './types'

export type { ModuleOptions }

const defaultSessionOptions: SessionOptions = {
  enabled: true,
  endpoint: '/api/session',
  timeout: 30 * 60 * 1000,
  heartbeatInterval: 30 * 1000,
  inactivityTimeout: 10 * 1000,
  interceptApi: true,
  ignoredUrlPatterns: [],
  allowedUrlPatterns: []
}

function resolveOptions(options: ModuleOptions): ResolvedModuleOptions {
  const session: SessionOptions = {
    ...defaultSessionOptions,
    ...options.session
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
    name: 'veloce-telemetry',
    configKey: 'veloceTelemetry',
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
      enabled: true,
      endpoint: '/api/session',
      timeout: 30 * 60 * 1000,
      heartbeatInterval: 30 * 1000,
      inactivityTimeout: 10 * 1000,
      interceptApi: true,
      ignoredUrlPatterns: [],
      allowedUrlPatterns: []
    }
  },
  setup(options, nuxt) {
    const resolver = createResolver(import.meta.url)
    const resolvedOptions = resolveOptions(options)

    if (!resolvedOptions.session.endpoint) {
      console.warn('[veloce-telemetry] No session endpoint configured.')
    }
    if (resolvedOptions.session.user) {
      console.log('[veloce-telemetry] session.user configured:', resolvedOptions.session.user.storageKey, resolvedOptions.session.user.fields)
    }

    nuxt.options.runtimeConfig.public.veloceTelemetry = resolvedOptions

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

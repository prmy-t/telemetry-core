# Telemetry Core

A Nuxt 3 module for **session management only**: session lifecycle, heartbeats, active time, and optional user context. It does **not** track button clicks, route changes, errors, or performance metrics.

## Features

- **Session lifecycle**: Open (page load), heartbeat (on activity), close (page unload)
- **Smart heartbeats**: Triggered when your app makes API calls (if due), not on a fixed timer
- **Active vs inactive**: Uses input events (click, scroll, keydown, etc.) only to decide if the user is “active” for session metrics and active-time accumulation
- **Active time**: Sends how long the user was actually active in each heartbeat/close
- **User context**: Optionally send a `user` object (from localStorage/sessionStorage) with every session request
- **Configurable**: Timeouts, intervals, URL allow/ignore lists
- **Privacy-friendly**: Respects Do Not Track, optional sampling

## Installation

```bash
npm install telemetry-core
```

## Quick Start

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['telemetry-core'],
  
  telemetryCore: {
    session: {
      endpoint: '/api/session'
    }
  }
})
```

That's it! The module will automatically:
1. Open a session on page load
2. Send heartbeats when API calls are made (if 30+ seconds since last)
3. Track user activity and active time
4. Close the session on page unload

## Configuration

```typescript
// nuxt.config.ts
export default defineNuxtConfig({
  modules: ['telemetry-core'],
  
  telemetryCore: {
    // Enable/disable all telemetry
    enabled: true,
    
    // Console logging for debugging
    debug: false,
    
    // Percentage of sessions to track (0-1)
    sampleRate: 1.0,
    
    // Honor browser's Do Not Track setting
    respectDoNotTrack: true,
    
    // App metadata
    appVersion: '1.0.0',
    environment: 'production',
    
    session: {
      endpoint: '/api/session',
      timeout: 1800,        // 30 minutes (seconds)
      heartbeatInterval: 30,   // 30 seconds
      inactivityTimeout: 10,   // 10 seconds
      interceptApi: true,
      
      // URL patterns to ignore (* wildcard supported)
      ignoredUrlPatterns: [
        '/api/health',
        '/api/ping',
        '*.svg',
        '*.png'
      ],
      
      // Whitelist mode - only these URLs trigger heartbeat
      // Empty array = all non-ignored URLs
      allowedUrlPatterns: [],

      // Optional: send user object with session calls (from localStorage/sessionStorage)
      user: {
        source: 'localStorage',           // or 'sessionStorage'
        storageKey: 'telemetry-core-user-data',  // key where you store the user
        fields: ['name', 'email', 'role']
      }
    }
  }
})
```

## User context (session API)

You can send a **user** object with every session request (open, heartbeat, close) by reading from `localStorage` or `sessionStorage`. Useful for associating sessions with logged-in users.

### Configuration

Add `session.user` to your Nuxt config:

```typescript
// nuxt.config.ts
telemetryCore: {
  session: {
    endpoint: '/api/session',
    user: {
      source: 'localStorage',           // or 'sessionStorage'
      storageKey: 'telemetry-core-user-data',  // key where you store the user object
      fields: ['name', 'email', 'role'] // fields to pick from the stored object
    }
  }
}
```

- **source**: `'localStorage'` or `'sessionStorage'`
- **storageKey**: The key that holds the user data (must be a JSON string).
- **fields**: Array of property names to send. Only these keys are included in the `user` payload.

### Storing user data

The value at `storageKey` **must be a JSON string**. Set it with `JSON.stringify()`:

```javascript
// After login – correct
localStorage.setItem('telemetry-core-user-data', JSON.stringify({
  name: 'Jane',
  email: 'jane@example.com',
  role: 'admin'
}))

// Wrong – stores "[object Object]", user will be empty
localStorage.setItem('telemetry-core-user-data', { name: 'Jane', email: '...' })
```

### API payloads

When `session.user` is configured, each session request body includes an optional `user` object:

| Endpoint     | Request body includes |
|-------------|------------------------|
| `POST .../open`      | `user?: { [key: string]: unknown }` |
| `POST .../heartbeat` | `user?: { [key: string]: unknown }` |
| `POST .../close`     | `user?: { [key: string]: unknown }` |

Example (open): `{ sessionId, userAgent, url, ..., user: { name: 'Jane', email: 'jane@example.com', role: 'admin' } }`

With `debug: true`, the module logs user context to the console (e.g. resolved user object or "value is not valid JSON").

## How It Works

### Session Lifecycle

```
Page Load → session/open
    ↓
User Activity + API Call → session/heartbeat (if 30s+ since last)
    ↓
Page Unload → session/close
```

### Heartbeat Logic

Heartbeats are **not** sent on a fixed timer. Instead:

1. User makes an API call (fetch request)
2. Module checks: Is user active? Has 30+ seconds passed since last heartbeat?
3. If yes to both → send heartbeat with activity metrics
4. If no → skip (no unnecessary requests)

### Active vs inactive

The module uses DOM events only to decide if the user is **active** or **inactive** (for active-time and heartbeat behavior). It listens to `keydown`, `scroll`, `mousemove`, `click`, `touchstart` and does not send these as tracked events. After `inactivityTimeout` (default 10s) with no input, the user is marked inactive; heartbeats are paused until they are active again.

## Backend Integration

Your backend needs to implement three endpoints:

### POST `/api/session/open`

Called when session starts.

```typescript
// Request body
{
  sessionId: string,
  userAgent: string,
  language: string,
  referrer: string,
  url: string,
  viewport: { width: number, height: number },
  appVersion?: string,
  environment?: string,
  user?: Record<string, unknown>   // when session.user is configured
}
```

### POST `/api/session/heartbeat`

Called on API activity (when conditions are met).

```typescript
// Request body
{
  sessionId: string,
  pageUrl: string,
  isActive: boolean,
  activeTimeSinceLastHeartbeat: number,  // milliseconds
  totalActiveTime: number,                // milliseconds
  triggeredBy: string,                    // e.g., "api:/api/users"
  user?: Record<string, unknown>         // when session.user is configured
}
```

### POST `/api/session/close`

Called on page unload (via `sendBeacon`).

```typescript
// Request body
{
  sessionId: string,
  sessionDuration: number,    // milliseconds
  totalActiveTime: number,    // milliseconds
  user?: Record<string, unknown>   // when session.user is configured
}
```

### Timestamp Handling

**Important**: The client sends **durations** (milliseconds), not timestamps. Your backend should:
- Record its own `received_at` timestamp for each request
- Use the durations to calculate engagement metrics
- This avoids timezone and clock-sync issues

### Example Backend (Nuxt Server Routes)

```typescript
// server/api/session/open.post.ts
export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  
  await db.sessions.create({
    sessionId: body.sessionId,
    startedAt: new Date(),
    userAgent: body.userAgent,
    // ... other fields
  })
  
  return { success: true }
})

// server/api/session/heartbeat.post.ts
export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  
  await db.sessions.update({
    where: { sessionId: body.sessionId },
    data: {
      lastHeartbeatAt: new Date(),
      totalActiveTime: body.totalActiveTime,
      isActive: body.isActive
    }
  })
  
  return { success: true }
})

// server/api/session/close.post.ts
export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  
  await db.sessions.update({
    where: { sessionId: body.sessionId },
      data: {
        endedAt: new Date(),
        duration: body.sessionDuration,
        totalActiveTime: body.totalActiveTime
      }
  })
  
  return { success: true }
})
```

## Composable API

Access telemetry in your components:

```vue
<script setup>
const telemetry = useTelemetry()

// Get current session ID
const sessionId = telemetry.getSessionId()

// Check if user is currently active
const isActive = telemetry.isUserActive()

// Get timestamp of last heartbeat (0 if never)
const lastHeartbeat = telemetry.getLastHeartbeatAt()

// Get total active time in milliseconds
const activeTime = telemetry.getTotalActiveTime()

// track(), identify(), setContext(), flush() exist for API compatibility but are no-ops (session-only)
</script>
```

## URL Filtering

### Ignored by Default

These URLs are always ignored (framework internals):
- `/_nuxt/*` - Nuxt build files, HMR
- `/_next/*` - Next.js internals
- `/__vite*` - Vite HMR
- `*.map` - Source maps
- Non-HTTP protocols

### Custom Ignore Patterns

```typescript
session: {
  ignoredUrlPatterns: [
    '/api/health',      // Exact match
    '/api/internal/*',  // Wildcard
    '*.svg',            // File extension
    '*.png',
    '/socket.io/*'      // WebSocket endpoints
  ]
}
```

### Whitelist Mode

Only trigger heartbeats for specific API paths:

```typescript
session: {
  allowedUrlPatterns: [
    '/api/*',           // Only /api/ routes
    '/graphql'          // GraphQL endpoint
  ]
}
```

## Privacy

### Do Not Track

By default, the module respects the browser's Do Not Track setting:

```typescript
telemetryCore: {
  respectDoNotTrack: true  // default
}
```

### Sampling

Track only a percentage of sessions:

```typescript
telemetryCore: {
  sampleRate: 0.1  // 10% of sessions
}
```

## TypeScript

The module is fully typed. Import types if needed:

```typescript
import type { 
  ModuleOptions,
  SessionOptions,
  TelemetryInstance 
} from 'telemetry-core'
```

## Development

```bash
# Install dependencies
npm install

# Start playground
npm run dev

# Build module
npm run prepack

# Publish
npm publish
```

## License

MIT

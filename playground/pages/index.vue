<template>
  <div class="home">
    <h1>Telemetry Core - Session Management Test</h1>
    
    <section class="section">
      <h2>Session Info</h2>
      <p><strong>Session ID:</strong> {{ sessionId }}</p>
      <p>
        <strong>User Status:</strong> 
        <span :class="isActive ? 'status-active' : 'status-inactive'">
          {{ isActive ? 'ACTIVE' : 'INACTIVE' }}
        </span>
      </p>
      <p><strong>Total Active Time:</strong> {{ totalActiveTimeDisplay }}</p>
      <p><strong>Last Heartbeat:</strong> {{ lastHeartbeatDisplay }}</p>
      <p><strong>API Calls Made:</strong> {{ apiCallCount }}</p>
    </section>

    <section class="section highlight">
      <h2>User in session payload</h2>
      <p class="hint">Set user data (must be JSON). Then refresh the page or trigger an API call – open/heartbeat/close will include a <code>user</code> object. Check Network tab for <code>/api/session/open</code> or <code>/api/session/heartbeat</code> request payload.</p>
      <div class="button-group">
        <button @click="setTestUser" class="secondary">Set test user (localStorage)</button>
        <button @click="clearTestUser" class="outline">Clear user</button>
      </div>
      <p v-if="userDataSet" class="success">User data set. Refresh the page or click "Make Dummy API Call" below to see <code>user</code> in the next session request.</p>
    </section>

    <section class="section highlight">
      <h2>Test API Interception</h2>
      <p class="hint">Click the button to make an API call. Heartbeat will be sent if 30+ seconds since last heartbeat.</p>
      <div class="button-group">
        <button @click="makeDummyApiCall" class="primary">Make Dummy API Call</button>
        <button @click="makeMultipleApiCalls">Make 5 API Calls</button>
      </div>
      <div v-if="lastApiResponse" class="response">
        <strong>Last Response:</strong> {{ lastApiResponse }}
      </div>
    </section>

    <section class="section">
      <h2>API Payload Structure</h2>
      <p class="hint">No timestamps sent - server adds its own. Only durations are sent:</p>
      <pre class="code-block">
// Heartbeat Payload (activity metrics only)
{
  sessionId: "abc123",
  pageUrl: "/",
  isActive: true,
  activeTimeSinceLastHeartbeat: 25000,  // ms active since last heartbeat
  totalActiveTime: 120000,               // ms total active in session
  triggeredBy: "api:/api/dummy"
}

// Close Payload (session summary)
{
  sessionId: "abc123",
  sessionDuration: 300000,  // ms since session started
  totalActiveTime: 180000   // ms user was actually active
}</pre>
    </section>

    <section class="section">
      <h2>Configurable Options (nuxt.config.ts)</h2>
      <pre class="code-block">
telemetryCore: {
  session: {
    // Minimum gap between heartbeats
    heartbeatInterval: 30 * 1000,      // 30 seconds
    
    // User marked inactive after no interaction
    inactivityTimeout: 10 * 1000,      // 10 seconds
    
    // Session ends after this much total inactivity
    timeout: 30 * 60 * 1000,           // 30 minutes
    
    // Enable/disable API interception
    interceptApi: true,
    
    // Additional URL patterns to ignore (* wildcard supported)
    ignoredUrlPatterns: ['/api/health', '*.svg'],
    
    // Whitelist patterns (empty = all non-ignored)
    allowedUrlPatterns: ['/api/*']     // only /api/* triggers heartbeat
  }
}</pre>
    </section>

    <section class="section">
      <h2>Test Instructions</h2>
      <ol>
        <li>Watch "Total Active Time" increase while you're active</li>
        <li>Stop interacting for 10s - time stops accumulating</li>
        <li>Move mouse - time starts accumulating again</li>
        <li>Make API calls to see heartbeat with active time data</li>
        <li>Close page to see session close with total active time</li>
      </ol>
    </section>

    <section class="section">
      <h2>Navigation</h2>
      <NuxtLink to="/about">Go to About Page</NuxtLink>
    </section>
  </div>
</template>

<script setup lang="ts">
const telemetry = useTelemetry()

const sessionId = ref(telemetry.getSessionId())
const isActive = ref(telemetry.isUserActive())
const apiCallCount = ref(0)
const lastApiResponse = ref('')
const lastHeartbeatDisplay = ref('Never')
const totalActiveTimeDisplay = ref('0s')
const userDataSet = ref(false)

const USER_STORAGE_KEY = 'telemetry-core-user-data'

function setTestUser() {
  const data = { name: 'pramey', email: 'pthumar@gmail.com' }
  localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(data))
  userDataSet.value = true
  console.log('[Test] Set', USER_STORAGE_KEY, data)
}

function clearTestUser() {
  localStorage.removeItem(USER_STORAGE_KEY)
  userDataSet.value = false
}

function checkUserData() {
  try {
    const raw = localStorage.getItem(USER_STORAGE_KEY)
    userDataSet.value = !!(raw && JSON.parse(raw) && Object.keys(JSON.parse(raw)).length > 0)
  } catch {
    userDataSet.value = false
  }
}

let statusInterval: ReturnType<typeof setInterval> | null = null

function formatDuration(ms: number): string {
  const seconds = Math.floor(ms / 1000)
  if (seconds < 60) return `${seconds}s`
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ${seconds % 60}s`
}

function formatTimeSince(timestamp: number): string {
  if (timestamp === 0) return 'Never'
  const seconds = Math.floor((Date.now() - timestamp) / 1000)
  if (seconds < 60) return `${seconds}s ago`
  const minutes = Math.floor(seconds / 60)
  return `${minutes}m ${seconds % 60}s ago`
}

async function makeDummyApiCall() {
  try {
    apiCallCount.value++
    const response = await fetch('/api/dummy')
    const data = await response.json()
    lastApiResponse.value = JSON.stringify(data)
    console.log('[Test] API call response:', data)
  } catch (error) {
    console.error('[Test] API call failed:', error)
    lastApiResponse.value = 'Error: ' + (error as Error).message
  }
}

async function makeMultipleApiCalls() {
  for (let i = 0; i < 5; i++) {
    await makeDummyApiCall()
    await new Promise(resolve => setTimeout(resolve, 100))
  }
}

function updateStatus() {
  isActive.value = telemetry.isUserActive()
  sessionId.value = telemetry.getSessionId()
  lastHeartbeatDisplay.value = formatTimeSince(telemetry.getLastHeartbeatAt())
  totalActiveTimeDisplay.value = formatDuration(telemetry.getTotalActiveTime())
}

onMounted(() => {
  checkUserData()
  console.log('[Test] Page mounted, session ID:', telemetry.getSessionId())
  statusInterval = setInterval(() => {
    updateStatus()
  }, 500)
})

onUnmounted(() => {
  if (statusInterval) {
    clearInterval(statusInterval)
  }
})
</script>

<style scoped>
.home {
  max-width: 800px;
  margin: 0 auto;
  padding: 2rem;
}

h1 {
  margin-bottom: 1rem;
  color: #2c3e50;
}

.section {
  margin: 2rem 0;
  padding: 1.5rem;
  background: #f9f9f9;
  border-radius: 8px;
}

.section.highlight {
  background: #e3f2fd;
  border: 2px solid #2196F3;
}

.section h2 {
  margin-bottom: 1rem;
  font-size: 1.25rem;
}

.button-group {
  display: flex;
  flex-wrap: wrap;
  gap: 0.5rem;
  margin-bottom: 1rem;
}

button {
  padding: 0.75rem 1.5rem;
  border: none;
  border-radius: 4px;
  background: #4CAF50;
  color: white;
  cursor: pointer;
  font-size: 1rem;
  transition: background-color 0.2s;
}

button:hover {
  background: #45a049;
}

button.primary {
  background: #2196F3;
  font-weight: bold;
}

button.primary:hover {
  background: #1976D2;
}

button.secondary {
  background: #9C27B0;
}

button.secondary:hover {
  background: #7B1FA2;
}

button.outline {
  background: transparent;
  color: #666;
  border: 1px solid #999;
}

button.outline:hover {
  background: #f0f0f0;
}

.success {
  color: #2E7D32;
  font-size: 0.9rem;
  margin-top: 0.5rem;
}

.status-active {
  color: #4CAF50;
  font-weight: bold;
  padding: 0.25rem 0.5rem;
  background: #e8f5e9;
  border-radius: 4px;
}

.status-inactive {
  color: #f44336;
  font-weight: bold;
  padding: 0.25rem 0.5rem;
  background: #ffebee;
  border-radius: 4px;
}

.hint {
  color: #666;
  font-size: 0.9rem;
  margin-bottom: 1rem;
}

.response {
  margin-top: 1rem;
  padding: 0.75rem;
  background: #fff;
  border-radius: 4px;
  font-family: monospace;
  font-size: 0.9rem;
  word-break: break-all;
}

.code-block {
  background: #263238;
  color: #aed581;
  padding: 1rem;
  border-radius: 4px;
  font-family: monospace;
  font-size: 0.85rem;
  overflow-x: auto;
  white-space: pre;
}

code {
  background: #e8e8e8;
  padding: 0.2rem 0.4rem;
  border-radius: 3px;
  font-family: monospace;
}

ol {
  margin-left: 1.5rem;
}

li {
  margin: 0.5rem 0;
}

a {
  color: #4CAF50;
  text-decoration: none;
}

a:hover {
  text-decoration: underline;
}
</style>

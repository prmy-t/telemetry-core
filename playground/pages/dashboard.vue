<template>
  <div class="dashboard">
    <h1>Telemetry Dashboard</h1>
    <p>Real-time view of telemetry events (check browser console for all events)</p>

    <div class="stats-grid">
      <div class="stat-card">
        <div class="stat-value">{{ stats.total }}</div>
        <div class="stat-label">Total Events</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.pageviews }}</div>
        <div class="stat-label">Page Views</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.interactions }}</div>
        <div class="stat-label">Interactions</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.errors }}</div>
        <div class="stat-label">Errors</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.custom }}</div>
        <div class="stat-label">Custom Events</div>
      </div>
      <div class="stat-card">
        <div class="stat-value">{{ stats.performance }}</div>
        <div class="stat-label">Performance</div>
      </div>
    </div>

    <section class="section">
      <div class="section-header">
        <h2>Recent Events</h2>
        <button @click="clearEvents" class="clear-btn">Clear</button>
      </div>
      
      <div class="events-list">
        <div v-if="events.length === 0" class="empty-state">
          No events captured yet. Navigate around the app to see events appear here.
        </div>
        
        <div 
          v-for="(event, index) in events" 
          :key="index" 
          class="event-item"
          :class="event.type"
        >
          <div class="event-header">
            <span class="event-type">{{ event.type }}</span>
            <span class="event-name">{{ event.name }}</span>
            <span class="event-time">{{ formatTime(event.timestamp) }}</span>
          </div>
          <div class="event-details">
            <pre>{{ JSON.stringify(event.data, null, 2) }}</pre>
          </div>
        </div>
      </div>
    </section>

    <section class="section">
      <h2>Session Info</h2>
      <div class="info-grid">
        <div class="info-item">
          <strong>Session ID:</strong>
          <code>{{ sessionId }}</code>
        </div>
        <div class="info-item">
          <strong>Page Path:</strong>
          <code>{{ currentPath }}</code>
        </div>
        <div class="info-item">
          <strong>Viewport:</strong>
          <code>{{ viewport.width }} x {{ viewport.height }}</code>
        </div>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
const { getSessionId, track } = useTelemetry()

const sessionId = ref(getSessionId())
const currentPath = ref('')
const viewport = reactive({ width: 0, height: 0 })

interface CapturedEvent {
  type: string
  name: string
  timestamp: number
  data: Record<string, unknown>
}

const events = ref<CapturedEvent[]>([])

const stats = computed(() => {
  const counts = {
    total: events.value.length,
    pageviews: 0,
    interactions: 0,
    errors: 0,
    custom: 0,
    performance: 0
  }
  
  events.value.forEach(event => {
    switch (event.type) {
      case 'pageview':
        counts.pageviews++
        break
      case 'interaction':
        counts.interactions++
        break
      case 'error':
        counts.errors++
        break
      case 'performance':
        counts.performance++
        break
      case 'custom':
        counts.custom++
        break
    }
  })
  
  return counts
})

function formatTime(timestamp: number) {
  return new Date(timestamp).toLocaleTimeString()
}

function clearEvents() {
  events.value = []
  track('dashboard_events_cleared')
}

onMounted(() => {
  currentPath.value = window.location.pathname
  viewport.width = window.innerWidth
  viewport.height = window.innerHeight

  const originalLog = console.log
  console.log = (...args) => {
    originalLog.apply(console, args)
    
    if (args[0]?.includes?.('[veloce-telemetry]')) {
      const logMessage = args[0] as string
      
      if (logMessage.includes('Custom event:')) {
        events.value.unshift({
          type: 'custom',
          name: args[1] || 'unknown',
          timestamp: Date.now(),
          data: args[2] || {}
        })
      } else if (logMessage.includes('Performance:')) {
        events.value.unshift({
          type: 'performance',
          name: args[1]?.name || 'metric',
          timestamp: Date.now(),
          data: args[1] || {}
        })
      } else if (logMessage.includes('Pageview:')) {
        events.value.unshift({
          type: 'pageview',
          name: 'page_view',
          timestamp: Date.now(),
          data: args[1] || {}
        })
      } else if (logMessage.includes('Error:')) {
        events.value.unshift({
          type: 'error',
          name: 'error',
          timestamp: Date.now(),
          data: args[1] || {}
        })
      } else if (logMessage.includes('Interaction:')) {
        events.value.unshift({
          type: 'interaction',
          name: args[1]?.interactionType || 'interaction',
          timestamp: Date.now(),
          data: args[1] || {}
        })
      }
    }
  }

  track('dashboard_viewed')
})
</script>

<style scoped>
.dashboard {
  max-width: 1000px;
}

h1 {
  margin-bottom: 0.5rem;
  color: #2c3e50;
}

h1 + p {
  color: #666;
  margin-bottom: 2rem;
}

.stats-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 1rem;
  margin-bottom: 2rem;
}

.stat-card {
  background: #fff;
  border: 1px solid #e0e0e0;
  border-radius: 8px;
  padding: 1.25rem;
  text-align: center;
}

.stat-value {
  font-size: 2rem;
  font-weight: 700;
  color: #2196F3;
}

.stat-label {
  font-size: 0.875rem;
  color: #666;
  margin-top: 0.25rem;
}

.section {
  margin: 2rem 0;
  padding: 1.5rem;
  background: #f9f9f9;
  border-radius: 8px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 1rem;
}

.section h2 {
  margin: 0;
  font-size: 1.25rem;
}

.clear-btn {
  padding: 0.5rem 1rem;
  border: none;
  border-radius: 4px;
  background: #f44336;
  color: white;
  cursor: pointer;
  font-size: 0.875rem;
}

.clear-btn:hover {
  background: #d32f2f;
}

.events-list {
  max-height: 500px;
  overflow-y: auto;
}

.empty-state {
  padding: 2rem;
  text-align: center;
  color: #999;
}

.event-item {
  background: white;
  border: 1px solid #e0e0e0;
  border-radius: 4px;
  margin-bottom: 0.75rem;
  overflow: hidden;
}

.event-item.pageview {
  border-left: 4px solid #4CAF50;
}

.event-item.interaction {
  border-left: 4px solid #2196F3;
}

.event-item.error {
  border-left: 4px solid #f44336;
}

.event-item.custom {
  border-left: 4px solid #9C27B0;
}

.event-item.performance {
  border-left: 4px solid #FF9800;
}

.event-header {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.75rem;
  background: #fafafa;
  border-bottom: 1px solid #eee;
}

.event-type {
  font-size: 0.75rem;
  font-weight: 600;
  text-transform: uppercase;
  padding: 0.25rem 0.5rem;
  border-radius: 3px;
  background: #e0e0e0;
}

.event-item.pageview .event-type { background: #C8E6C9; color: #2E7D32; }
.event-item.interaction .event-type { background: #BBDEFB; color: #1565C0; }
.event-item.error .event-type { background: #FFCDD2; color: #C62828; }
.event-item.custom .event-type { background: #E1BEE7; color: #7B1FA2; }
.event-item.performance .event-type { background: #FFE0B2; color: #E65100; }

.event-name {
  font-weight: 500;
  flex: 1;
}

.event-time {
  font-size: 0.75rem;
  color: #999;
}

.event-details {
  padding: 0.75rem;
}

.event-details pre {
  margin: 0;
  font-size: 0.8rem;
  white-space: pre-wrap;
  word-break: break-all;
}

.info-grid {
  display: grid;
  gap: 0.75rem;
}

.info-item {
  display: flex;
  gap: 0.5rem;
  align-items: baseline;
}

.info-item code {
  background: #e8e8e8;
  padding: 0.25rem 0.5rem;
  border-radius: 3px;
  font-size: 0.875rem;
}
</style>

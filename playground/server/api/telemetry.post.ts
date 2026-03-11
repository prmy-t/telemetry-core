export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log('📊 TELEMETRY EVENTS RECEIVED')
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━')
  console.log(`Timestamp: ${new Date().toISOString()}`)
  console.log(`Events count: ${Array.isArray(body) ? body.length : 1}`)
  console.log('─────────────────────────────────────────────────────────')
  
  const events = Array.isArray(body) ? body : [body]
  
  events.forEach((telemetryEvent, index) => {
    console.log(`\n[Event ${index + 1}] ${telemetryEvent.type?.toUpperCase() || 'UNKNOWN'}`)
    console.log(`  Name: ${telemetryEvent.name || 'N/A'}`)
    console.log(`  Session: ${telemetryEvent.sessionId || 'N/A'}`)
    console.log(`  Page: ${telemetryEvent.page?.path || 'N/A'}`)
    
    if (telemetryEvent.userId) {
      console.log(`  User: ${telemetryEvent.userId}`)
    }
    
    if (telemetryEvent.data && Object.keys(telemetryEvent.data).length > 0) {
      console.log('  Data:', JSON.stringify(telemetryEvent.data, null, 4).split('\n').join('\n    '))
    }
  })
  
  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n')
  
  return {
    success: true,
    received: events.length,
    timestamp: Date.now()
  }
})

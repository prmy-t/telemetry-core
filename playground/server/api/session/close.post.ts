export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const serverTimestamp = new Date().toISOString()
  
  const formatDuration = (ms: number) => {
    const seconds = Math.floor(ms / 1000)
    if (seconds < 60) return `${seconds}s`
    const minutes = Math.floor(seconds / 60)
    return `${minutes}m ${seconds % 60}s`
  }
  
  console.log('\n[Session API] ====== CLOSE ======')
  console.log('[Session API] Server Timestamp:', serverTimestamp)
  console.log('[Session API] Session ID:', body.sessionId)
  console.log('[Session API] Session Duration:', formatDuration(body.sessionDuration || 0))
  console.log('[Session API] Total Active Time:', formatDuration(body.totalActiveTime || 0))
  
  const activePercent = body.sessionDuration > 0 
    ? Math.round((body.totalActiveTime / body.sessionDuration) * 100) 
    : 0
  console.log('[Session API] Active Percentage:', activePercent + '%')
  if (body.user && Object.keys(body.user).length > 0) {
    console.log('[Session API] User:', body.user)
  }
  console.log('[Session API] ====================\n')
  
  return { 
    success: true, 
    action: 'close', 
    sessionId: body.sessionId,
    serverTimestamp
  }
})

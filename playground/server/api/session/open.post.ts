export default defineEventHandler(async (event) => {
  const body = await readBody(event)
  const serverTimestamp = new Date().toISOString()
  
  console.log('\n[Session API] ====== OPEN ======')
  console.log('[Session API] Server Timestamp:', serverTimestamp)
  console.log('[Session API] Session ID:', body.sessionId)
  console.log('[Session API] User Agent:', body.userAgent?.substring(0, 50) + '...')
  console.log('[Session API] URL:', body.url)
  console.log('[Session API] Referrer:', body.referrer || '(none)')
  console.log('[Session API] Viewport:', body.viewport?.width, 'x', body.viewport?.height)
  console.log('[Session API] App Version:', body.appVersion)
  console.log('[Session API] Environment:', body.environment)
  if (body.user && Object.keys(body.user).length > 0) {
    console.log('[Session API] User:', body.user)
  }
  console.log('[Session API] ==================\n')
  
  return { 
    success: true, 
    action: 'open', 
    sessionId: body.sessionId,
    serverTimestamp 
  }
})

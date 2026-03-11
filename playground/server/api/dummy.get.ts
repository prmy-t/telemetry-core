export default defineEventHandler(async (event) => {
  console.log('[Dummy API] Request received at', new Date().toISOString())
  
  return { 
    success: true, 
    message: 'Dummy API response',
    timestamp: Date.now()
  }
})

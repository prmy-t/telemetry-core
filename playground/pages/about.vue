<template>
  <div class="about">
    <h1>About Page</h1>
    <p>This page helps test navigation tracking in the veloce-telemetry module.</p>
    
    <section class="section">
      <h2>Navigation Test</h2>
      <p>Navigate between pages to see pageview events being tracked.</p>
      <p>Check the browser console for telemetry debug logs.</p>
    </section>

    <section class="section">
      <h2>Links</h2>
      <div class="links">
        <NuxtLink to="/">Go to Home</NuxtLink>
        <NuxtLink to="/contact">Go to Contact</NuxtLink>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
const { track } = useTelemetry()

onMounted(() => {
  track('about_page_mounted', {
    timestamp: new Date().toISOString()
  })
})
</script>

<style scoped>
.about {
  max-width: 800px;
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

.section h2 {
  margin-bottom: 1rem;
  font-size: 1.25rem;
}

.links {
  display: flex;
  gap: 1rem;
}

.links a {
  padding: 0.75rem 1.5rem;
  background: #2196F3;
  color: white;
  text-decoration: none;
  border-radius: 4px;
  transition: background-color 0.2s;
}

.links a:hover {
  background: #1976D2;
}
</style>

<template>
  <div>
    <nav class="navbar">
      <div class="nav-brand">Veloce Telemetry</div>
      <div class="nav-links">
        <NuxtLink to="/">Home</NuxtLink>
        <NuxtLink to="/about">About</NuxtLink>
        <NuxtLink to="/contact">Contact</NuxtLink>
        <NuxtLink to="/dashboard" class="dashboard-link">Dashboard</NuxtLink>
      </div>
    </nav>
    <main class="main">
      <NuxtPage />
    </main>
  </div>
</template>

<style>
* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, sans-serif;
  line-height: 1.6;
  color: #333;
}

.navbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 1rem 2rem;
  background: #1a1a2e;
  border-bottom: 1px solid #16213e;
}

.nav-brand {
  font-weight: 700;
  font-size: 1.25rem;
  color: #4fc3f7;
}

.nav-links {
  display: flex;
  gap: 0.5rem;
}

.navbar a {
  color: #e0e0e0;
  text-decoration: none;
  padding: 0.5rem 1rem;
  border-radius: 4px;
  transition: all 0.2s;
}

.navbar a:hover {
  background: rgba(255, 255, 255, 0.1);
  color: white;
}

.navbar a.router-link-active {
  background: #4fc3f7;
  color: #1a1a2e;
}

.navbar a.dashboard-link {
  background: rgba(76, 175, 80, 0.2);
  border: 1px solid #4CAF50;
  color: #81C784;
}

.navbar a.dashboard-link:hover {
  background: rgba(76, 175, 80, 0.3);
}

.navbar a.dashboard-link.router-link-active {
  background: #4CAF50;
  color: white;
}

.main {
  padding: 2rem;
  max-width: 1200px;
  margin: 0 auto;
}
</style>

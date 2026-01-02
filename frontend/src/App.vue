<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="brand">ProgTalk</div>
      <nav class="nav">
        <RouterLink to="/login">Login</RouterLink>
        <RouterLink to="/topics">Topics</RouterLink>
      </nav>
    </header>

    <main class="app-main">
      <RouterView />
    </main>
  </div>
</template>

<script setup>
import { computed } from 'vue'
import { state } from './state'

const isAdmin = computed(() => state.user && state.user.role === 'admin')
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="brand">ProgTalk</div>
      <nav class="nav">
        <RouterLink to="/login">Login</RouterLink>
        <RouterLink to="/topics">Topics</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin">Admin</RouterLink>
      </nav>
    </header>

    <main class="app-main">
      <RouterView />
    </main>
  </div>
</template>

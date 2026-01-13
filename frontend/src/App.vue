<script setup>
import { computed,watch,onBeforeMount ,watchEffect} from 'vue'
import { state } from './state'
import { socket } from './socket'

const isAdmin = computed(() => state.user && state.user.role === 'admin')
const isLoggedIn = computed(() => !!state.user)


watchEffect(()=>{
  if(isAdmin.value){
    if(!socket.connected)socket.connect()
    socket.emit('join-admin')
  }
  else if(socket.connected){
    socket.disconnect()
  }
})

</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="brand">ProgTalk</div>
      <nav class="nav">
        <RouterLink to="/login">Login</RouterLink>
        <RouterLink to="/topics">Topics</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin">Admin</RouterLink>
        <RouterLink v-if="isLoggedIn" to="/settings">Settings</RouterLink>

      </nav>
    </header>

    <main class="app-main">
      <RouterView />
    </main>
  </div>
</template>

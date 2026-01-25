<script setup>
import { computed,watch,onBeforeMount ,watchEffect} from 'vue'
import { useRouter } from 'vue-router'
import { state } from './state'
import { socket } from './socket'
import axios from 'axios'

const router = useRouter()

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

async function logout() {
  try {
    await axios.post('/auth/logout')
    state.user = null
    router.push('/login')
  } catch (error) {
    console.error('Logout failed:', error)
  }
}
</script>

<template>
  <div class="app-shell">
    <header class="app-header">
      <div class="brand">ProgTalk</div>
      <nav class="nav">
        <RouterLink v-if="!isLoggedIn" to="/login">Login</RouterLink>
        <RouterLink to="/topics">Topics</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin">Admin</RouterLink>
        <RouterLink v-if="isLoggedIn" to="/settings">Settings</RouterLink>
        <a v-if="isLoggedIn" href="#" @click.prevent="logout">Logout</a>
      </nav>
    </header>

    <main class="app-main">
      <RouterView />
    </main>
  </div>
</template>

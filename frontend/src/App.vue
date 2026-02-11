<script setup>
import { computed,watch,onBeforeMount ,watchEffect, onMounted, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { state } from './state'
import { socket } from './socket'
import axios from 'axios'
import ToastContainer from './components/ToastContainer.vue'

const router = useRouter()

onBeforeMount(() => {
  state.fetchUser()
})

const isAdmin = computed(() => state.user && state.user.role === 'admin')
const isLoggedIn = computed(() => !!state.user)



watchEffect(() => {
  if (isAdmin.value) {
    if (!socket.connected) socket.connect()
    socket.emit('join-admin')
  }
})

socket.on('connect', () => {
  if (isAdmin.value) socket.emit('join-admin')
})

function handleGlobalNotification(msg) {
  if (isAdmin.value) {
    state.addNotification(msg)
  }
}

function onReg(user) {
  handleGlobalNotification(`New registration: ${user.email || 'Unknown'}`)
}
function onApprove(user) {
  handleGlobalNotification(`User approved: ${user.email || 'Unknown'}`)
}

onMounted(() => {
  socket.on('admin:registration', onReg)
  socket.on('admin:registration-approved', onApprove)
})

onBeforeUnmount(() => {
  socket.off('admin:registration', onReg)
  socket.off('admin:registration-approved', onApprove)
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
        <RouterLink v-if="isAdmin" to="/admin" class="relative">
          Admin
          <span v-if="state.unreadCount > 0" class="badge-dot"></span>
        </RouterLink>
        <RouterLink v-if="isLoggedIn" to="/settings">Settings</RouterLink>
        <a v-if="isLoggedIn" href="#" @click.prevent="logout">Logout</a>
      </nav>
    </header>

    <main class="app-main">
      <RouterView />
    </main>

    <ToastContainer />
  </div>
</template>

<style scoped>
.relative {
  position: relative;
}
.badge-dot {
  position: absolute;
  top: -2px;
  right: -6px;
  width: 8px;
  height: 8px;
  background-color: red;
  border-radius: 50%;
}
</style>

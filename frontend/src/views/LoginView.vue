<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { state } from '../state'

const router = useRouter()

const username = ref('')
const password = ref('')
const email = ref('')

const status = ref('Not logged in.')
const statusError = ref(false)
const loading = ref(false)

function setStatus(message, isError = false) {
  status.value = message
  statusError.value = isError
}

async function login() {
  loading.value = true
  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        username: username.value,
        password: password.value,
      }),
    })
    state.user = data.user
    setStatus(`Logged in as ${data.user.username}.`)
    console.log(data.user)

    if(data.user.isActive && data.user.registrationStatus === 'approved'){
      router.push('/topics')
    }else{
      setStatus('Your account is not active. Please wait for approval.')
    }
  } catch (error) {
    setStatus(error.message, true)
  } finally {
    loading.value = false
  }
}

async function register() {
  loading.value = true
  try {
    await api('/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        username: username.value,
        email: email.value,
        password: password.value,
      }),
    })
    setStatus('Registered. You can log in now.')
  } catch (error) {
    setStatus(error.message, true)
  } finally {
    loading.value = false
  }
}

async function logout() {
  try {
    await api('/auth/logout', { method: 'POST' })
    state.user = null
    setStatus('Logged out.')
  } catch (error) {
    setStatus(error.message, true)
  }
}
</script>

<template>
  <div class="panel">
    <h1>Login</h1>
    <p class="muted">Session login for ProgTalk.</p>

    <form class="stack" @submit.prevent="login">
      <label class="label">
        Username
        <input v-model="username" autocomplete="username" required />
      </label>

      <label class="label">
        Password
        <input v-model="password" type="password" autocomplete="current-password" required />
      </label>

      <button class="btn" type="submit" :disabled="loading">Log in</button>
      <button class="btn ghost" type="button" @click="logout">Log out</button>
    </form>

    <div class="divider"></div>

    <h2>Register</h2>
    <form class="stack" @submit.prevent="register">
      <label class="label">
        Email
        <input v-model="email" type="email" autocomplete="email" required />
      </label>
      <label class="label">
        Username
        <input v-model="username" required />
      </label>
      <label class="label">
        Password
        <input v-model="password" type="password" required />
      </label>
      <button class="btn" type="submit" :disabled="loading">Register</button>
    </form>

    <div class="status" :class="{ error: statusError }">{{ status }}</div>
  </div>
</template>

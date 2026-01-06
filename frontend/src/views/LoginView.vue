<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api'
import { state } from '../state'

const router = useRouter()



const loginEmail=ref("")
const loginPassword=ref('')
const registerEmail=ref('')
const registerUsername=ref('')
const registerPassword=ref("")
const registerConfirm=ref("")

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
        email: loginEmail.value,
        password: loginPassword.value,
      }),
    })
    state.user = data.user
    setStatus(`Logged in as ${data.user.username}.`)
    console.log(data.user)

    if(data.user.isActive && data.user.registrationStatus === 'approved'){
      router.push('/topics')
    }else{
      router.push('/waiting')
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
        username: registerUsername.value,
        email: registerEmail.value,
        password: registerPassword.value,
        confirmPassword:registerConfirm.value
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
        Email
        <input v-model="loginEmail" type="email" autocomplete="username" required />

      </label>

      <label class="label">
        Password
        <input v-model="loginPassword" type="password" autocomplete="current-password" required />
      </label>

      <button class="btn" type="submit" :disabled="loading">Log in</button>
      <button class="btn ghost" type="button" @click="logout">Log out</button>
    </form>

    <div class="divider"></div>

    <h2>Register</h2>
    <form class="stack" @submit.prevent="register">
      <label class="label">
        Email
        <input v-model="registerEmail" type="email" autocomplete="email" required />
      </label>
      <label class="label">
        Username
        <input v-model="registerUsername" required />
      </label>
      <label class="label">
        Password
        <input v-model="registerPassword" type="password" required />
      </label>
      <label class="label">
        Confirm Password
        <input v-model="registerConfirm" type="password" required />
      </label>
      <button class="btn" type="submit" :disabled="loading">Register</button>
    </form>

    <div class="status" :class="{ error: statusError }">{{ status }}</div>
  </div>
</template>

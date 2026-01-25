<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import axios from 'axios'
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
const mode = ref('login')

function setStatus(message, isError = false) {
  status.value = message
  statusError.value = isError
}

async function login() {
  loading.value = true
  try {
    const { data } = await axios.post('/auth/login', {
      email: loginEmail.value,
      password: loginPassword.value,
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
    const message = error.response?.data?.message || error.response?.data?.error || error.message
    setStatus(message, true)
  } finally {
    loading.value = false
  }
}

async function register() {
  loading.value = true
  try {
    await axios.post('/auth/register', {
      username: registerUsername.value,
      email: registerEmail.value,
      password: registerPassword.value,
      confirmPassword: registerConfirm.value,
    })
    setStatus('Registered. You can log in now.')
    mode.value = 'login'
  } catch (error) {
    const message = error.response?.data?.message || error.response?.data?.error || error.message
    setStatus(message, true)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="panel">
    <div v-if="mode === 'login'">
      <h1>Login</h1>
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
      </form>
      <div class="muted mt-2">
        Don't have an account? <a href="#" @click.prevent="mode = 'register'">Register here</a>
      </div>
    </div>

    <div v-if="mode === 'register'">
      <h1>Register</h1>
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
       <div class="muted mt-2">
        Already have an account? <a href="#" @click.prevent="mode = 'login'">Log in here</a>
      </div>
    </div>

    <div class="status" :class="{ error: statusError }">{{ status }}</div>
  </div>
</template>

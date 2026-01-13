<script setup>
import { ref } from 'vue'
import axios from 'axios'

const oldPassword = ref('')
const newPassword = ref('')
const status = ref('')
const statusError = ref(false)
const loading = ref(false)

async function changePassword() {
  loading.value = true
  status.value = ''
  statusError.value = false
  try {
    await axios.patch('/users/password', {
      oldPassword: oldPassword.value,
      newPassword: newPassword.value,
    })
    status.value = 'Password updated.'
    oldPassword.value = ''
    newPassword.value = ''
  } catch (err) {
    status.value = err.response?.data?.message || err.response?.data?.error || err.message
    statusError.value = true
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="panel">
    <h1>Settings</h1>
    <p class="muted">Manage your account.</p>

    <h2>Change password</h2>
    <form class="stack" @submit.prevent="changePassword">
      <label class="label">
        Current password
        <input v-model="oldPassword" type="password" autocomplete="current-password" required />
      </label>
      <label class="label">
        New password
        <input v-model="newPassword" type="password" autocomplete="new-password" required />
      </label>
      <button class="btn" type="submit" :disabled="loading">Update password</button>
    </form>

    <div v-if="status" class="status" :class="{ error: statusError }">{{ status }}</div>
  </div>
</template>

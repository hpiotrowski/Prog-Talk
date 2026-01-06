<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { api } from '../api'
import {socket} from '../socket'

const pendingUsers = ref([])
const stats = ref(null)
const error = ref('')
const loading = ref(false)



async function loadPending() {
  const data = await api('/admin/registrations?status=pending')
  pendingUsers.value = Array.isArray(data.users) ? data.users : []
}

async function loadStats() {
  stats.value = await api('/admin/stats')
}

async function approve(id) {
  await api(`/admin/registrations/${id}/approve`, { method: 'POST' })
  await loadPending()
}

async function reject(id) {
  await api(`/admin/registrations/${id}/reject`, { method: 'POST' })
  await loadPending()
}

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    await Promise.all([loadPending(), loadStats()])
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

onMounted(()=>{
  refresh();
  socket.on('admin:registration',refresh)
  socket.on('admin:registration-approved',refresh)
})
onBeforeUnmount(()=>{
  socket.off('admin:registration',refresh)
  socket.off('admin:registration-approved',refresh)

})
</script>

<template>
  <div class="panel">
    <div class="topic-header">
      <div>
        <h1>Admin panel</h1>
        <p class="muted">Review registrations and see basic stats.</p>
      </div>
      <button class="btn ghost" type="button" @click="refresh">Refresh</button>
    </div>

    <div v-if="error" class="status error">{{ error }}</div>

    <section class="section">
      <h2>Pending registrations</h2>
      <div v-if="loading" class="muted">Loading...</div>
      <div v-else-if="pendingUsers.length === 0" class="muted">No pending users.</div>
      <div v-else class="list">
        <div v-for="user in pendingUsers" :key="user._id" class="card">
          <div><strong>{{ user.username }}</strong> — {{ user.email }}</div>
          <div class="toolbar">
            <button class="btn" type="button" @click="approve(user._id)">Approve</button>
            <button class="btn ghost" type="button" @click="reject(user._id)">Reject</button>
          </div>
        </div>
      </div>
    </section>

    <div class="divider"></div>

    <section class="section">
      <h2>Stats</h2>
      <div v-if="!stats" class="muted">No stats loaded.</div>
      <div v-else class="list">
        <div class="card">Users: {{ stats.usersCount }}</div>
        <div class="card">Topics: {{ stats.topicsCount }}</div>
        <div class="card">Posts: {{ stats.postsCount }}</div>
        <div v-if="stats.topTopics && stats.topTopics.length" class="card">
          <strong>Top topics</strong>
          <ul>
            <li v-for="topic in stats.topTopics" :key="topic._id">
              {{ topic.name }} (likes: {{ topic.likesCount }})
            </li>
          </ul>
        </div>
      </div>
    </section>
  </div>
</template>

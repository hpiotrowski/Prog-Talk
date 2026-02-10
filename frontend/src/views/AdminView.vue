<script setup>
import { ref, onMounted, onBeforeUnmount } from 'vue'
import axios from 'axios'
import { socket } from '../socket'
import { state } from '../state'
import AdminNotifications from '../components/admin/AdminNotifications.vue'
import AdminRegistrations from '../components/admin/AdminRegistrations.vue'
import AdminUsers from '../components/admin/AdminUsers.vue'
import AdminTopics from '../components/admin/AdminTopics.vue'
import AdminTags from '../components/admin/AdminTags.vue'
import AdminStats from '../components/admin/AdminStats.vue'

// -- STATE --
const loading = ref(false)
const error = ref('')

const pendingUsers = ref([])
const approvedUsers = ref([])
const topics = ref([])
const globalTags = ref([])
const stats = ref(null)

// Pagination & Search
const usersPage = ref(1)
const usersTotal = ref(0)
const usersSearch = ref('')
const limit = 5

const topicsPage = ref(1)
const topicsTotal = ref(0)





async function loadPending() {
  const { data } = await axios.get('/admin/registrations', { params: { status: 'pending' } })
  pendingUsers.value = Array.isArray(data.users) ? data.users : []
}

async function approve(id) {
  try {
    await axios.post(`/admin/registrations/${id}/approve`)
    refreshAll()
  } catch(e) { console.error(e) }
}

async function reject(id) {
  try {
    await axios.post(`/admin/registrations/${id}/reject`)
    refreshAll()
  } catch(e) { console.error(e) }
}


async function loadApprovedUsers() {
  const params = { status: 'approved', page: usersPage.value, limit }
  if (usersSearch.value.trim()) params.q = usersSearch.value.trim()
  
  const { data } = await axios.get('/admin/registrations', { params })
  approvedUsers.value = Array.isArray(data.users) ? data.users : []
  usersTotal.value = data.total || 0
}

async function banUser(id) {
  try {
    await axios.post(`/admin/users/${id}/ban`, {})
    refreshAll()
    state.showToast('User banned', 'success')
  } catch(e) { state.showToast(e.response?.data?.message || e.message, 'error') }
}

async function unbanUser(id) {
  try {
    await axios.post(`/admin/users/${id}/unban`, {})
    refreshAll()
    state.showToast('User unbanned', 'success')
  } catch(e) { state.showToast(e.response?.data?.message || e.message, 'error') }
}

async function loadTopics() {
  const { data } = await axios.get('/admin/topics', { params: { page: topicsPage.value, limit } })
  topics.value = Array.isArray(data.topics) ? data.topics : []
  topicsTotal.value = data.total || 0
}

async function hideTopic(id) {
  await axios.post(`/topics/${id}/hide`)
  refreshAll()
}

async function unhideTopic(id) {
  await axios.post(`/topics/${id}/unhide`)
  refreshAll()
}

async function closeTopic(id) {
  await axios.post(`/topics/${id}/close`)
  refreshAll()
}

async function openTopic(id) {
  await axios.post(`/topics/${id}/open`)
  refreshAll()
}


async function loadGlobalTags() {
  const { data } = await axios.get('/tags')
  const tags = Array.isArray(data.tags) ? data.tags : []
  globalTags.value = tags.filter((tag) => !tag.topicId)
}

async function createGlobalTag(name) {
  try {
    await axios.post('/tags', { name })
    refreshAll()
    state.showToast('Tag created', 'success')
  } catch(e) { state.showToast(e.response?.data?.message || "Failed", 'error') }
}

async function deleteGlobalTag(id) {
  try {
    await axios.delete(`/tags/${id}`)
    refreshAll()
    state.showToast('Tag deleted', 'success')
  } catch(e) { state.showToast("Failed", 'error') }
}

async function loadStats() {
  const { data } = await axios.get('/admin/stats')
  stats.value = data
}



async function refreshAll() {
  loading.value = true
  error.value = ''
  try {
    await Promise.all([
      loadPending(),
      loadApprovedUsers(),
      loadTopics(),
      loadGlobalTags(),
      loadStats()
    ])
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}


function handleSocketUpdate() { refreshAll() }

onMounted(() => {
  refreshAll()
  socket.on('admin:registration', handleSocketUpdate)
  socket.on('admin:registration-approved', handleSocketUpdate)
})

onBeforeUnmount(() => {
  socket.off('admin:registration', handleSocketUpdate)
  socket.off('admin:registration-approved', handleSocketUpdate)
})
</script>

<template>
  <div class="panel">
    <div class="topic-header">
      <div>
        <h1>Admin panel</h1>
      </div>
      <div class="flex gap-2">
        <button class="btn ghost" type="button" @click="state.markAllRead()" v-if="state.unreadCount > 0">Mark read ({{ state.unreadCount }})</button>
        <button class="btn ghost" type="button" @click="refreshAll">Refresh</button>
      </div>
    </div>

    <AdminNotifications />
    <div class="divider"></div>

    <div v-if="error" class="status error">{{ error }}</div>
    <div v-if="loading" class="muted text-center my-4">Refreshing data...</div>

    <AdminRegistrations 
      :users="pendingUsers" 
      :loading="loading"
      @approve="approve"
      @reject="reject"
    />
    <div class="divider"></div>

    <AdminUsers 
      :users="approvedUsers"
      :loading="loading"
      :total="usersTotal"
      :page="usersPage"
      :limit="limit"
      :search="usersSearch"
      @ban="banUser"
      @unban="unbanUser"
      @search="loadApprovedUsers"
      @update:page="(p) => { usersPage = p; loadApprovedUsers() }"
      @update:search="(s) => { usersSearch = s }"
    />
    <div class="divider"></div>


    <AdminTopics 
      :topics="topics"
      :loading="loading"
      :total="topicsTotal"
      :page="topicsPage"
      :limit="limit"
      @hide="hideTopic"
      @unhide="unhideTopic"
      @close="closeTopic"
      @open="openTopic"
      @update:page="(p) => { topicsPage = p; loadTopics() }"
    />
    <div class="divider"></div>

  
    <AdminTags 
      :tags="globalTags"
      @create="createGlobalTag"
      @delete="deleteGlobalTag"
    />
    <div class="divider"></div>

  
    <AdminStats :stats="stats" />
  </div>
</template>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import axios from 'axios'
import { socket } from '../socket'
import { state } from '../state'

const pendingUsers = ref([])
const approvedUsers = ref([])
const topics = ref([])
const globalTags = ref([])
const globalTagName = ref('')
const stats = ref(null)
const error = ref('')
const loading = ref(false)


async function loadPending() {
  const { data } = await axios.get('/admin/registrations', {
    params: { status: 'pending' },
  })
  pendingUsers.value = Array.isArray(data.users) ? data.users : []
}

async function loadApprovedUsers() {
  const { data } = await axios.get('/admin/registrations', {
    params: { status: 'approved' },
  })
  approvedUsers.value = Array.isArray(data.users) ? data.users : []
}

async function loadTopics() {
  const { data } = await axios.get('/topics/all')
  topics.value = Array.isArray(data) ? data : []
}

async function loadGlobalTags() {
  const { data } = await axios.get('/tags')
  const tags = Array.isArray(data.tags) ? data.tags : []
  globalTags.value = tags.filter((tag) => !tag.topicId)
}

async function loadStats() {
  const { data } = await axios.get('/admin/stats')
  stats.value = data
}

async function approve(id) {
  await axios.post(`/admin/registrations/${id}/approve`)
  await loadPending()
}

async function reject(id) {
  await axios.post(`/admin/registrations/${id}/reject`)
  await loadPending()
}

async function banUser(id) {
  loading.value = true;
  try {
    await axios.post(`/admin/users/${id}/ban`, {})
    await loadApprovedUsers()
  } catch (err) {
    console.error('Ban error:', err)
    error.value = err.response?.data?.message || err.message
  } finally {
    loading.value = false;
  }
}

async function unbanUser(id) {
  loading.value = true;
  try {
    await axios.post(`/admin/users/${id}/unban`, {})
    await loadApprovedUsers()
  } catch (err) {
      console.error('Unban error:', err)
      error.value = err.response?.data?.message || err.message
  } finally {
      loading.value = false;
  }
}

async function hideTopic(id) {
  await axios.post(`/topics/${id}/hide`)
  await loadTopics()
}

async function unhideTopic(id) {
  await axios.post(`/topics/${id}/unhide`)
  await loadTopics()
}

async function closeTopic(id) {
  await axios.post(`/topics/${id}/close`)
  await loadTopics()
}

async function openTopic(id) {
  await axios.post(`/topics/${id}/open`)
  await loadTopics()
}

async function createGlobalTag() {
  if (!globalTagName.value) return
  await axios.post('/tags', { name: globalTagName.value })
  globalTagName.value = ''
  await loadGlobalTags()
}

async function deleteGlobalTag(id) {
  await axios.delete(`/tags/${id}`)
  await loadGlobalTags()
}

async function refresh() {
  loading.value = true
  error.value = ''
  try {
    await Promise.all([loadPending(), loadApprovedUsers(), loadTopics(), loadGlobalTags(), loadStats()])
    // Optional: auto-mark read when refreshing? No, let user do it.
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  } finally {
    loading.value = false
  }
}

function handleRegistration(user) {
  refresh()
}

function handleApproved(user) {
  refresh()
}


onMounted(()=>{
  refresh();
  // We still listen to refresh the lists, but notifications are handled globally in App.vue
  socket.on('admin:registration', handleRegistration)
  socket.on('admin:registration-approved', handleApproved)
})
onBeforeUnmount(()=>{
  socket.off('admin:registration', handleRegistration)
  socket.off('admin:registration-approved', handleApproved)
})
</script>

<template>
  <div class="panel">
    <div class="topic-header">
      <div>
        <h1>Admin panel</h1>
      </div>
      <div>
        <button class="btn ghost" type="button" @click="state.markAllRead()" v-if="state.unreadCount > 0">Mark read ({{ state.unreadCount }})</button>
        <button class="btn ghost ml-2" type="button" @click="refresh">Refresh</button>
      </div>
    </div>

    <div v-if="state.notifications.length" class="section">
      <h3>System Notifications</h3>
      <div class="list">
        <div v-for="note in state.notifications" :key="note.id" class="card" style="background:#eef; border-left:4px solid #aaf">
           <small>{{ note.time }}</small> <strong>{{ note.message }}</strong>
        </div>
      </div>
    </div>
    <div class="divider"></div>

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
      <h2>Users</h2>
      <div v-if="loading" class="muted">Loading...</div>
      <div v-else-if="approvedUsers.length === 0" class="muted">No approved users.</div>
      <div v-else class="list">
        <div v-for="user in approvedUsers" :key="user._id" class="card">
          <div><strong>{{ user.username }}</strong> — {{ user.email }}</div>
          <div class="muted">{{ user.isBanned ? 'Banned' : 'Active' }}</div>
          <div class="toolbar">
            <button v-if="!user.isBanned" class="btn" type="button" @click="banUser(user._id)">
              Ban
            </button>
            <button v-else class="btn ghost" type="button" @click="unbanUser(user._id)">
              Unban
            </button>
          </div>
        </div>
      </div>
    </section>

    <div class="divider"></div>

    <section class="section">
      <h2>Topics</h2>
      <div v-if="loading" class="muted">Loading...</div>
      <div v-else-if="topics.length === 0" class="muted">No topics.</div>
      <div v-else class="list">
        <div v-for="topic in topics" :key="topic._id" class="card">
          <div><strong>{{ topic.name }}</strong></div>
          <div class="muted">
            {{ topic.isHidden ? 'Hidden' : 'Visible' }} · {{ topic.isClosed ? 'Closed' : 'Open' }}
          </div>
          <div class="toolbar">
            <button
              class="btn ghost"
              type="button"
              @click="topic.isHidden ? unhideTopic(topic._id) : hideTopic(topic._id)"
            >
              {{ topic.isHidden ? 'Unhide' : 'Hide' }}
            </button>
            <button
              class="btn ghost"
              type="button"
              @click="topic.isClosed ? openTopic(topic._id) : closeTopic(topic._id)"
            >
              {{ topic.isClosed ? 'Open' : 'Close' }}
            </button>
          </div>
        </div>
      </div>
    </section>

    <div class="divider"></div>

    <section class="section">
      <h2>Global tags</h2>
      <form class="stack" @submit.prevent="createGlobalTag">
        <label class="label">
          Name
          <input v-model="globalTagName" required />
        </label>
        <button class="btn" type="submit">Add tag</button>
      </form>
      <div v-if="globalTags.length === 0" class="muted">No global tags.</div>
      <div v-else class="list">
        <div v-for="tag in globalTags" :key="tag._id" class="card">
          <div><strong>{{ tag.name }}</strong></div>
          <div class="toolbar">
            <button class="btn ghost" type="button" @click="deleteGlobalTag(tag._id)">
              Delete
            </button>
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

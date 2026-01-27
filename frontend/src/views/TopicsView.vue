<script setup>
import { onMounted, ref } from 'vue'
import axios from 'axios'
import { socket } from '../socket'

const topics = ref([])
const newestTopics = ref([])
const loading = ref(false)
const error = ref('')
const topicName=ref("")
const topicDescription=ref("")
const modalActive=ref(false)
const modalError=ref("")
const searchQuery = ref('')
const page = ref(1)
const totalPages = ref(1)

async function toggleTopicLike(topic) {
  if (!topic?._id) return
  try {
    const { data } = await axios.post(`/topics/${topic._id}/like`)
    topic.likedByMe = !!data.liked
    topic.likesCount = data.likesCount ?? 0
  } catch (err) {
    alert(err.response?.data?.message || err.message)
  }
}

async function loadTopics(p = 1) {
  page.value = p
  loading.value = true
  error.value = ''
  try {
    if (searchQuery.value) {
      const { data } = await axios.get('/topics/all', {
        params: { q: searchQuery.value, page: p, limit: 5 }
      })
      if (data.items) {
         topics.value = data.items
         totalPages.value = data.pages
      } else {
         topics.value = Array.isArray(data) ? data : []
         totalPages.value = 1
      }
      newestTopics.value = []
    } else {
      const [mainRes, newRes] = await Promise.all([
        axios.get('/topics/all', { params: { page: p, limit: 5 } }),
        axios.get('/topics/all', { params: { latest: true } })
      ])
      if (mainRes.data.items) {
         topics.value = mainRes.data.items
         totalPages.value = mainRes.data.pages
      } else {
         topics.value = Array.isArray(mainRes.data) ? mainRes.data : []
         totalPages.value = 1
      }
      newestTopics.value = Array.isArray(newRes.data) ? newRes.data : []
    }
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  } finally {
    loading.value = false
  }
}

async function addTopic(){
  modalError.value = ''
  try{
    await axios.post('/topics/create',{name:topicName.value,description:topicDescription.value})
    await loadTopics()
    topicName.value="";
    topicDescription.value="";
    modalActive.value = false
  }catch(err){
    modalError.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

onMounted(() => {
  socket.connect()
  loadTopics()
  socket.on('rootTopicCreated', (newTopic) => {
    topics.value.unshift(newTopic)
    newestTopics.value.unshift(newTopic)
  })
})
</script>

<template>
  <div class="panel">
    <div class="topic-header">
      <h1>Topics</h1>
      <button class="btn" @click="modalActive = true">New Topic</button>
    </div>
    
    <div class="flex gap-2 mb-4">
      <input 
        v-model="searchQuery" 
        placeholder="Search topics..." 
        class="input flex-1"
        @keyup.enter="loadTopics"
      />
      <button class="btn ghost" @click="loadTopics">Search</button>
    </div>

    <div v-if="error" class="status error">{{ error }}</div>
    <div v-if="loading && topics.length === 0 && newestTopics.length === 0" class="muted">Loading...</div>

    <div :style="{ opacity: loading ? 0.5 : 1, transition: 'opacity 0.2s', pointerEvents: loading ? 'none' : 'auto' }">
      <!-- Main Topics  -->
      <div>
        <h2 v-if="newestTopics.length > 0" class="mb-2">Main Topics</h2>
        <div v-if="topics.length === 0" class="muted">No topics yet.</div>
        <div v-else class="list">
          <div v-for="topic in topics" :key="topic._id" class="card">
            <div class="flex justify-between items-center">
                <RouterLink :to="`/topics/${topic._id}`" class="block">
                  <h3 style="margin:0">{{ topic.name }}</h3>
                  <div class="muted text-sm">{{ topic.description }}</div>
                </RouterLink>
                <button class="btn ghost sm" type="button" @click.prevent="toggleTopicLike(topic)">
                    {{ topic.likedByMe ? 'Unlike' : 'Like' }} ({{ topic.likesCount ?? 0 }})
                </button>
            </div>
          </div>
        </div>

        <div v-if="totalPages > 1" class="flex justify-center gap-2 mt-4">
             <button class="btn ghost" :disabled="page <= 1" @click="loadTopics(page - 1)">Previous</button>
             <span class="muted flex items-center">Page {{ page }} of {{ totalPages }}</span>
             <button class="btn ghost" :disabled="page >= totalPages" @click="loadTopics(page + 1)">Next</button>
        </div>
      </div>

      <div v-if="newestTopics.length > 0 && topics.length > 0" class="divider"></div>

      <!-- Newest Topics  -->
      <div v-if="newestTopics.length > 0" class="mb-4">
        <h2 class="mb-2">Newest Topics</h2>
        <div class="list">
          <div v-for="topic in newestTopics" :key="topic._id" class="card">
            <div class="flex justify-between items-center">
                <RouterLink :to="`/topics/${topic._id}`" class="block">
                  <h3 style="margin:0">{{ topic.name }}</h3>
                  <div class="muted text-sm">{{ topic.description }}</div>
                </RouterLink>
                <button class="btn ghost sm" type="button" @click.prevent="toggleTopicLike(topic)">
                    {{ topic.likedByMe ? 'Unlike' : 'Like' }} ({{ topic.likesCount ?? 0 }})
                </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <Teleport to="body">
      <div v-if="modalActive" class="modal-backdrop" @click.self="modalActive = false">
        <div class="modal">
          <div class="modal-header">
            <h2>Create New Topic</h2>
            <button class="btn ghost" @click="modalActive = false">Close</button>
          </div>
          <form class="stack" @submit.prevent="addTopic">
            <label class="label">
              Name
              <input type="text" v-model="topicName" required />
            </label>
            <label class="label">
              Description
              <textarea v-model="topicDescription" required></textarea>
            </label>
            <div v-if="modalError" class="status error">{{ modalError }}</div>
            <div class="flex justify-end gap-2">
               <button class="btn ghost" type="button" @click="modalActive = false">Cancel</button>
               <button class="btn" type="submit">Create Topic</button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
  </div>
</template>

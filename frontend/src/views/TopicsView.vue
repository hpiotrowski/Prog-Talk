<script setup>
import { onMounted, ref } from 'vue'
import axios from 'axios'
import { socket } from '../socket'
import { useLikes } from '../composables/useLikes'

const { toggleLike } = useLikes()

const topics = ref([])
const newestTopics = ref([])
const loading = ref(false)
const error = ref('')


const topicName = ref("")
const topicDescription = ref("")
const modalActive = ref(false)
const modalError = ref("")

// Pagination
const searchQuery = ref('')
const page = ref(1)
const totalPages = ref(1)

async function loadTopics(p = 1) {
  loading.value = true
  error.value = ''
  page.value = p
  try {
    const params = { page: p, limit: 5 }
    if (searchQuery.value) params.q = searchQuery.value

  
    if (searchQuery.value) {
        const { data } = await axios.get('/topics/all', { params })
        topics.value = data.items || []
        totalPages.value = data.pages || 1
        newestTopics.value = []
    } else {
        
        const [mainRes, newRes] = await Promise.all([
            axios.get('/topics/all', { params }),
            axios.get('/topics/all', { params: { latest: true } })
        ])
        topics.value = mainRes.data.items || []
        totalPages.value = mainRes.data.pages || 1
        newestTopics.value = newRes.data || []
    }
  } catch (err) {
    error.value = err.response?.data?.message || err.message
  } finally {
    loading.value = false
  }
}
//swtorz root topic
async function addTopic(){
  modalError.value = ''
  if(!topicName.value || !topicDescription.value) { modalError.value="Fill all fields"; return }
  
  try {
    await axios.post('/topics/create', { name: topicName.value, description: topicDescription.value })
    await loadTopics()
    topicName.value = ""; topicDescription.value = ""; modalActive.value = false
  } catch(err) {
    modalError.value = err.response?.data?.message || err.message
  }
}

function handleLike(t) { toggleLike(t) } 

onMounted(() => {
  socket.connect()
  loadTopics()
  
  socket.on('rootTopicCreated', (newTopic) => {
    
    if(!searchQuery.value && page.value===1) {
        topics.value.unshift(newTopic)
        if(topics.value.length > 5) topics.value.pop()
        newestTopics.value.unshift(newTopic)
        if(newestTopics.value.length > 5) newestTopics.value.pop()
    }
  })
  
  socket.on('topicLiked', ({ topicId, likesCount }) => {
    const update = (list) => {
        const t = list.find(i => i._id === topicId)
        if(t) t.likesCount = likesCount
    }
    update(topics.value)
    update(newestTopics.value)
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
        @keyup.enter="loadTopics(1)"
      />
      <button class="btn ghost" @click="loadTopics(1)">Search</button>
    </div>

    <div v-if="error" class="status error">{{ error }}</div>
    <div v-if="loading && topics.length === 0" class="muted">Loading...</div>

    <div :style="{ opacity: loading ? 0.7 : 1, transition: 'opacity 0.2s' }">
      
      <!-- Main Topics List -->
      <div>
        <h2 v-if="newestTopics.length > 0 && !searchQuery" class="mb-2">Main Topics</h2>
        <div v-if="topics.length === 0 && !loading" class="muted">No topics found.</div>
        
        <div class="list">
          <div v-for="topic in topics" :key="topic._id" class="card">
            <div class="flex justify-between items-center">
                <RouterLink :to="`/topics/${topic._id}`" class="block flex-1">
                  <h3 style="margin:0">{{ topic.name }}</h3>
                  <div class="muted text-sm">{{ topic.description }}</div>
                </RouterLink>
                <button class="btn ghost sm" type="button" @click.prevent="handleLike(topic)">
                    {{ topic.likedByMe ? 'Unlike' : 'Like' }} ({{ topic.likesCount ?? 0 }})
                </button>
            </div>
          </div>
        </div>

        <div v-if="totalPages > 1" class="flex justify-center gap-2 mt-4 items-center">
             <button class="btn ghost" :disabled="page <= 1" @click="loadTopics(page - 1)">Previous</button>
             <span class="muted text-sm">Page {{ page }} of {{ totalPages }}</span>
             <button class="btn ghost" :disabled="page >= totalPages" @click="loadTopics(page + 1)">Next</button>
        </div>
      </div>

      <div v-if="newestTopics.length > 0 && !searchQuery" class="divider"></div>

      <!-- Newest Topics  -->
      <div v-if="newestTopics.length > 0 && !searchQuery" class="mb-4">
        <h2 class="mb-2">Newest Topics</h2>
        <div class="list">
          <div v-for="topic in newestTopics" :key="topic._id" class="card">
            <div class="flex justify-between items-center">
                <RouterLink :to="`/topics/${topic._id}`" class="block flex-1">
                  <h3 style="margin:0">{{ topic.name }}</h3>
                  <div class="muted text-sm">{{ topic.description }}</div>
                </RouterLink>
                <button class="btn ghost sm" type="button" @click.prevent="handleLike(topic)">
                    {{ topic.likedByMe ? 'Unlike' : 'Like' }} ({{ topic.likesCount ?? 0 }})
                </button>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modal -->
    <Teleport to="body">
      <div v-if="modalActive" class="modal-backdrop" @click.self="modalActive = false">
        <div class="modal">
          <div class="modal-header">
            <h2>Create New Topic</h2>
            <button class="btn ghost" @click="modalActive = false">Close</button>
          </div>
          <!-- form do tworzenia nowego topicu -->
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

<style scoped>

</style>

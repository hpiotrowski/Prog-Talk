<script setup>
import { onMounted, ref } from 'vue'
import axios from 'axios'
import { socket } from '../socket'
import { useLikes } from '../composables/useLikes'
import TopicCard from '../components/TopicCard.vue'
import CreateTopicModal from '../components/CreateTopicModal.vue'

const { toggleLike } = useLikes()

const topics = ref([])
const newestTopics = ref([])
const loading = ref(false)
const error = ref('')



const modalActive = ref(false)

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

    //root
    const { data: mainData } = await axios.get('/topics/all', { params }) //date ->maindata
    topics.value = mainData.items || []
    totalPages.value = mainData.pages || 1
    
    //najnowsze
    if (!searchQuery.value) {
        const { data: newData } = await axios.get('/topics/all', { params: { latest: true } })
        newestTopics.value = newData || []
    } else {
        newestTopics.value = []
    }

  } catch (err) {
    error.value = err.response?.data?.message || err.message
  } finally {
    loading.value = false
  }
}


function handleLike(t) { toggleLike(t) } 

onMounted(() => {
  socket.connect()
  loadTopics()
  
  socket.on('rootTopicCreated', (newTopic) => { //live update
    
    if(!searchQuery.value && page.value===1) {
        topics.value.unshift(newTopic)
        if(topics.value.length > 5) topics.value.pop()//zeby bylo 5 elementow
        
        newestTopics.value.unshift(newTopic)
        if(newestTopics.value.length > 5) newestTopics.value.pop() //aktualizujemy tylko gdy user na 1 stronie
    }
  })
  
  socket.on('topicLiked', ({ topicId, likesCount }) => {
    const update = (list) => {
        const t = list.find(i => i._id === topicId)
        if(t) t.likesCount = likesCount //live update lajki
    }
    update(topics.value)
    update(newestTopics.value)
    //topic moze byc na obu listach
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

    <div>
      
      <!-- Main Topics List -->
      <div>
        <h2 v-if="newestTopics.length > 0 && !searchQuery" class="mb-2">Main Topics</h2>
        <div v-if="topics.length === 0 && !loading" class="muted">No topics found.</div>
        
        <div class="list">
          <TopicCard 
             v-for="topic in topics" 
             :key="topic._id" 
             :topic="topic" 
             @toggle-like="handleLike" 
          />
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
          <TopicCard 
             v-for="topic in newestTopics" 
             :key="topic._id" 
             :topic="topic" 
             @toggle-like="handleLike" 
          />
        </div>
      </div>
    </div> 

    <CreateTopicModal 
      :isOpen="modalActive" 
      @close="modalActive = false" 
      @created="loadTopics(1)"
    />
  </div> 
</template>

<style scoped>

</style>

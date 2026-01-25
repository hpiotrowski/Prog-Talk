<script setup>
import { onMounted, ref } from 'vue'
import axios from 'axios'
const topics = ref([])
const loading = ref(false)
const error = ref('')
const topicName=ref("")
const topicDescription=ref("")
const modalActive=ref(false)
const searchQuery = ref('')

async function toggleTopicLike(topic) {
  if (!topic?._id) return
  try {
    const { data } = await axios.post(`/topics/${topic._id}/like`)
    topic.likedByMe = !!data.liked
    topic.likesCount = data.likesCount ?? 0
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

async function loadTopics() {
  loading.value = true
  error.value = ''
  try {
    const { data } = await axios.get('/topics/all', {
      params: { q: searchQuery.value }
    })
    topics.value = Array.isArray(data) ? data : []
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  } finally {
    loading.value = false
  }
}

async function addTopic(){
  try{
  await axios.post('/topics/create',{name:topicName.value,description:topicDescription.value})
  await loadTopics()
  topicName.value="";
  topicDescription.value="";
  

}catch(err){
  error.value = err.response?.data?.message || err.response?.data?.error || err.message
}finally{
  modalActive.value = false

}
}



onMounted(loadTopics)
</script>

<template>
  <div class="panel">
    <h1>Topics</h1>
    
    <div class="flex gap-2 mb-4">
      <input 
        v-model="searchQuery" 
        placeholder="Search topics..." 
        class="input flex-1"
        @keyup.enter="loadTopics"
      />
      <button class="btn" @click="loadTopics">Search</button>
    </div>
    <div v-if="loading" class="muted">Loading...</div>
    <div v-else-if="error" class="status error">{{ error }}</div>
    <div v-else-if="topics.length === 0" class="muted">No topics yet.</div>
    <div v-else class="list">
      <div v-for="topic in topics" :key="topic._id" class="card">
        <RouterLink :to="`/topics/${topic._id}`">
          {{ topic.name }}
        </RouterLink>
        <div class="toolbar">
          <button class="btn ghost" type="button" @click="toggleTopicLike(topic)">
            {{ topic.likedByMe ? 'Unlike' : 'Like' }} ({{ topic.likesCount ?? 0 }})
          </button>
        </div>
      </div>
    </div>
    <button @click="modalActive=!modalActive">Add Topic</button>
      <form v-if="modalActive"  @submit.prevent="addTopic">
        <label>Topic name</label>
        <input type="text" v-model="topicName" name="topicName"/>
        <label>Topic Description</label>
        <input type="text" v-model="topicDescription" name="topicDescription"/>
        <div v-if="error" class="status error">{{ error }}</div>
        <button type="submit">Submit</button>
      </form>
  </div>
</template>

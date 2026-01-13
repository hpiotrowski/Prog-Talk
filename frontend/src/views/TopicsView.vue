<script setup>
import { onMounted, ref } from 'vue'
import axios from 'axios'

const topics = ref([])
const loading = ref(false)
const error = ref('')

async function loadTopics() {
  loading.value = true
  error.value = ''
  try {
    const { data } = await axios.get('/topics/all')
    topics.value = Array.isArray(data) ? data : []
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  } finally {
    loading.value = false
  }
}

onMounted(loadTopics)
</script>

<template>
  <div class="panel">
    <h1>Topics</h1>
    

    <div v-if="loading" class="muted">Loading...</div>
    <div v-else-if="error" class="status error">{{ error }}</div>
    <div v-else-if="topics.length === 0" class="muted">No topics yet.</div>
    <div v-else class="list">
      <RouterLink v-for="topic in topics" :key="topic._id" :to="`/topics/${topic._id}`" class="card">
        {{ topic.name }}
      </RouterLink>
    </div>
  </div>
</template>

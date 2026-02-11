<script setup>
import { ref, watch } from 'vue'
import axios from 'axios'

const emit = defineEmits(['select'])
const searchTerm = ref('')
const users = ref([])
const loading = ref(false)
let timeout = null
let selected = false

watch(searchTerm, (val) => {
  clearTimeout(timeout)
  if (selected) { selected = false; return }
  if(!val || val.length < 2) {
    users.value = []
    return
  }
  timeout = setTimeout(() => {
    search(val)
  }, 300)
})

async function search(q) {
  loading.value = true
  try {
     const { data } = await axios.get('/users/search', { params: { q } })
     users.value = data
  } catch (e) {
    console.error(e)
  } finally {
    loading.value = false
  }
}

function selectUser(user) {
  selected = true
  searchTerm.value = user.username
  users.value = [] 
  emit('select', user)
}
</script>

<template>
  <div class="user-search">
     <input 
       type="text" 
       v-model="searchTerm" 
       placeholder="Start typing username..." 
     />
     
     <div v-if="users.length > 0" class="results-dropdown">
        <div 
          v-for="user in users" 
          :key="user._id" 
          class="result-item"
          @click="selectUser(user)"
        >
           <span class="username">{{ user.username }}</span>
           <span class="email">{{ user.email }}</span>
        </div>
     </div>
      <div v-else-if="loading" class="results-dropdown muted">
          Loading...
      </div>
  </div>
</template>

<style scoped>
.user-search {
  position: relative;
  width: 100%;
}

input {
    width: 100%;
    padding: 8px;
    border: 1px solid #ccc;
    border-radius: 4px;
}

.results-dropdown {
  position: absolute;
  top: 100%;
  left: 0;
  right: 0;
  background: white;
  border: 1px solid #ddd;
  border-radius: 0 0 4px 4px;
  max-height: 200px;
  overflow-y: auto;
  z-index: 1000;
  box-shadow: 0 4px 6px rgba(0,0,0,0.1);
}

.result-item {
  padding: 8px 12px;
  cursor: pointer;
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-bottom: 1px solid #f0f0f0;
}

.result-item:last-child {
  border-bottom: none;
}

.result-item:hover {
  background: #f7faff;
}

.username {
    font-weight: 600;
    color: var(--ink, #333);
}

.email {
    font-size: 0.85em;
    color: #718096;
}

.muted {
    padding: 8px 12px;
    color: #718096;
    font-style: italic;
}
</style>

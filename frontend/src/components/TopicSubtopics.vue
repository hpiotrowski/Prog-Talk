<script setup>
import { ref, watch, onMounted, onUnmounted } from 'vue'
import { state } from '../state'
import axios from 'axios'
import { socket } from '../socket'

const props = defineProps({
  canModerate: { type: Boolean, default: false },
  topicId: { type: String, required: true }
})

const subtopics = ref([])
const showSubtopicForm = ref(false)
const newSubtopicName = ref('')
const newSubtopicDesc = ref('')
const error = ref('')
const page = ref(1)
const hasMore = ref(false)
const LIMIT = 12

async function loadSubtopics(reset = true) {
    if (reset) { page.value = 1; subtopics.value = [] }
    try {
        const { data } = await axios.get('/topics/all', { params: { parentId: props.topicId, page: page.value, limit: LIMIT } })
        const items = data.topics || data || []
        if (reset) subtopics.value = items
        else subtopics.value.push(...items)
        hasMore.value = items.length >= LIMIT
    } catch(err) { console.error(err) }
}

function loadMore() {
    page.value++
    loadSubtopics(false)
}

async function createSubtopic() {
  try {
    await axios.post(`/topics/${props.topicId}/create`, { name: newSubtopicName.value, description: newSubtopicDesc.value })
    showSubtopicForm.value = false
    newSubtopicName.value = ''
    newSubtopicDesc.value = ''
    await loadSubtopics()
    state.showToast('Subtopic created!', 'success')
  } catch (err) { 
    state.showToast(err.response?.data?.message || err.message, 'error') 
  }
}

watch(() => props.topicId, loadSubtopics, { immediate: true })

function handleTopicCreated(t) {
    if(t.parentId === props.topicId) {
        subtopics.value.push(t)
    }
}

function handleTopicLiked({ topicId: tid, likesCount }) {
    const s = subtopics.value.find(t => t._id === tid)
    if(s) s.likesCount = likesCount
}

onMounted(() => {
    socket.on('topicCreated', handleTopicCreated)
    socket.on('topicLiked', handleTopicLiked)
})

onUnmounted(() => {
    socket.off('topicCreated', handleTopicCreated)
    socket.off('topicLiked', handleTopicLiked)
})
</script>

<template>
  <div class="section">
    <h3 class="mb-4">Subtopics</h3>

    <div class="subtopic-grid">
      <RouterLink 
        v-for="sub in subtopics" 
        :key="sub._id" 
        :to="`/topics/${sub._id}`"
        class="subtopic-card"
      >
         <div class="icon">
           <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="opacity:0.5"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path></svg>
         </div>
         <div class="content">
           <div class="name">{{ sub.name }}</div>
         </div>
      </RouterLink>
      
      <button 
        v-if="canModerate" 
        class="subtopic-card add-new" 
        @click="showSubtopicForm = true"
        title="Create new subtopic"
      >
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>
      </button>
    </div>

    <div v-if="subtopics.length === 0 && !canModerate" class="muted">
      No subtopics here.
    </div>
    <div v-if="hasMore" style="text-align:center; margin-top:12px;">
      <button class="btn ghost" @click="loadMore">Load more subtopics</button>
    </div>
  </div>

  <Teleport to="body">
    <div v-if="showSubtopicForm" class="modal-backdrop" @click.self="showSubtopicForm = false">
      <div class="modal">
        <div class="modal-header">
          <h2>Create Subtopic</h2>
          <button class="btn ghost" @click="showSubtopicForm = false">Close</button>
        </div>
        <form class="stack" @submit.prevent="createSubtopic">
          <label class="label">
            Name
            <input v-model="newSubtopicName" required />
          </label>
          <label class="label">
            Description
            <textarea v-model="newSubtopicDesc" required></textarea>
          </label>
          <div class="flex gap-2 justify-end">
             <button class="btn ghost" type="button" @click="showSubtopicForm = false">Cancel</button>
             <button class="btn" type="submit">Create</button>
          </div>
        </form>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.subtopic-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}

.subtopic-card {
  display: flex;
  align-items: center;
  gap: 12px;
  background: #fff;
  border: 1px solid var(--line);
  padding: 12px 16px;
  border-radius: 10px;
  transition: all 0.15s ease;
  color: inherit;
  font-weight: 500;
}

.subtopic-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0,0,0,0.05);
  border-color: var(--accent);
}

.subtopic-card .icon {
  color: var(--muted);
}
.subtopic-card:hover .icon {
  color: var(--accent);
}
</style>

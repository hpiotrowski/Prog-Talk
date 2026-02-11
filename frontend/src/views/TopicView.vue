<script setup>
import { computed, ref, watch, nextTick, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state } from '../state'
import { socket } from '../socket'
import axios from 'axios'
import { useLikes } from '../composables/useLikes'

import TopicHeader from '../components/TopicHeader.vue'
import PostList from '../components/PostList.vue'
import PostComposer from '../components/PostComposer.vue'
import ModerationPanel from '../components/ModerationPanel.vue'
import TopicSubtopics from '../components/TopicSubtopics.vue'

const route = useRoute()
const router = useRouter()
const { toggleLike } = useLikes()

const topic = ref(null)
const postListRef = ref(null)
const loading = ref(false)
const error = ref('')
const newPostsPending = ref(0)




// Forms and UI State

const composerOpen = ref(false)

const tags = ref([])

// Moderation
const canModerate = ref(false)
const isAdmin = computed(() => state.user?.role === 'admin')
const editMode = ref(false)
const editName = ref('')
const editDescription = ref('')

// Pagination / Sorting
const topicId = computed(() => route.params.id)


// dane
async function initTopicData() {
  if (!topicId.value) return;
  loading.value = true
  error.value = ''
  newPostsPending.value = 0
  
  try {
    const [topicRes, tagsRes, allPostsRes] = await Promise.all([
      axios.get(`/topics/${topicId.value}`), //szzcegoly tematu
      axios.get('/tags'), //wszystkie tagi
     
      
    ])

    topic.value = topicRes.data
    editName.value = topicRes.data.name
    editDescription.value = topicRes.data.description
    
    // Tag
    tags.value = (tagsRes.data.tags || []).sort((a,b) => a.name.localeCompare(b.name))
    canModerate.value = !!topicRes.data.canModerate
    canModerate.value = !!topicRes.data.canModerate
   

    socket.emit('join', topicId.value)

  } catch (err) {
    error.value = err.response?.data?.message || err.message
  } finally {
    loading.value = false
  }
}



watch(topicId, (newId) => { //aktualizuj pryz zmianie tematu
    if(!newId) router.push('/topics')
    else initTopicData()
}, { immediate: true })







async function closeTopic() { await apiAction(() => axios.post(`/topics/${topicId.value}/close`)) }
async function openTopic() { await apiAction(() => axios.post(`/topics/${topicId.value}/open`)) }
async function hideTopic() { await apiAction(() => axios.post(`/topics/${topicId.value}/hide`)) }
async function unhideTopic() { await apiAction(() => axios.post(`/topics/${topicId.value}/unhide`)) }

async function apiAction(fn) {
    try { await fn(); await initTopicData(); } 
    catch(err) { error.value = err.response?.data?.message || err.message }
}

function handlePostSuccess() {
    composerOpen.value = false
    replyContext.value = null
    postListRef.value?.refresh()
}

async function deletePost(post){
    if(!confirm("Delete post?")) return;
    try { await axios.delete(`/posts/${post._id}`); postListRef.value?.refresh() }
    catch(err) { error.value = err.message }
}


async function saveTopicChanges() {
    try { 
        await axios.patch(`/topics/${topicId.value}`, { name: editName.value, description: editDescription.value })
        topic.value.name = editName.value; topic.value.description = editDescription.value
        editMode.value = false 
    } catch(err) { error.value = err.message }
}

function toggleEditMode() {
    editMode.value = !editMode.value
    if(editMode.value && topic.value) { editName.value = topic.value.name; editDescription.value = topic.value.description }
}

const replyContext = ref(null)

//reply modal
function handleReply(post) { 
    replyContext.value = post;
    composerOpen.value = true 
}



onMounted(() => {
    socket.connect()
    
   
    if(topicId.value) socket.emit('join', topicId.value)

    socket.on('postCreated', () => {
        postListRef.value?.refresh() //referencja do postList
    })
    socket.on('topicLiked', ({ topicId: tid, likesCount }) => {
        if (topic.value?._id === tid) topic.value.likesCount = likesCount
    })
})

import { onUnmounted } from 'vue'
onUnmounted(() => {
    socket.disconnect()
})

function toggleTopicLike() { toggleLike(topic.value) }
function togglePostLike(p) { toggleLike(p, 'posts') }

</script>

<template>
  <div v-if="loading" class="status muted" style="text-align:center; padding: 40px;">Loading topic...</div>
  <div v-else-if="error && !topic" class="status error" style="text-align:center; padding: 40px;">{{ error }}</div>
  <div v-if="topic">
    <TopicHeader
      :topic="topic"
      :can-moderate="canModerate"
      :edit-mode="editMode"
      :edit-name="editName"
      :edit-description="editDescription"
      @toggle-edit="toggleEditMode"
      @update:editName="editName = $event"
      @update:editDescription="editDescription = $event"
      @save="saveTopicChanges"
    />

    <div class="section">
      <TopicSubtopics 
        :can-moderate="canModerate" 
        :topic-id="topicId"
      />
    </div>
    <div class="divider"></div>

    <ModerationPanel
      :can-moderate="canModerate"
      :topic-id="topicId"
    />

    <div v-if="isAdmin" class="toolbar">
      <button v-if="topic?.isClosed" class="btn ghost" @click="openTopic">Open Topic</button>
      <button v-else class="btn ghost" @click="closeTopic">Close Topic</button>
      <button v-if="topic?.isHidden" class="btn ghost" @click="unhideTopic">Unhide Topic</button>
      <button v-else class="btn ghost" @click="hideTopic">Hide Topic</button>
    </div>

    <div class="toolbar">
      <div style="flex:1"></div>
      <button class="btn ghost" type="button" @click="toggleTopicLike">
        {{ topic?.likedByMe ? 'Unlike' : 'Like' }} ({{ topic?.likesCount ?? 0 }})
      </button>
      <div v-if="topic?.isClosed" class="status warning inline">Topic is closed</div>
      <div v-else-if="topic?.isBlocked" class="status error inline">You are blocked</div>
      <button v-else class="btn" type="button" @click="composerOpen = true">New post</button>
    </div>

    <PostList
      ref="postListRef"
      :topic-id="topicId"
      :tags="tags"
      :is-closed="topic?.isClosed"
      @toggle-like="togglePostLike"
      @reply-to-post="handleReply"
    />


    <div class="divider"></div>

    <Teleport to="body">
      <div v-if="composerOpen" class="modal-backdrop" @click.self="composerOpen = false">
        <div class="modal">
          <div class="modal-header">
            <h2>New post</h2>
            <button class="btn ghost" type="button" @click="composerOpen = false">
              Close
            </button>
          </div>
          <PostComposer
            :topic-id="topicId"
            :tags="tags"
            :reply-context="replyContext"
            @success="handlePostSuccess"
            @cancel="composerOpen = false; replyContext = null"
          />
        </div>
      </div>
    </Teleport>

  </div>
</template>

<style scoped>
.info-banner {
  background: var(--accent);
  color: white;
  text-align: center;
  padding: 10px;
  border-radius: 8px;
  margin-bottom: 20px;
  cursor: pointer;
  font-weight: 500;
  box-shadow: 0 4px 12px rgba(var(--accent-rgb), 0.3);
  transition: transform 0.2s;
}
.info-banner:hover {
  transform: translateY(-2px);
}



.grid-form {
  display: grid;
  gap: 8px;
  grid-template-columns: 1fr 2fr;
}
@media (max-width: 600px) {
  .grid-form {
    grid-template-columns: 1fr;
  }
}
</style>

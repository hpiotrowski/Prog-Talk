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




// Forms & UI State

const composerOpen = ref(false)
const title = ref('')
const content = ref('')
const code = ref('')
const selectedTags = ref([])
const linkedPostIds = ref([])
const linkablePosts = ref([])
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
    const [topicRes, postsRes, tagsRes, allPostsRes] = await Promise.all([
      axios.get(`/topics/${topicId.value}`),
      axios.get(`/topics/${topicId.value}`),
      axios.get('/tags'),
      axios.get(`/posts/topic/${topicId.value}/all`).catch(() => ({ data: [] }))
    ])

    topic.value = topicRes.data
    editName.value = topicRes.data.name
    editDescription.value = topicRes.data.description
    
    // Tag
    tags.value = (tagsRes.data.tags || []).sort((a,b) => a.name.localeCompare(b.name))
    canModerate.value = !!topicRes.data.canModerate
    linkablePosts.value = allPostsRes.data || []

    socket.emit('join', topicId.value)

  } catch (err) {
    error.value = err.response?.data?.message || err.message
  } finally {
    loading.value = false
  }
}



watch(topicId, (newId) => {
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

async function submitPost() {
  if (!title.value || !content.value) return;
  try {
    await axios.post(`/posts/topic/${topicId.value}`, {
      title: title.value, content: content.value, code: code.value,
      tags: selectedTags.value, linkedPostIds: linkedPostIds.value
    })
    composerOpen.value = false
    title.value = ''; content.value = ''; code.value = ''; selectedTags.value = []; linkedPostIds.value = []
    
    postListRef.value?.refresh()
  } catch (err) { error.value = err.response?.data?.message || err.message }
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

function handleReply(post) { linkedPostIds.value = [post._id]; composerOpen.value = true }

async function navigateToPost(pid) {
    scrollToPost(pid)
}


function scrollToPost(id) {
    const el = document.getElementById('post-' + id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
}


onMounted(() => {
    socket.on('postCreated', () => {
        postListRef.value?.refresh()
    })
    socket.on('topicLiked', ({ topicId: tid, likesCount }) => {

        if (topic.value?._id === tid) topic.value.likesCount = likesCount
    })
})

function toggleTopicLike() { toggleLike(topic.value) }
function togglePostLike(p) { toggleLike(p, 'posts') }

</script>

<template>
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
      @navigate-to-post="navigateToPost"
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
            v-model:title="title"
            v-model:content="content"
            v-model:code="code"
            v-model:selectedTags="selectedTags"
            v-model:linkedPostIds="linkedPostIds"
            :tags="tags"
            :posts="linkablePosts"
            @submit="submitPost"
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

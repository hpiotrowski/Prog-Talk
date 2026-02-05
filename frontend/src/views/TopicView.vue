<script setup>
import { computed, ref, watch, nextTick, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { state } from '../state'
import { socket } from '../socket'
import axios from 'axios'
import hljs from 'highlight.js'
import 'highlight.js/styles/atom-one-dark.css'
import { useLikes } from '../composables/useLikes'

import TopicHeader from '../components/TopicHeader.vue'
import PostList from '../components/PostList.vue'
import PostComposer from '../components/PostComposer.vue'
import ModerationPanel from '../components/ModerationPanel.vue'

const route = useRoute()
const router = useRouter()
const { toggleLike } = useLikes()

const topic = ref(null)
const posts = ref([])
const loading = ref(false)
const error = ref('')
const subtopics = ref([])
const showSubtopicForm = ref(false)

// Forms & UI State
const newSubtopicName = ref('')
const newSubtopicDesc = ref('')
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
const modView = ref(false)
const blocksView = ref(false)
const modError = ref('')
const moderators = ref([])
const blocks = ref([])
const topicChildren = ref([])

// Mod Actions Inputs
const promoteEmail = ref('')
const blockEmail = ref('')
const blockReason = ref('')
const allowedTopics = ref([])

// Pagination / Sorting
const page = ref(1)
const limit = ref(5)
const total = ref(0)
const sort = ref('latest')
const newPostsPending = ref(0) 

const topicId = computed(() => route.params.id)
const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))

// dane
async function initTopicData() {
  if (!topicId.value) return;
  loading.value = true
  error.value = ''
  newPostsPending.value = 0
  
  try {
    const [topicRes, postsRes, tagsRes, allPostsRes] = await Promise.all([
      axios.get(`/topics/${topicId.value}`),
      fetchPosts(), 
      axios.get('/tags'),
      axios.get(`/posts/topic/${topicId.value}/all`).catch(() => ({ data: [] }))
    ])

    topic.value = topicRes.data
    editName.value = topicRes.data.name
    editDescription.value = topicRes.data.description
    
    // Subtopics
    const subRes = await axios.get('/topics/all', { params: { parentId: topicId.value } })
    subtopics.value = subRes.data || []
    
    // Posts
    posts.value = postsRes.items || []
    total.value = postsRes.total || 0
    
    // Tag
    tags.value = (tagsRes.data.tags || []).sort((a,b) => a.name.localeCompare(b.name))
    canModerate.value = !!topicRes.data.canModerate
    linkablePosts.value = allPostsRes.data || []

    socket.emit('join', topicId.value)

  } catch (err) {
    error.value = err.response?.data?.message || err.message
  } finally {
    loading.value = false
    await nextTick()
    highlightCode()
  }
}

function fetchPosts() {
  return axios.get(`/posts/topic/${topicId.value}`, {
      params: { sort: sort.value, page: page.value, limit: limit.value},
    }).then(r => r.data)
}


watch(topicId, (newId) => {
    if(!newId) router.push('/topics')
    else initTopicData()
}, { immediate: true })

watch(sort, () => { page.value=1; reloadPosts() })



async function createSubtopic() {
  try {
    await axios.post(`/topics/${topicId.value}/create`, { name: newSubtopicName.value, description: newSubtopicDesc.value })
    showSubtopicForm.value = false
    newSubtopicName.value = ''
    newSubtopicDesc.value = ''
    const subRes = await axios.get('/topics/all', { params: { parentId: topicId.value } })
    subtopics.value = subRes.data || []
  } catch (err) { alert(err.response?.data?.message || err.message) }
}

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
    
    
    page.value = 1
    sort.value = 'latest'
    await reloadPosts()
  } catch (err) { error.value = err.response?.data?.message || err.message }
}

async function reloadPosts() {
    loading.value = true
    newPostsPending.value = 0 
    try {
        const data = await fetchPosts()
        posts.value = data.items || []
        total.value = data.total || 0
        await nextTick()
        highlightCode()
    } catch(err) { console.error(err) } 
    finally { loading.value = false }
}

async function changePage(dir) {
    if (dir === 'next' && page.value < totalPages.value) page.value++
    else if (dir === 'prev' && page.value > 1) page.value--
    await reloadPosts()
}


async function toggleModView(){ modView.value=!modView.value; if(modView.value) loadMods() }
async function toggleBlockView(){ 
    blocksView.value=!blocksView.value; 
    if(blocksView.value){ loadBlocks(); loadTopicChildren() } 
}

async function loadMods(){
    try { 
        const {data} = await axios.get(`/topics/${topicId.value}/moderators`)
        moderators.value = data.moderators 
    } catch(err) { modError.value = err.message }
}
async function loadBlocks(){
    try {
        const {data} = await axios.get(`/topics/${topicId.value}/blocks`)
        blocks.value = data.blocks
    } catch(err) { modError.value = err.message }
}
async function loadTopicChildren(){
    try {
        const {data} = await axios.get('/topics/all', { params: { parentId: topicId.value } })
        topicChildren.value = data || []
    } catch(err) {} 
}

async function promoteMod(){ await modAction(() => axios.post(`/topics/${topicId.value}/promote`, {email: promoteEmail.value})); promoteEmail.value=''; loadMods() }
async function demoteMod(uid){ await modAction(() => axios.post(`/topics/${topicId.value}/demote`, {userId: uid})); loadMods() }
async function blockUser(){ await modAction(() => axios.post(`/topics/${topicId.value}/block`, {email: blockEmail.value, reason: blockReason.value, allowedTopicIds: allowedTopics.value})); blockEmail.value=''; loadBlocks() }
async function unblockUser(email){ await modAction(() => axios.post(`/topics/${topicId.value}/unblock`, {email})); loadBlocks() }

async function modAction(fn) {
    modError.value = ''
    try { await fn() } catch(err) { modError.value = err.response?.data?.message || err.message }
}

async function deletePost(post){
    if(!confirm("Delete post?")) return;
    try { await axios.delete(`/posts/${post._id}`); await reloadPosts() }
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
    const found = posts.value.find(p => p._id === pid)
    if(found) { scrollToPost(pid) }
    else { alert("Post is not on current page.") }
}

function scrollToPost(id) {
    const el = document.getElementById('post-' + id)
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

function highlightCode() {
  document.querySelectorAll('pre code').forEach((el) => { hljs.highlightElement(el) })
}


onMounted(() => {
    socket.on('postCreated', () => {
       
        if (page.value === 1) reloadPosts()
        else newPostsPending.value++
    })
    socket.on('topicCreated', (t) => { if(t.parentId === topicId.value) subtopics.value.push(t) })
    socket.on('topicLiked', ({ topicId: tid, likesCount }) => {
        if (topic.value?._id === tid) topic.value.likesCount = likesCount
        const s = subtopics.value.find(t => t._id === tid)
        if(s) s.likesCount = likesCount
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
    <div class="divider"></div>

    <ModerationPanel
      :can-moderate="canModerate"
      :mod-view="modView"
      :blocks-view="blocksView"
      :moderators="moderators"
      :blocks="blocks"
      :topic-children="topicChildren"
      :error="modError"
      v-model:promote-email="promoteEmail"
      v-model:block-email="blockEmail"
      v-model:block-reason="blockReason"
      v-model:allowed-topics="allowedTopics"
      @toggle-mod-view="toggleModView"
      @toggle-block-view="toggleBlockView"
      @promote="promoteMod"
      @demote="demoteMod"
      @block="blockUser"
      @unblock="unblockUser"
    />

    <div v-if="isAdmin" class="toolbar">
      <button v-if="topic?.isClosed" class="btn ghost" @click="openTopic">Open Topic</button>
      <button v-else class="btn ghost" @click="closeTopic">Close Topic</button>
      <button v-if="topic?.isHidden" class="btn ghost" @click="unhideTopic">Unhide Topic</button>
      <button v-else class="btn ghost" @click="hideTopic">Hide Topic</button>
    </div>

    <div class="toolbar">
      <label class="label inline">
        Sort
        <select v-model="sort">
          <option value="latest">Latest</option>
          <option value="oldest">Oldest</option>
        </select>
      </label>
      <button class="btn ghost" type="button" @click="toggleTopicLike">
        {{ topic?.likedByMe ? 'Unlike' : 'Like' }} ({{ topic?.likesCount ?? 0 }})
      </button>
      <div v-if="topic?.isClosed" class="status warning inline">Topic is closed</div>
      <div v-else-if="topic?.isBlocked" class="status error inline">You are blocked</div>
      <button v-else class="btn" type="button" @click="composerOpen = true">New post</button>
    </div>

    <div v-if="newPostsPending > 0" class="info-banner" @click="page = 1; reloadPosts(); newPostsPending = 0">
      {{ newPostsPending }} new post(s). Click to load latest.
    </div>

    <PostList
      :posts="posts"
      :loading="loading"
      :error="error"
      :tags="tags"
      :is-closed="topic?.isClosed"
      @toggle-like="togglePostLike"
      @delete-post="deletePost"
      @navigate-to-post="navigateToPost"
      @reply-to-post="handleReply"
    />
    <div v-if="totalPages > 1 || total > 0" class="flex justify-center items-center gap-4 mt-8 mb-8">
      <button class="btn ghost" :disabled="page <= 1" @click="changePage('prev')">Previous</button>
      <div class="muted text-sm flex flex-col items-center">
        <span>Page {{ page }} of {{ totalPages || 1 }}</span>
        <span class="text-xs opacity-75">({{ total }} posts)</span>
      </div>
      <button class="btn ghost" :disabled="page >= totalPages" @click="changePage('next')">Next</button>
    </div>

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

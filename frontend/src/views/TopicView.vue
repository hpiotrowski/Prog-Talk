<script setup>
import { computed, ref, watch, nextTick, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {state} from '../state'
import { socket } from '../socket'
import axios from 'axios'
import hljs from 'highlight.js'
import 'highlight.js/styles/github.css'
import TopicHeader from '../components/TopicHeader.vue'
import PostList from '../components/PostList.vue'
import PostComposer from '../components/PostComposer.vue'
import ModerationPanel from '../components/ModerationPanel.vue'

const route = useRoute()
const router = useRouter()

const topic = ref(null)
const posts = ref([])
const loading = ref(false)
const error = ref('')
const subtopics = ref([])
const showSubtopicForm = ref(false)
const newSubtopicName = ref('')
const newSubtopicDesc = ref('')

async function createSubtopic() {
  try {
    await axios.post(`/topics/${topic.value._id}/create`, {
      name: newSubtopicName.value,
      description: newSubtopicDesc.value
    })
    showSubtopicForm.value = false
    newSubtopicName.value = ''
    newSubtopicDesc.value = ''
    // Refresh subtopics
    const sRes = await axios.get('/topics/all', { params: { parentId: topic.value._id } })
    subtopics.value = Array.isArray(sRes.data) ? sRes.data : []
  } catch (err) {
    const msg = err.response?.data?.message || err.response?.data?.error || err.message
    alert(msg)
  }
}

const sort = ref('latest')
const title = ref('')
const content = ref('')
const code = ref('')
const tags = ref([])
const selectedTags = ref([])
const linkedPostIds = ref([])
const linkablePosts = ref([])
const composerOpen = ref(false)



const canModerate=ref(false)
const isAdmin = computed(() => state.user?.role === 'admin')

const editName=ref("")
const editDescription=ref("")
const editMode= ref(false)
const modView=ref(false)

const moderators=ref([])
const promoteEmail=ref("")

const blockEmail=ref("")
const blockReason=ref("")
const allowedTopics=ref([]) //wyjatki
const topicChildren=ref([]) //do checboxow
const blocks=ref([])
const blocksView=ref(false)


//pagination
const page=ref(1)
const limit=ref(5)
const total=ref(0)

async function closeTopic() {
  try {
    await axios.post(`/topics/${topicId.value}/close`)
    await loadTopic()
  } catch (err) {
    error.value = err.response?.data?.message || err.message
  }
}

async function openTopic() {
  try {
    await axios.post(`/topics/${topicId.value}/open`)
    await loadTopic()
  } catch (err) {
    error.value = err.response?.data?.message || err.message
  }
}

async function hideTopic() {
  try {
    await axios.post(`/topics/${topicId.value}/hide`)
    await loadTopic()
  } catch (err) {
    error.value = err.response?.data?.message || err.message
  }
}

async function unhideTopic() {
  try {
    await axios.post(`/topics/${topicId.value}/unhide`)
    await loadTopic()
  } catch (err) {
    error.value = err.response?.data?.message || err.message
  }
}

async function toggleTopicLike() {
  if (!topic.value?._id) return
  try {
    const { data } = await axios.post(`/topics/${topic.value._id}/like`)
    topic.value.likedByMe = !!data.liked
    topic.value.likesCount = data.likesCount ?? 0
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

async function togglePostLike(post) {
  if (!post?._id) return
  try {
    const { data } = await axios.post(`/posts/${post._id}/like`)
    post.likedByMe = !!data.liked
    post.likesCount = data.likesCount ?? 0
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}
async function deletePost(post){
  if (!post?._id) return
  try {
    await axios.delete(`/posts/${post._id}`)
    await loadPosts()
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}



const topicId = computed(() => route.params.id)


async function loadChildren(){
  try{
    const {data}=await axios.get('/topics/all', { params: { parentId: topicId.value } })
    topicChildren.value=Array.isArray(data) ? data : []
  }catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

async function loadBlocks(){
  try{
    const {data} =await axios.get(`/topics/${topicId.value}/blocks`)
    blocks.value=data.blocks
  }catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

async function blockUser(){
  try{
    await axios.post(`/topics/${topicId.value}/block`,{email:blockEmail.value,reason:blockReason.value,allowedTopicIds:allowedTopics.value})
    blockEmail.value="";
    blockReason.value=""
    allowedTopics.value=[]
    await loadBlocks()
  }catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}


async function unblockUser(email) {
  try{
    await axios.post(`/topics/${topicId.value}/unblock`,{email})
    await loadBlocks()
  }catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }

  
}

async function loadCanModerate() {
  try {
    const { data } = await axios.get(`/topics/${topicId.value}/can-moderate`)
    canModerate.value = !!data.canModerate
  } catch {
    canModerate.value = false
  }
}
async function loadTags() {
  try {
    const { data } = await axios.get('/tags')
    const all = Array.isArray(data.tags) ? data.tags : []
    tags.value = all.sort((a, b) => a.name.localeCompare(b.name))
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}
async function loadMods(){
  try{
    const {data}=await axios.get(`/topics/${topicId.value}/moderators`)
    moderators.value=Array.isArray(data.moderators) ? data.moderators : []
  }catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

async function promoteMod(){
  try{
    await axios.post(`/topics/${topicId.value}/promote`,{email:promoteEmail.value})
    promoteEmail.value=""
    await loadMods()
  }catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}
async function demoteMod(userId){
  try{
    await axios.post(`/topics/${topicId.value}/demote`,{userId:userId})
    await loadMods()
    
  }catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}


async function loadTopic() {
  try {
    const [topicRes, subtopicsRes] = await Promise.all([
      axios.get(`/topics/${topicId.value}`),
      axios.get('/topics/all', { params: { parentId: topicId.value } })
    ])
    topic.value = topicRes.data
    editName.value = topicRes.data.name
    editDescription.value = topicRes.data.description
    subtopics.value = Array.isArray(subtopicsRes.data) ? subtopicsRes.data : []
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

async function loadPosts() {
  loading.value = true
  error.value = ''
  let didLoad = false
  try {
    const { data } = await axios.get(`/posts/topic/${topicId.value}`, {
      params: { sort: sort.value,page:page.value,limit:limit.value},
    })
    total.value=data.total || 0;
    posts.value = data.items || []
    didLoad = true
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  } finally {
    loading.value = false
  }
  if (didLoad) {
    await nextTick()
    document.querySelectorAll('pre code').forEach((el) => {
      hljs.highlightElement(el)
    })
    }
  }


async function loadLinkablePosts() {
  try {
    const { data } = await axios.get(`/posts/topic/${topicId.value}/all`)
    linkablePosts.value = data || []
  } catch (err) {
    console.error('Failed to load linkable posts', err)
  }
}

const totalPages=computed(()=>Math.max(1,Math.ceil(total.value/limit.value)))



async function createPost() {
  if (!title.value || !content.value) {
    error.value = 'Title and content are required.'
    return false
  }
  try {
    await axios.post(`/posts/topic/${topicId.value}`, {
      title: title.value,
      content: content.value,
      code: code.value,
      tags: selectedTags.value,
      linkedPostIds: linkedPostIds.value,
    })
    title.value = ''
    content.value = ''
    code.value = ''
    selectedTags.value = []
    linkedPostIds.value = []
    await loadPosts()
    return true
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
    return false
  }
}

async function submitPost() {
  const ok = await createPost()
  if (ok) composerOpen.value = false
}



async function saveTopicChanges() {
  error.value = ''
  try {
    await axios.patch(`/topics/${topicId.value}`, {
      name: editName.value,
      description: editDescription.value,
    })
    await loadTopic()
    editMode.value = false
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

function toggleEditMode() {
  editMode.value = !editMode.value
  if (editMode.value && topic.value) {
    editName.value = topic.value.name
    editDescription.value = topic.value.description
  }
}

async function toggleModView(){
  modView.value=!modView.value;
  if(modView.value){
    await loadMods()
  }
}

async function toggleBlockView(){
  blocksView.value=!blocksView.value;
  if(blocksView.value){
    await loadBlocks()
    await loadChildren()
  }
}
function changePage(direction) {
  if (direction === 'next' && page.value < totalPages.value) {
    page.value += 1
  } else if (direction === 'prev' && page.value > 1) {
    page.value -= 1
  }
  loadPosts()
}

function handleReply(post) {
  linkedPostIds.value = [post._id]
  composerOpen.value = true
}

async function navigateToPost(postId) {
  
  const found = posts.value.find(p => p._id === postId)
  if (found) {
    scrollToPost(postId)
  } else {
    try {
      const { data } = await axios.get(`/posts/topic/${topicId.value}/post/${postId}/page`, {
        params: { sort: sort.value, limit: limit.value }
      })
      if (data.page) {
        page.value = data.page
        await loadPosts()
      
        await nextTick()
        scrollToPost(postId)
      }
    } catch (err) {
      console.error('Failed navigateToPost:', err)
      const msg = err.response?.data?.message || err.message
      error.value = `Could not find post location: ${msg}`
    }
  }
}

function scrollToPost(id) {
  const el = document.getElementById('post-' + id)
  if (el) {
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    el.style.transition = 'background-color 0.5s'
    const originalBg = el.style.backgroundColor
    el.style.backgroundColor = 'rgba(255, 255, 0, 0.2)'
    setTimeout(() => {
      el.style.backgroundColor = originalBg
    }, 2000)
  }
}





watch(topicId, async (id) => {
  if (!id) {
    router.push('/topics')
    return
  }
  await loadTopic()
  await loadPosts()
  await loadLinkablePosts()
  await loadCanModerate()
  selectedTags.value = []
  await loadTags()
  socket.connect()
  socket.emit('join', topicId.value)

}, { immediate: true })


onMounted(()=>{
  socket.on('postCreated', (post) => {
    loadPosts()
    loadLinkablePosts()
  })
  socket.on('postLiked', ({ postId, likesCount }) => {
    const post = posts.value.find(p => p._id === postId)
    if (post) post.likesCount = likesCount
  })
  socket.on('topicCreated', (newTopic) => {
    if (newTopic.parentId === topicId.value) {
      subtopics.value.push(newTopic)
    }
  })
})

watch(sort,()=>{
  page.value=1;
  loadPosts()
})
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
    <div>
      <button :disabled="page <=1" @click="changePage('prev')">Prev</button>
      <button :disabled="page>=totalPages" @click="changePage('next')">Next</button>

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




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

const sort = ref('latest')
const title = ref('')
const content = ref('')
const code = ref('')
const tags = ref([])
const selectedTags = ref([])
const linkedPostIds = ref([])
const linkablePosts = ref([])
const composerOpen = ref(false)

const subtopicName=ref("")
const subtopicDescription=ref("")
const subtopicModal=ref(false)

const canModerate=ref(false)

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
    const {data}=await axios.get('/topics/all')
     topicChildren.value=data.filter(t => String(t.parentId)===String(topicId.value))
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
    const { data } = await axios.get(`/topics/${topicId.value}`)
    topic.value = data
    editName.value=data.name
    editDescription.value=data.description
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

async function createSubtopic(){
  try{
    await axios.post(`/topics/${topicId.value}/create`,{name:subtopicName.value,description:subtopicDescription.value})
    subtopicName.value="";
    subtopicDescription.value=""
    await loadTopic()
  }catch(err){
    error.value = err.response?.data?.message || err.response?.data?.error || err.message

  }finally{
    subtopicModal.value=false
  }

}

async function updateTopic() {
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
})

watch(sort,()=>{
  page.value=1;
  loadPosts()
})
</script>

<template>
  <div class="panel">
    <TopicHeader
      :topic="topic"
      :can-moderate="canModerate"
      :edit-mode="editMode"
      :edit-name="editName"
      :edit-description="editDescription"
      @toggle-edit="editMode = !editMode"
      @update:editName="editName = $event"
      @update:editDescription="editDescription = $event"
      @save="updateTopic"
    />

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
      <button v-if="!topic?.isClosed" class="btn" type="button" @click="composerOpen = true">New post</button>
      <div v-else class="status warning inline">Topic is closed</div>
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
    <div class="divider"></div>
    <div v-if="canModerate">
   <h2>New subtopic</h2>
  <button type="button" class="btn" @click="subtopicModal = true">Add subtopic</button>
  <Teleport to="body">
    <div v-if="subtopicModal" class="modal-backdrop" @click.self="subtopicModal = false">
      <div class="modal">
        <div class="modal-header">
          <h2>New subtopic</h2>
          <button class="btn ghost" type="button" @click="subtopicModal = false">
            Close
          </button>
        </div>
        <form class="stack" @submit.prevent="createSubtopic">
          <label class="label">
            Name
            <input v-model="subtopicName" required />
          </label>
          <label class="label">
            Description
            <textarea v-model="subtopicDescription" required></textarea>
          </label>
          <button class="btn" type="submit">Create subtopic</button>
        </form>
      </div>
    </div>
  </Teleport>
</div>


  </div>
</template>

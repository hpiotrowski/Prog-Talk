<script setup>
import { computed, ref, watch, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import hljs from 'highlight.js'
import 'highlight.js/styles/github.css'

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
      params: { sort: sort.value },
    })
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

async function createPost() {
  if (!title.value || !content.value) {
    error.value = 'Title and content are required.'
    return
  }
  try {
    await axios.post(`/posts/topic/${topicId.value}`, {
      title: title.value,
      content: content.value,
      code: code.value,
      tags: selectedTags.value,
    })
    title.value = ''
    content.value = ''
    code.value = ''
    selectedTags.value = []
    await loadPosts()
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

function tagLabel(id) {
  const tag = tags.value.find((item) => String(item._id) === String(id))
  return tag ? tag.name : ''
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






watch(topicId, async (id) => {
  if (!id) {
    router.push('/topics')
    return
  }
  await loadTopic()
  await loadPosts()
  await loadCanModerate()
  selectedTags.value = []
  await loadTags()

}, { immediate: true })

watch(sort, loadPosts)
</script>

<template>
  <div class="panel">
    <div class="topic-header">
      <div>
        <h1>{{ topic?.name || 'Topic' }}</h1>
        <p class="muted">{{ topic?.description || 'No description.' }}</p>
      </div>
      <div class="stack">
        <button
          v-if="canModerate"
          class="btn ghost"
          type="button"
          @click="editMode = !editMode"
        >
          Edit topic
        </button>
        <RouterLink class="btn ghost" to="/topics">Back</RouterLink>
      </div>
    </div>

    <form v-if="canModerate && editMode" class="stack" @submit.prevent="updateTopic">
      <label class="label">
        Name
        <input v-model="editName" required />
      </label>
      <label class="label">
        Description
        <textarea v-model="editDescription" required></textarea>
      </label>
      <button class="btn" type="submit">Save changes</button>
    </form>

    <div v-if="canModerate" class="section">
      <div class="toolbar">
        <button class="btn ghost" type="button" @click="toggleModView">
          Moderation tools
        </button>
        <button class="btn ghost" type="button" @click="toggleBlockView">
          Blocks
        </button>
      </div>

      <div v-if="modView" class="stack">
        <h2>Moderators</h2>
        <div v-if="moderators.length === 0" class="muted">No moderators yet.</div>
        <div v-else class="list">
          <div v-for="mod in moderators" :key="mod._id" class="card">
            <div><strong>{{ mod.username }}</strong> — {{ mod.email }}</div>
            <button class="btn ghost" type="button" @click="demoteMod(mod._id)">Demote</button>
          </div>
        </div>

        <div class="divider"></div>

        <h3>Promote by email</h3>
        <form class="stack" @submit.prevent="promoteMod">
          <label class="label">
            User email
            <input v-model="promoteEmail" type="email" required />
          </label>
          <button class="btn" type="submit">Promote</button>
        </form>

      </div>

      <div v-if="blocksView" class="stack">
        <h2>Blocks</h2>
        <div v-if="blocks.length === 0" class="muted">No blocks in this topic.</div>
        <div v-else class="list">
          <div v-for="block in blocks" :key="block._id" class="card">
            <div><strong>{{ block.username }}</strong> — {{ block.email }}</div>
            <button type="button" class="btn ghost" @click="unblockUser(block.email)">Unblock</button>
          </div>
        </div>

        <div class="divider"></div>

        <h3>Block user</h3>
        <form class="stack" @submit.prevent="blockUser">
          <label class="label">
            Email
            <input v-model="blockEmail" type="email" required />
          </label>
          <label class="label">
            Reason
            <input v-model="blockReason" type="text" />
          </label>
          <div v-if="topicChildren.length" class="stack">
            <div class="muted">Allow access to subtopic</div>
            <div class="list">
              <label v-for="child in topicChildren" :key="child._id" class="label inline">
                <input type="checkbox" :value="child._id" v-model="allowedTopics" />
                {{ child.name }}
              </label>
            </div>
          </div>
          <button class="btn" type="submit">Block user</button>
        </form>
      </div>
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
    </div>

    <div v-if="loading" class="muted">Loading posts...</div>
    <div v-else-if="error" class="status error">{{ error }}</div>
    <div v-else-if="posts.length === 0" class="muted">No posts yet.</div>
    <div v-else class="list">
      <article v-for="post in posts" :key="post._id" class="card">
        <h3>{{ post.title }}</h3>
        <p class="muted">{{ post.content }}</p>
        <pre v-if="post.code"><code>{{ post.code }}</code></pre>
        <div v-if="post.tags && post.tags.length" class="muted">
          <span v-for="tagId in post.tags" :key="tagId">#{{ tagLabel(tagId) }} </span>
        </div>
        <div class="toolbar">
          <button class="btn ghost" type="button" @click="togglePostLike(post)">
            {{ post.likedByMe ? 'Unlike' : 'Like' }} ({{ post.likesCount ?? 0 }})
          </button>
        </div>
      </article>
    </div>

    <div class="divider"></div>

    <h2>New post</h2>
    <form class="stack" @submit.prevent="createPost">
      <label class="label">
        Title
        <input v-model="title" required />
      </label>
      <label class="label">
        Content
        <textarea v-model="content" required></textarea>
      </label>
      <label class="label">
        Code
        <textarea v-model="code"></textarea>
      </label>
      <label v-if="tags.length" class="label">
        Tags
        <select v-model="selectedTags" multiple>
          <option v-for="tag in tags" :key="tag._id" :value="tag._id">
            {{ tag.name }}
          </option>
        </select>
      </label>
      <div v-else class="muted">No tags available.</div>
      <button class="btn" type="submit">Publish</button>
    </form>
    <div class="divider"></div>
    <div v-if="canModerate">
   <h2>New subtopic</h2>
  <button type="button" @click="subtopicModal=!subtopicModal">+</button> 
<form v-if="subtopicModal" class="stack" @submit.prevent="createSubtopic">
  <label class="label">
    Name
    <input v-model="subtopicName" required />
  </label>
  <label class="label">
    Description
    <textarea v-model="subtopicDescription" required></textarea>
  </label>
  <button class="btn" type="submit" >Create subtopic</button>
</form>
</div>


  </div>
</template>

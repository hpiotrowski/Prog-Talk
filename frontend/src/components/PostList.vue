<script setup>
import { ref, onMounted, onUnmounted, nextTick, watch, computed } from 'vue'
import { state } from '../state'
import axios from 'axios'
import hljs from 'highlight.js'
import 'highlight.js/styles/atom-one-dark.css'
import { socket } from '../socket'

const props = defineProps({
  topicId: { type: String, required: true },
  tags: { type: Array, default: () => [] },
  isClosed: { type: Boolean, default: false },
})

const emit = defineEmits(['toggle-like', 'reply-to-post'])

const posts = ref([])
const loading = ref(false)
const error = ref('')

// Pagination / Sorting
const page = ref(1)
const limit = ref(5)
const total = ref(0)
const sort = ref('latest')

onMounted(() => {
    socket.on('postLiked', ({ postId, likesCount }) => {
        const p = posts.value.find(x => x._id === postId)
        if(p) p.likesCount = likesCount
    })

    socket.on('postCreated', (newPost) => {
        if(newPost.topicId !== props.topicId) return;

        
        if (page.value === 1 && sort.value === 'latest') {
             posts.value.unshift(newPost)
        } else {
           
             state.showToast(`New post from ${newPost.authorId?.username || 'someone'}!`, 'info')
        }
    })
    socket.on('postDeleted', (deletedPost) => {
        if(deletedPost.topicId !== props.topicId) return;
        posts.value = posts.value.filter(p => p._id !== deletedPost._id)
        state.showToast('Post was deleted', 'info')
    })
})

onUnmounted(() => {
    socket.off('postLiked')
    socket.off('postCreated')
})

const totalPages = computed(() => Math.max(1, Math.ceil(total.value / limit.value)))

async function fetchPosts() {
  if(!props.topicId) return;
  loading.value = true
  error.value = ''
  try {
      const { data } = await axios.get(`/posts/topic/${props.topicId}`, {
        params: { sort: sort.value, page: page.value, limit: limit.value},
      })
      posts.value = data.items || []
      total.value = data.total || 0
  } catch(err) {
      error.value = err.response?.data?.message || err.message
  } finally {
      loading.value = false
  }
}

function refresh() {   
    // refresh tylko gdy page=1 i sort latest
    
    if (page.value === 1 && sort.value === 'latest') {
        fetchPosts()
    }
}


defineExpose({ refresh })

function tagLabel(id) {
  const tag = props.tags.find((item) => String(item._id) === String(id))
  return tag ? tag.name : ''
}

function toggleLike(post) {
  emit('toggle-like', post)
}

async function deletePost(post){
  try { 
      await axios.delete(`/posts/${post._id}`); 
      await fetchPosts() 
      state.showToast('Post deleted', 'success')
  }
  catch(err) { 
      
      state.showToast(err.message, 'error')
  }
}

async function navigateToPost(postId) {
    const pid = typeof postId === 'object' ? postId._id : postId //jesli obiket to _id, jesli string to string
   
   
    const found = posts.value.find(p => p._id === pid) //jesli juz jest zladownay to scroll
    if (found) {
        scrollToPost(pid)
        return
    }
    try {
        const { data } = await axios.get(`/posts/topic/${props.topicId}/post/${pid}/page`, { //pobieramy strone
            params: { limit: limit.value, sort: sort.value }
        })

        if (data.page) {
            page.value = data.page //zmiana strony
            const unwatch = watch(posts, () => {
                 
                 nextTick(() => { scrollToPost(pid) })
                 unwatch()
            })
        }
    } catch (err) {
        alert("Could not find post (maybe deleted?)")
    }
}

function scrollToPost(id) {
    nextTick(() => {
        const el = document.getElementById('post-' + id)
        if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' })
        }
    })
}

function getPostTitle(id) {
  if (typeof id === 'object' && id.title) return id.title;
  const found = posts.value.find(p => p._id === id);
  return found ? found.title : 'Unknown Post';
}

function canDelete(post) {
  if(post.isDeleted) return false;
  if (!state.user) return false
  if (state.user.role === 'admin') return true
  const authorId = post.authorId?._id || post.authorId
  const userId = state.user._id || state.user.id
  return String(authorId) === String(userId)
}

function highlight() {
  document.querySelectorAll('pre code').forEach((el) => { hljs.highlightElement(el) })
}

watch(() => posts.value, async () => {
    await nextTick()
    highlight()
}, { deep: true })

watch([() => props.topicId, sort, page], fetchPosts, { immediate: true })//pobiera posty,gdy zmieniamy opcje

async function changePage(dir) {
    if (dir === 'next' && page.value < totalPages.value) page.value++
    else if (dir === 'prev' && page.value > 1) page.value--
}

function truncate(text, length) {
  if (!text) return '';
  return text.length > length ? text.substring(0, length) + '...' : text;
}

</script>

<template>
  <div class="toolbar">
      <label class="label inline">
        Sort
        <select v-model="sort">
          <option value="latest">Latest</option>
          <option value="oldest">Oldest</option>
        </select>
      </label>
  </div>

  <div v-if="loading" class="muted">Loading posts...</div>
  <div v-else-if="error" class="status error">{{ error }}</div>
  <div v-else-if="posts.length === 0" class="muted">No posts yet.</div>
  <div v-else class="list">
    <article v-for="post in posts" :key="post._id" class="card" :id="'post-' + post._id" style="padding: 16px;">
      <div class="flex justify-between items-start mb-2">
         <div>
            <div v-if="post.authorId?.username" class="text-sm muted">
              <strong>{{ post.authorId.username }}</strong> &bull; {{ new Date(post.createdAt).toLocaleDateString() }}
              <span v-if="post.isDeleted" class="status error inline" style="margin-left:8px; padding: 2px 6px; font-size: 12px;">DELETED</span>
            </div>
            <h3 class="mt-2" style="font-size: 18px;" :style="{ opacity: post.isDeleted ? 0.6 : 1 }">{{ post.title }}</h3>
         </div>
      </div>

      <p class="muted" style="color: var(--ink);">{{ post.content }}</p>
      <pre v-if="post.code" class="mt-2 text-sm"><code>{{ post.code }}</code></pre>
      
      <div v-if="post.tags && post.tags.length" class="muted mt-2 text-sm">
        <span v-for="tagId in post.tags" :key="tagId">#{{ tagLabel(tagId) }} </span>
      </div>
       <div v-if="post.linkedPostIds && post.linkedPostIds.length" class="mt-2">
        <div 
          v-for="link in post.linkedPostIds" 
          :key="link._id || link"
          class="quote-block"
          @click="navigateToPost(link._id || link)"
        >
           <div class="quote-header">
             <span class="author">Replying to {{ link.authorId?.username || 'Unknown' }}</span>
             <span class="date" v-if="link.createdAt">&bull; {{ new Date(link.createdAt).toLocaleDateString() }}</span>
           </div>
           <div class="quote-content">
             <strong>{{ link.title }}</strong>
             <span class="muted"> - {{ truncate(link.content, 60) }}</span>
           </div>
        </div>
      </div>

      <div class="toolbar mt-4" style="margin-bottom:0; gap:8px;">
        <button class="btn ghost sm" type="button" @click="toggleLike(post)">
          {{ post.likedByMe ? 'Unlike' : 'Like' }} ({{ post.likesCount ?? 0 }})
        </button>
        <button v-if="!post.isDeleted"class="btn ghost sm" type="button" :disabled="isClosed" @click="$emit('reply-to-post', post)">Reply</button>
        <button v-if="canDelete(post)" class="btn ghost sm" style="color:var(--danger); border-color:var(--danger);" @click="deletePost(post)">Delete</button>
      </div>
    </article>
  </div>

  <div v-if="totalPages > 1 || total > 0" class="flex justify-center items-center gap-4 mt-8 mb-8">
      <button class="btn ghost" :disabled="page <= 1" @click="changePage('prev')">Previous</button>
      <div class="muted text-sm flex flex-col items-center">
        <span>Page {{ page }} of {{ totalPages || 1 }}</span>
        <span class="text-xs opacity-75">({{ total }} posts)</span>
      </div>
      <button class="btn ghost" :disabled="page >= totalPages" @click="changePage('next')">Next</button>
  </div>
</template>

<style scoped>
.quote-block {
  border-left: 3px solid var(--accent);
  background: rgba(var(--accent-rgb), 0.05); 
  background: #f5f5f5; 
  padding: 8px 12px;
  border-radius: 4px; 
  margin-top: 8px;
  cursor: pointer;
  transition: background 0.2s;
}

.quote-block:hover {
  background: #e0e0e0;
}

.quote-header {
  font-size: 0.75rem;
  color: var(--muted);
  margin-bottom: 2px;
}

.quote-content {
  font-size: 0.9rem;
  color: var(--ink);
}
</style>

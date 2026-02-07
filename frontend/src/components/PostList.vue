<script setup>
import { onMounted, nextTick, watch } from 'vue'
import { state } from '../state'
import hljs from 'highlight.js'
import 'highlight.js/styles/atom-one-dark.css'
const props = defineProps({
  posts: {
    type: Array,
    default: () => [],
  },
  loading: {
    type: Boolean,
    default: false,
  },
  error: {
    type: String,
    default: '',
  },
  tags: {
    type: Array,
    default: () => [],
  },
  isClosed: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['toggle-like','delete-post', 'navigate-to-post', 'reply-to-post'])

function tagLabel(id) {
  const tag = props.tags.find((item) => String(item._id) === String(id))
  return tag ? tag.name : ''
}

function toggleLike(post) {
  emit('toggle-like', post)
}

function deletePost(post){
  emit("delete-post",post)
}

function getPostTitle(id) {
 
  if (typeof id === 'object' && id.title) return id.title;
  
  const found = props.posts.find(p => p._id === id);
  return found ? found.title : 'Unknown Post';
}

function canDelete(post) {
  if (!state.user) return false
  if (state.user.role === 'admin') return true
  const authorId = post.authorId?._id || post.authorId
  const userId = state.user._id || state.user.id
  return String(authorId) === String(userId)
}

function highlight() {
  document.querySelectorAll('pre code').forEach((el) => { hljs.highlightElement(el) })
}

watch(() => props.posts, async () => {
    await nextTick()
    highlight()
}, { deep: true, immediate: true })

onMounted(() => {
    highlight()
})
</script>

<template>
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
       <div v-if="post.linkedPostIds && post.linkedPostIds.length" class="muted mt-2 text-sm">
        <strong>Linked:</strong>
        <span v-for="(linkId, index) in post.linkedPostIds" :key="linkId._id || linkId">
           <a href="#" @click.prevent="$emit('navigate-to-post', linkId._id || linkId)">{{ getPostTitle(linkId) }}</a><span v-if="index < post.linkedPostIds.length - 1">, </span>
        </span>
      </div>

      <div class="toolbar mt-4" style="margin-bottom:0; gap:8px;">
        <button class="btn ghost sm" type="button" @click="toggleLike(post)">
          {{ post.likedByMe ? 'Unlike' : 'Like' }} ({{ post.likesCount ?? 0 }})
        </button>
        <button class="btn ghost sm" type="button" :disabled="isClosed" @click="$emit('reply-to-post', post)">Reply</button>
        <button v-if="canDelete(post)" class="btn ghost sm" style="color:var(--danger); border-color:var(--danger);" @click="deletePost(post)">Delete</button>
      </div>
    </article>
  </div>
</template>

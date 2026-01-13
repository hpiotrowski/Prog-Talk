<script setup>
import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'

const route = useRoute()
const router = useRouter()

const topic = ref(null)
const posts = ref([])
const loading = ref(false)
const error = ref('')

const sort = ref('latest')
const title = ref('')
const content = ref('')

const topicId = computed(() => route.params.id)

async function loadTopic() {
  try {
    const { data } = await axios.get(`/topics/${topicId.value}`)
    topic.value = data
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

async function loadPosts() {
  loading.value = true
  error.value = ''
  try {
    const { data } = await axios.get(`/posts/topic/${topicId.value}`, {
      params: { sort: sort.value },
    })
    posts.value = data.items || []
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  } finally {
    loading.value = false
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
    })
    title.value = ''
    content.value = ''
    await loadPosts()
  } catch (err) {
    error.value = err.response?.data?.message || err.response?.data?.error || err.message
  }
}

watch(topicId, async (id) => {
  if (!id) {
    router.push('/topics')
    return
  }
  await loadTopic()
  await loadPosts()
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
      <RouterLink class="btn ghost" to="/topics">Back</RouterLink>
    </div>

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
      <article v-for="post in posts" :key="post._id" class="card">
        <h3>{{ post.title }}</h3>
        <p class="muted">{{ post.content }}</p>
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
      <button class="btn" type="submit">Publish</button>
    </form>
  </div>
</template>

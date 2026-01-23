<script setup>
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
})

const emit = defineEmits(['toggle-like','delete-post'])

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
</script>

<template>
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
        <button class="btn ghost" type="button" @click="toggleLike(post)">
          {{ post.likedByMe ? 'Unlike' : 'Like' }} ({{ post.likesCount ?? 0 }})
        </button>
        <button @click="deletePost(post)">Delete Post</button>
      </div>
    </article>
  </div>
</template>

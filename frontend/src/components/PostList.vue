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
</script>

<template>
  <div v-if="loading" class="muted">Loading posts...</div>
  <div v-else-if="error" class="status error">{{ error }}</div>
  <div v-else-if="posts.length === 0" class="muted">No posts yet.</div>
  <div v-else class="list">
    <article v-for="post in posts" :key="post._id" class="card" :id="'post-' + post._id">
      <h3>{{ post.title }}</h3>
      <div v-if="post.authorId?.username" class="muted text-sm mb-2" style="font-size: 0.85em;">
        by {{ post.authorId.username }} &bull; {{ new Date(post.createdAt).toLocaleDateString() }}
      </div>
      <p class="muted">{{ post.content }}</p>
      <pre v-if="post.code"><code>{{ post.code }}</code></pre>
      <div v-if="post.tags && post.tags.length" class="muted">
        <span v-for="tagId in post.tags" :key="tagId">#{{ tagLabel(tagId) }} </span>
      </div>
       <div v-if="post.linkedPostIds && post.linkedPostIds.length" class="muted">
        <strong>Linked:</strong>
        <span v-for="(linkId, index) in post.linkedPostIds" :key="linkId._id || linkId">
           <a href="#" @click.prevent="$emit('navigate-to-post', linkId._id || linkId)">{{ getPostTitle(linkId) }}</a><span v-if="index < post.linkedPostIds.length - 1">, </span>
        </span>
      </div>
      <div class="toolbar">
        <button class="btn ghost" type="button" @click="toggleLike(post)">
          {{ post.likedByMe ? 'Unlike' : 'Like' }} ({{ post.likesCount ?? 0 }})
        </button>
        <button class="btn ghost" type="button" :disabled="isClosed" @click="$emit('reply-to-post', post)">Reply</button>
        <button @click="deletePost(post)">Delete Post</button>
      </div>
    </article>
  </div>
</template>

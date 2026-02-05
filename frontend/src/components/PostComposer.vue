<script setup>


const props = defineProps({

  tags: {
    type: Array,
    default: () => [],
  },

  posts: {
    type: Array,
    default: ()=>[]
  }
})

const emit = defineEmits([

  'submit',
])

const title = defineModel('title', { default: '' })
const content = defineModel('content', { default: '' })
const code = defineModel('code', { default: '' })
const selectedTags = defineModel('selectedTags', { default: () => [] })
const linkedPostIds = defineModel('linkedPostIds', { default: () => [] })

function onSubmit() {
  emit('submit')
}
</script>

<template>
  <form class="stack" @submit.prevent="onSubmit">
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

    <label v-if="posts.length" class="label">
      Link Posts
      <select v-model="linkedPostIds" multiple>
        <option v-for="post in posts" :key="post._id" :value="post._id">
           {{ post.title }}
        </option>
      </select>
    </label>
    <div v-else class="muted">No posts available to link.</div>

    <button class="btn" type="submit">Publish</button>
  </form>
</template>

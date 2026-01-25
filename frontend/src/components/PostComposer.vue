<script setup>
import { computed } from 'vue'

const props = defineProps({
  title: {
    type: String,
    default: '',
  },
  content: {
    type: String,
    default: '',
  },
  code: {
    type: String,
    default: '',
  },
  tags: {
    type: Array,
    default: () => [],
  },
  selectedTags: {
    type: Array,
    default: () => [],
  },
  linkedPostIds: {
    type: Array,
    default: () => [],
  },
  posts: {
    type: Array,
    default: ()=>[]
  }
})

const emit = defineEmits([
  'update:title',
  'update:content',
  'update:code',
  'update:selectedTags',
  'update:linkedPostIds',
  'submit',
])

const titleModel = computed({
  get: () => props.title,
  set: (value) => emit('update:title', value),
})

const contentModel = computed({
  get: () => props.content,
  set: (value) => emit('update:content', value),
})

const codeModel = computed({
  get: () => props.code,
  set: (value) => emit('update:code', value),
})

const selectedTagsModel = computed({
  get: () => props.selectedTags,
  set: (value) => emit('update:selectedTags', value),
})

const linkedPostIdsModel = computed({
  get: () => props.linkedPostIds,
  set: (value) => emit('update:linkedPostIds', value),
})

function onSubmit() {
  emit('submit')
}
</script>

<template>
  <form class="stack" @submit.prevent="onSubmit">
    <label class="label">
      Title
      <input v-model="titleModel" required />
    </label>
    <label class="label">
      Content
      <textarea v-model="contentModel" required></textarea>
    </label>
    <label class="label">
      Code
      <textarea v-model="codeModel"></textarea>
    </label>
    <label v-if="tags.length" class="label">
      Tags
      <select v-model="selectedTagsModel" multiple>
        <option v-for="tag in tags" :key="tag._id" :value="tag._id">
          {{ tag.name }}
        </option>
      </select>
    </label>
    <div v-else class="muted">No tags available.</div>

    <label v-if="posts.length" class="label">
      Link Posts
      <select v-model="linkedPostIdsModel" multiple>
        <option v-for="post in posts" :key="post._id" :value="post._id">
           {{ post.title }}
        </option>
      </select>
    </label>
    <div v-else class="muted">No posts available to link.</div>

    <button class="btn" type="submit">Publish</button>
  </form>
</template>

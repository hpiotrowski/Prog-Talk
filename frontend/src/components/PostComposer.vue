<script setup>
import { ref, watch, toRef } from 'vue'
import axios from 'axios'

const props = defineProps({
  topicId: { type: String, required: true },
  tags: { type: Array, default: () => [] },
  replyContext: { type: Object, default: null }
})

const emit = defineEmits(['success', 'cancel'])

const title = ref('')
const content = ref('')
const code = ref('')
const selectedTags = ref([])
const error = ref('')
const loading = ref(false)


watch(() => props.replyContext, (ctx) => {
    if(ctx) {
    }
}, { immediate: true })

async function submitPost() {
  if (!title.value || !content.value) return;
  loading.value = true
  error.value = ''
  
  try {
    const payload = {
      title: title.value, 
      content: content.value, 
      code: code.value,
      tags: selectedTags.value, 
      linkedPostIds: props.replyContext ? [props.replyContext._id] : []
    }

    await axios.post(`/posts/topic/${props.topicId}`, payload)
    
    title.value = ''; content.value = ''; code.value = ''; selectedTags.value = []
    
    emit('success')
  } catch (err) { 
      error.value = err.response?.data?.message || err.message 
  } finally {
      loading.value = false
  }
}
</script>

<template>
  <form class="stack" @submit.prevent="submitPost">
    <label class="label">
      Title
      <input v-model="title" required :disabled="loading" />
    </label>
    <label class="label">
      Content
      <textarea v-model="content" required :disabled="loading"></textarea>
    </label>
    <label class="label">
      Code
      <textarea v-model="code" :disabled="loading"></textarea>
    </label>
    <label v-if="tags.length" class="label">
      Tags
      <select v-model="selectedTags" multiple :disabled="loading">
        <option v-for="tag in tags" :key="tag._id" :value="tag._id">
          {{ tag.name }}
        </option>
      </select>
    </label>
    <div v-else class="muted">No tags available.</div>

    <div v-if="replyContext" class="status info">
        Replying to: <strong>{{ replyContext.title }}</strong>
    </div>

    <div v-if="error" class="status error">{{ error }}</div>

    <div class="flex justify-end gap-2 mt-2">
        <button class="btn ghost" type="button" @click="$emit('cancel')" :disabled="loading">Cancel</button>
        <button class="btn" type="submit" :disabled="loading">
            {{ loading ? 'Publishing...' : 'Publish' }}
        </button>
    </div>
  </form>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  tags: { type: Array, default: () => [] }
})

const emit = defineEmits(['create', 'delete'])
const newTagName = ref('')

function handleCreate() {
  if (!newTagName.value) return
  emit('create', newTagName.value)
  newTagName.value = ''
}
</script>

<template>
  <section class="section">
    <h2>Global tags</h2>
    <form class="stack" @submit.prevent="handleCreate">
      <label class="label">
        Name
        <input v-model="newTagName" required />
      </label>
      <button class="btn" type="submit">Add tag</button>
    </form>
    <div v-if="tags.length === 0" class="muted">No global tags.</div>
    <div v-else class="list">
      <div v-for="tag in tags" :key="tag._id" class="card">
        <div><strong>{{ tag.name }}</strong></div>
        <div class="toolbar">
          <button class="btn ghost" type="button" @click="emit('delete', tag._id)">
            Delete
          </button>
        </div>
      </div>
    </div>
  </section>
</template>

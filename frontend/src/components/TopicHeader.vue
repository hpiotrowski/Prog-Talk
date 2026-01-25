<script setup>
import { computed } from 'vue'

const props = defineProps({
  topic: {
    type: Object,
    default: null,
  },
  canModerate: {
    type: Boolean,
    default: false,
  },
  editMode: {
    type: Boolean,
    default: false,
  },
  editName: {
    type: String,
    default: '',
  },
  editDescription: {
    type: String,
    default: '',
  },
})

const emit = defineEmits([
  'toggle-edit',
  'update:editName',
  'update:editDescription',
  'save',
])

const editNameModel = computed({
  get: () => props.editName,
  set: (value) => emit('update:editName', value),
})

const editDescriptionModel = computed({
  get: () => props.editDescription,
  set: (value) => emit('update:editDescription', value),
})

function onSave() {
  emit('save')
}
</script>

<template>
 
  <div class="breadcrumbs">
    <RouterLink to="/topics">Topics</RouterLink>
    <template v-if="topic?.parentId">
      <span class="sep">/</span>
      <RouterLink :to="`/topics/${topic.parentId._id}`">{{ topic.parentId.name }}</RouterLink>
    </template>
    <span class="sep">/</span>
    <span class="current">{{ topic?.name || 'Topic' }}</span>
  </div>

  <div class="topic-header flex justify-between items-start">
    <div>
      <h1>{{ topic?.name || 'Topic' }}</h1>
      <p class="muted">
        {{ topic?.description || 'No description.' }}
        <span v-if="topic?.creator?.username"> &bull; Created by {{ topic.creator.username }}</span>
      </p>
    </div>
    
    <!-- Action Bar -->
    <div class="flex gap-2">
      <button
        v-if="canModerate"
        class="btn ghost sm"
        type="button"
        @click="$emit('toggle-edit')"
      >
        Edit Topic
      </button>
    </div>
  </div>

  <form v-if="canModerate && editMode" class="stack mb-4 card" @submit.prevent="onSave">
    <h3 style="margin:0">Edit Topic</h3>
    <label class="label">
      Name
      <input v-model="editNameModel" required />
    </label>
    <label class="label">
      Description
      <textarea v-model="editDescriptionModel" required></textarea>
    </label>
    <div class="flex gap-2 justify-end">
        <button class="btn ghost" type="button" @click="$emit('toggle-edit')">Cancel</button>
        <button class="btn" type="submit">Save changes</button>
    </div>
  </form>
</template>

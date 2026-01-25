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
  <div class="topic-header">
    <div>
      <div v-if="topic?.parentId" class="mb-2">
        <RouterLink :to="`/topics/${topic.parentId._id}`" class="text-sm">
          &uarr; Parent: {{ topic.parentId.name }}
        </RouterLink>
      </div>
      <h1>{{ topic?.name || 'Topic' }}</h1>
      <p class="muted">
        {{ topic?.description || 'No description.' }}
        <span v-if="topic?.creator?.username"> &bull; Created by {{ topic.creator.username }}</span>
      </p>
    </div>
    <div class="stack">
      <button
        v-if="canModerate"
        class="btn ghost"
        type="button"
        @click="$emit('toggle-edit')"
      >
        Edit topic
      </button>
      <RouterLink class="btn ghost" to="/topics">Back</RouterLink>
    </div>
  </div>

  <form v-if="canModerate && editMode" class="stack" @submit.prevent="onSave">
    <label class="label">
      Name
      <input v-model="editNameModel" required />
    </label>
    <label class="label">
      Description
      <textarea v-model="editDescriptionModel" required></textarea>
    </label>
    <button class="btn" type="submit">Save changes</button>
  </form>
</template>

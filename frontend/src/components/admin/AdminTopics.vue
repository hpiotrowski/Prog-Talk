<script setup>
import { computed } from 'vue'

const props = defineProps({
  topics: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  limit: { type: Number, default: 5 }
})

const emit = defineEmits(['hide', 'unhide', 'close', 'open', 'update:page'])

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.limit)))

function changePage(dir) {
  if (dir === 'next' && props.page < totalPages.value) emit('update:page', props.page + 1)
  else if (dir === 'prev' && props.page > 1) emit('update:page', props.page - 1)
}
</script>

<template>
  <section class="section">
    <h2>Topics ({{ total }})</h2>
    <div v-if="loading" class="muted">Loading...</div>
    <div v-else-if="topics.length === 0" class="muted">No topics.</div>
    <div v-else class="list">
      <div v-for="topic in topics" :key="topic._id" class="card">
        <div><strong>{{ topic.name }}</strong></div>
        <div class="muted">
          {{ topic.isHidden ? 'Hidden' : 'Visible' }} · {{ topic.isClosed ? 'Closed' : 'Open' }}
        </div>
        <div class="toolbar">
          <button
            class="btn ghost"
            type="button"
            @click="emit(topic.isHidden ? 'unhide' : 'hide', topic._id)"
          >
            {{ topic.isHidden ? 'Unhide' : 'Hide' }}
          </button>
          <button
            class="btn ghost"
            type="button"
            @click="emit(topic.isClosed ? 'open' : 'close', topic._id)"
          >
            {{ topic.isClosed ? 'Open' : 'Close' }}
          </button>
        </div>
      </div>
    </div>
    <div v-if="total > limit" class="toolbar mt-2">
      <button class="btn ghost sm" :disabled="page <= 1" @click="changePage('prev')">Prev</button>
      <span class="muted">{{ page }} / {{ totalPages }}</span>
      <button class="btn ghost sm" :disabled="page >= totalPages" @click="changePage('next')">Next</button>
    </div>
  </section>
</template>

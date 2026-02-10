<script setup>
import { computed } from 'vue'

const props = defineProps({
  users: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false },
  total: { type: Number, default: 0 },
  page: { type: Number, default: 1 },
  limit: { type: Number, default: 5 },
  search: { type: String, default: '' }
})

const emit = defineEmits(['ban', 'unban', 'update:page', 'update:search', 'search'])

const totalPages = computed(() => Math.max(1, Math.ceil(props.total / props.limit)))

function changePage(dir) {
  if (dir === 'next' && props.page < totalPages.value) emit('update:page', props.page + 1)
  else if (dir === 'prev' && props.page > 1) emit('update:page', props.page - 1)
}
</script>

<template>
  <section class="section">
    <h2>Users ({{ total }})</h2>
    <div class="toolbar mb-2">
      <input 
        :value="search"
        @input="emit('update:search', $event.target.value)"
        placeholder="Search by username or email..." 
        @keyup.enter="emit('search')"
        style="flex:1; max-width: 300px;"
      />
      <button class="btn ghost sm" @click="emit('search')">Search</button>
      <button v-if="search" class="btn ghost sm" @click="emit('update:search', ''); emit('search')">Clear</button>
    </div>
    <div v-if="loading" class="muted">Loading...</div>
    <div v-else-if="users.length === 0" class="muted">No approved users.</div>
    <div v-else class="list">
      <div v-for="user in users" :key="user._id" class="card">
        <div><strong>{{ user.username }}</strong> — {{ user.email }}</div>
        <div class="muted">{{ user.isBanned ? 'Banned' : 'Active' }}</div>
        <div class="toolbar">
          <button v-if="!user.isBanned" class="btn" type="button" @click="emit('ban', user._id)">
            Ban
          </button>
          <button v-else class="btn ghost" type="button" @click="emit('unban', user._id)">
            Unban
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

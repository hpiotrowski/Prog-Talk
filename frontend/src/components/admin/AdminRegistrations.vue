<script setup>
const props = defineProps({
  users: { type: Array, default: () => [] },
  loading: { type: Boolean, default: false }
})

const emit = defineEmits(['approve', 'reject'])
</script>

<template>
  <section class="section">
    <h2>Pending registrations</h2>
    <div v-if="loading" class="muted">Loading...</div>
    <div v-else-if="users.length === 0" class="muted">No pending users.</div>
    <div v-else class="list">
      <div v-for="user in users" :key="user._id" class="card">
        <div><strong>{{ user.username }}</strong> — {{ user.email }}</div>
        <div class="toolbar">
          <button class="btn" type="button" @click="emit('approve', user._id)">Approve</button>
          <button class="btn ghost" type="button" @click="emit('reject', user._id)">Reject</button>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { state } from '../../state'


</script>

<template>
  <div v-if="state.notifications.length" class="section">
    <h3>System Notifications</h3>
    <div class="list" style="max-height: 300px; overflow-y: auto;">
      <div v-for="note in state.notifications" :key="note._id" class="status">
         <small>{{ note.createdAt ? new Date(note.createdAt).toLocaleString() : '' }}</small> <strong>{{ note.message }}</strong>
      </div>
    </div>
  </div>
</template>

<script setup>
import { state } from '../state'
</script>

<template>
  <Transition name="toast">
    <div v-if="state.toast.message" class="toast-container" :class="state.toast.type">
      {{ state.toast.message }}
    </div>
  </Transition>
</template>

<style scoped>
.toast-container {
  position: fixed;
  bottom: 2rem;
  right: 2rem;
  padding: 1rem 1.5rem;
  border-radius: 8px;
  background: white;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  font-weight: 500;
  z-index: 9999;
  display: flex;
  align-items: center;
  gap: 0.5rem;
  border-left: 4px solid #3b82f6; /* Default info color */
}

.toast-container.error {
  border-left-color: #ef4444;
  color: #7f1d1d;
  background: #fef2f2;
}

.toast-container.success {
  border-left-color: #22c55e;
  color: #14532d;
  background: #f0fdf4;
}

.toast-container.info {
  border-left-color: #3b82f6;
  color: #1e3a8a;
  background: #eff6ff;
}

/* Transition classes */
.toast-enter-active,
.toast-leave-active {
  transition: all 0.3s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(20px);
}
</style>

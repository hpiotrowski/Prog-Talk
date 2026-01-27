<script setup>
import { state } from '../state'
</script>

<template>
  <div class="banned-container">
    <div class="banned-card">
      <div class="banned-icon">🚫</div>
      <h1>Account Banned</h1>
      <p class="muted">Your account has been suspended by an administrator.</p>
      <p v-if="state.user?.banReason" class="reason">
        <strong>Reason:</strong> {{ state.user.banReason }}
      </p>
    
    </div>
  </div>
</template>

<style scoped>
.banned-container {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 60vh;
}

.banned-card {
  text-align: center;
  padding: 48px;
  background: #fff;
  border-radius: 16px;
  box-shadow: 0 4px 24px rgba(0,0,0,0.08);
  max-width: 400px;
}

.banned-icon {
  font-size: 64px;
  margin-bottom: 16px;
}

h1 {
  color: var(--danger, #e53e3e);
  margin-bottom: 12px;
}

.reason {
  background: #fef2f2;
  padding: 12px;
  border-radius: 8px;
  margin-top: 16px;
  color: #991b1b;
}
</style>

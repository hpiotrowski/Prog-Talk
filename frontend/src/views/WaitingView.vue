<script setup>
import { state } from '../state'
</script>

<template>
    <div class="panel">
      <h1 v-if="state.user?.registrationStatus === 'rejected'">Account Rejected</h1>
      <h1 v-else>Awaiting approval</h1>
      
      <p v-if="state.user?.registrationStatus === 'rejected'" class="status error">
        Your account registration has been rejected by the administrator.
      </p>
      <p v-else class="muted">
        Your account is waiting for administrator approval.
      </p>
      
      <RouterLink class="btn ghost" to="/login">Back to login</RouterLink>
    </div>
</template>
  

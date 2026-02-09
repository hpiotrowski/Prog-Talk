<script setup>
const props = defineProps({
  topic: { type: Object, required: true }
})
defineEmits(['toggle-like'])
</script>

<template>
  <div class="card">
    <div class="flex justify-between items-center">
        <RouterLink :to="`/topics/${topic._id}`" class="block flex-1">
          <h3 style="margin:0">{{ topic.name }}</h3>
          <div class="muted text-sm">{{ topic.description }}</div>
        </RouterLink>
        <button class="btn ghost sm" type="button" @click.prevent="$emit('toggle-like', topic)">
            {{ topic.likedByMe ? 'Unlike' : 'Like' }} ({{ topic.likesCount ?? 0 }})
        </button>
    </div>
  </div>
</template>

<style scoped>

</style>

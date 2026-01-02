<script setup>
defineOptions({ name: 'TopicNode' })

defineProps({
  node: {
    type: Object,
    required: true,
  },
})
</script>

<template>
  <div class="topic-node">
    <RouterLink :to="`/topics/${node._id}`">{{ node.name }}</RouterLink>
    <div v-if="node.children && node.children.length" class="topic-children">
      <TopicNode v-for="child in node.children" :key="child._id" :node="child" />
    </div>
  </div>
</template>

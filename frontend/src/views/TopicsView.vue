<script setup>
import { computed, onMounted, ref } from 'vue'
import { api } from '../api'
import TopicNode from '../components/TopicNode.vue'

const topics = ref([])
const loading = ref(false)
const error = ref('')

function buildTree(items) {
  const map = new Map()
  items.forEach((topic) => {
    map.set(topic._id, { ...topic, children: [] })
  })

  const roots = []
  map.forEach((node) => {
    if (node.parentId) {
      const parent = map.get(node.parentId)
      if (parent) {
        parent.children.push(node)
      } else {
        roots.push(node)
      }
    } else {
      roots.push(node)
    }
  })

  return roots
}

const tree = computed(() => buildTree(topics.value))

async function loadTopics() {
  loading.value = true
  error.value = ''
  try {
    const data = await api('/topics/all')
    topics.value = Array.isArray(data) ? data : []
  } catch (err) {
    error.value = err.message
  } finally {
    loading.value = false
  }
}

onMounted(loadTopics)
</script>

<template>
  <div class="panel">
    <h1>Topics</h1>
    <p class="muted">Pick a topic to open its posts.</p>

    <div v-if="loading" class="muted">Loading...</div>
    <div v-else-if="error" class="status error">{{ error }}</div>
    <div v-else-if="tree.length === 0" class="muted">No topics yet.</div>
    <div v-else class="tree">
      <TopicNode v-for="node in tree" :key="node._id" :node="node" />
    </div>
  </div>
</template>

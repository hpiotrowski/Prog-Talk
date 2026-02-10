<script setup>
const props = defineProps({
  stats: { type: Object, default: null }
})
</script>

<template>
  <section class="section">
    <h2>Stats</h2>
    <div v-if="!stats" class="muted">No stats loaded.</div>
    <div v-else class="list">
      <div class="card">Users: {{ stats.usersCount }}</div>
      <div class="card">Topics: {{ stats.topicsCount }}</div>
      <div class="card">Posts: {{ stats.postsCount }}</div>
      <div v-if="stats.topTopics && stats.topTopics.length" class="card">
        <strong>Top topics</strong>
        <ul>
          <li v-for="topic in stats.topTopics" :key="topic._id">
            {{ topic.name }} (likes: {{ topic.likesCount }})
          </li>
        </ul>
      </div>
    </div>
  </section>
</template>

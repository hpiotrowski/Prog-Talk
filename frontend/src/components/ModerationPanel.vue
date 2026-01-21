<script setup>
import { computed } from 'vue'

const props = defineProps({
  canModerate: {
    type: Boolean,
    default: false,
  },
  modView: {
    type: Boolean,
    default: false,
  },
  blocksView: {
    type: Boolean,
    default: false,
  },
  moderators: {
    type: Array,
    default: () => [],
  },
  promoteEmail: {
    type: String,
    default: '',
  },
  blocks: {
    type: Array,
    default: () => [],
  },
  blockEmail: {
    type: String,
    default: '',
  },
  blockReason: {
    type: String,
    default: '',
  },
  topicChildren: {
    type: Array,
    default: () => [],
  },
  allowedTopics: {
    type: Array,
    default: () => [],
  },
})

const emit = defineEmits([
  'toggle-mod-view',
  'toggle-block-view',
  'promote',
  'demote',
  'block',
  'unblock',
  'update:promoteEmail',
  'update:blockEmail',
  'update:blockReason',
  'update:allowedTopics',
])

const promoteEmailModel = computed({
  get: () => props.promoteEmail,
  set: (value) => emit('update:promoteEmail', value),
})

const blockEmailModel = computed({
  get: () => props.blockEmail,
  set: (value) => emit('update:blockEmail', value),
})

const blockReasonModel = computed({
  get: () => props.blockReason,
  set: (value) => emit('update:blockReason', value),
})

const allowedTopicsModel = computed({
  get: () => props.allowedTopics,
  set: (value) => emit('update:allowedTopics', value),
})

function onPromote() {
  emit('promote')
}

function onDemote(userId) {
  emit('demote', userId)
}

function onBlock() {
  emit('block')
}

function onUnblock(email) {
  emit('unblock', email)
}
</script>

<template>
  <div v-if="canModerate" class="section">
    <div class="toolbar">
      <button class="btn ghost" type="button" @click="$emit('toggle-mod-view')">
        Moderation tools
      </button>
      <button class="btn ghost" type="button" @click="$emit('toggle-block-view')">
        Blocks
      </button>
    </div>

    <div v-if="modView" class="stack">
      <h2>Moderators</h2>
      <div v-if="moderators.length === 0" class="muted">No moderators yet.</div>
      <div v-else class="list">
        <div v-for="mod in moderators" :key="mod._id" class="card">
          <div><strong>{{ mod.username }}</strong> — {{ mod.email }}</div>
          <button class="btn ghost" type="button" @click="onDemote(mod._id)">Demote</button>
        </div>
      </div>

      <div class="divider"></div>

      <h3>Promote by email</h3>
      <form class="stack" @submit.prevent="onPromote">
        <label class="label">
          User email
          <input v-model="promoteEmailModel" type="email" required />
        </label>
        <button class="btn" type="submit">Promote</button>
      </form>
    </div>

    <div v-if="blocksView" class="stack">
      <h2>Blocks</h2>
      <div v-if="blocks.length === 0" class="muted">No blocks in this topic.</div>
      <div v-else class="list">
        <div v-for="block in blocks" :key="block._id" class="card">
          <div><strong>{{ block.username }}</strong> — {{ block.email }}</div>
          <button type="button" class="btn ghost" @click="onUnblock(block.email)">
            Unblock
          </button>
        </div>
      </div>

      <div class="divider"></div>

      <h3>Block user</h3>
      <form class="stack" @submit.prevent="onBlock">
        <label class="label">
          Email
          <input v-model="blockEmailModel" type="email" required />
        </label>
        <label class="label">
          Reason
          <input v-model="blockReasonModel" type="text" />
        </label>
        <div v-if="topicChildren.length" class="stack">
          <div class="muted">Allow access to subtopic</div>
          <div class="list">
            <label v-for="child in topicChildren" :key="child._id" class="label inline">
              <input type="checkbox" :value="child._id" v-model="allowedTopicsModel" />
              {{ child.name }}
            </label>
          </div>
        </div>
        <button class="btn" type="submit">Block user</button>
      </form>
    </div>
  </div>
</template>

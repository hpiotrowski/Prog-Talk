<script setup>
import { computed, ref } from 'vue'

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
  error: {
    type: String,
    default: '',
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

const panelOpen = ref(false)
const promoteOpen = ref(false)
const blockOpen = ref(false)

function openPanel() {
  panelOpen.value = true
}

function closePanel() {
  panelOpen.value = false
  promoteOpen.value = false
  blockOpen.value = false
}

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
  promoteOpen.value = false
}

function onDemote(userId) {
  emit('demote', userId)
}

function onBlock() {
  emit('block')
  blockOpen.value = false
}

function onUnblock(email) {
  emit('unblock', email)
}
</script>

<template>
  <div v-if="canModerate" class="section">
    <button class="btn ghost" type="button" @click="openPanel">Moderation tools</button>
  </div>

  <Teleport to="body">
    <div v-if="panelOpen" class="modal-backdrop" @click.self="closePanel">
      <div class="modal">
        <div class="modal-header">
          <h2>Moderation tools</h2>
          <button class="btn ghost" type="button" @click="closePanel">Close</button>
        </div>

        <div v-if="error" class="status error" style="margin-bottom: 16px;">{{ error }}</div>

        <div class="toolbar">
          <button class="btn ghost" type="button" @click="$emit('toggle-mod-view')">
            Moderators
          </button>
          <button class="btn ghost" type="button" @click="$emit('toggle-block-view')">
            Blocks
          </button>
        </div>

        <div v-if="modView" class="stack">
          <h2>Moderators</h2>
          <div v-if="moderators.length === 0" class="muted">No moderators yet.</div>
          <div v-else class="list">
            <div v-for="mod in moderators" :key="mod._id" class="card" :class="{ inherited: mod.isInherited }">
              <div>
                <strong>{{ mod.username }}</strong>
                <span v-if="mod.isMainModerator" class="badge main">(Main)</span>
                <span v-if="mod.isInherited" class="badge inherited">(inherited from {{ mod.inheritedFrom }})</span>
                — {{ mod.email }}
              </div>
              <button 
                v-if="!mod.isInherited" 
                class="btn ghost" 
                type="button" 
                @click="onDemote(mod._id)"
              >Demote</button>
              <span v-else class="muted" style="font-size: 0.85em;">Cannot demote</span>
            </div>
          </div>

          <div class="divider"></div>

          <button class="btn" type="button" @click="promoteOpen = true">Promote user</button>
        </div>

        <div v-if="blocksView" class="stack">
          <h2>Blocks</h2>
          <div v-if="blocks.length === 0" class="muted">No blocks in this topic.</div>
          <div v-else class="list">
            <div v-for="block in blocks" :key="block._id" class="card" :class="{ inherited: block.isInherited }">
              <div>
                <strong>{{ block.username }}</strong>
                <span v-if="block.isInherited" class="badge inherited">(inherited from {{ block.inheritedFrom }})</span>
                — {{ block.email }}
              </div>
              <button 
                v-if="!block.isInherited" 
                type="button" 
                class="btn ghost" 
                @click="onUnblock(block.email)"
              >
                Unblock
              </button>
              <span v-else class="muted" style="font-size: 0.85em;">Cannot unblock</span>
            </div>
          </div>

          <div class="divider"></div>

          <button class="btn" type="button" @click="blockOpen = true">Block user</button>
        </div>
      </div>
    </div>
  </Teleport>

  <Teleport to="body">
    <div v-if="promoteOpen" class="modal-backdrop" @click.self="promoteOpen = false">
      <div class="modal">
        <div class="modal-header">
          <h3>Promote by email</h3>
          <button class="btn ghost" type="button" @click="promoteOpen = false">Close</button>
        </div>
        <form class="stack" @submit.prevent="onPromote">
          <label class="label">
            User email
            <input v-model="promoteEmailModel" type="email" required />
          </label>
          <button class="btn" type="submit">Promote</button>
        </form>
      </div>
    </div>
  </Teleport>

  <Teleport to="body">
    <div v-if="blockOpen" class="modal-backdrop" @click.self="blockOpen = false">
      <div class="modal">
        <div class="modal-header">
          <h3>Block user</h3>
          <button class="btn ghost" type="button" @click="blockOpen = false">Close</button>
        </div>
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
  </Teleport>
</template>

<style scoped>
.badge {
  margin-left: 6px;
  font-size: 0.8em;
  font-weight: 600;
}
.badge.main {
  color: var(--accent, #3182ce);
}
.badge.inherited {
  color: #718096;
  font-weight: 400;
  font-style: italic;
}
.card.inherited {
  opacity: 0.7;
  border-left: 3px solid #a0aec0;
}
</style>

<script setup>
import { ref, watch } from 'vue'
import axios from 'axios'
import UserSearch from './UserSearch.vue'

const props = defineProps({
  canModerate: {
    type: Boolean,
    default: false,
  },
  topicId: {
    type: String,
    required: true
  }
})

const panelOpen = ref(false)
const modView = ref(false)
const blocksView = ref(false)
const promoteOpen = ref(false)
const blockOpen = ref(false)

const moderators = ref([])
const modsPage = ref(1)
const modsTotal = ref(0)
const modsLimit = 5
const blocks = ref([])
const blocksPage = ref(1)
const blocksTotal = ref(0)
const blocksLimit = 5
const topicChildren = ref([])
const error = ref('')

// Forms
const promoteEmail = ref('')
const blockEmail = ref('')
const blockReason = ref('')
const allowedTopics = ref([])

function openPanel() {
  panelOpen.value = true
  error.value = ''
  if (modView.value) loadMods()
  if (blocksView.value) { loadBlocks(); loadTopicChildren() }
}

function closePanel() {
  panelOpen.value = false
  promoteOpen.value = false
  blockOpen.value = false
}



async function loadMods(){
    try { 
        const {data} = await axios.get(`/topics/${props.topicId}/moderators`, {
            params: { page: modsPage.value, limit: modsLimit }
        })
        if(data.moderators.length === 0 && modsPage.value > 1) {
            modsPage.value--;
            await loadMods();
            return;
        }
        moderators.value = data.moderators
        modsTotal.value = data.total || 0
    } catch(err) { error.value = err.message }
}

function changeModsPage(p) {
    const totalPages = Math.ceil(modsTotal.value / modsLimit)
    if (p < 1 || p > totalPages) return;
    modsPage.value = p;
    loadMods();
}

async function loadBlocks(){
    try {
        const {data} = await axios.get(`/topics/${props.topicId}/blocks`, {
            params: { page: blocksPage.value, limit: blocksLimit }
        })
        if(data.blocks.length === 0 && blocksPage.value > 1) {
            blocksPage.value--;
            await loadBlocks();
            return;
        }
        blocks.value = data.blocks
        blocksTotal.value = data.total || 0
    } catch(err) { error.value = err.message }
}

function changeBlocksPage(p) {
    const totalPages = Math.ceil(blocksTotal.value / blocksLimit)
    if (p < 1 || p > totalPages) return;
    blocksPage.value = p;
    loadBlocks();
}

async function loadTopicChildren(){
    try {
        const {data} = await axios.get('/topics/all', { params: { parentId: props.topicId } })
        topicChildren.value = data || []
    } catch(err) {} 
}

async function onPromote() {
  error.value = '';
  if (!promoteEmail.value) { error.value = 'Please select a user first'; return; }
  try {
    await axios.post(`/topics/${props.topicId}/promote`, { email: promoteEmail.value });
    promoteEmail.value = '';
    promoteOpen.value = false;
    await loadMods(); 
  } catch(err) {
    error.value = err.response?.data?.message || err.message;
  }
}

async function onDemote(userId) {
  error.value = '';
  try {
    await axios.post(`/topics/${props.topicId}/demote`, { userId });
    await loadMods(); 
  } catch(err) {
    error.value = err.response?.data?.message || err.message;
  }
}

async function onBlock() {
  error.value = '';
  if (!blockEmail.value) { error.value = 'Please select a user first'; return; }
  try {
    await axios.post(`/topics/${props.topicId}/block`, { 
      email: blockEmail.value, 
      reason: blockReason.value, 
      allowedTopicIds: allowedTopics.value 
    });
    blockEmail.value = '';
    blockReason.value = '';
    allowedTopics.value = [];
    blockOpen.value = false;
    await loadBlocks(); 
  } catch(err) {
    error.value = err.response?.data?.message || err.message;
  }
}

async function onUnblock(email) {
  error.value = '';
  try {
    await axios.post(`/topics/${props.topicId}/unblock`, { email });
    await loadBlocks(); 
  } catch(err) {
    error.value = err.response?.data?.message || err.message;
  }
}


async function toggleModView(){ 
    modView.value=!modView.value; 
    if(modView.value) loadMods() 
}

async function toggleBlockView(){ 
    blocksView.value=!blocksView.value; 
    if(blocksView.value){ loadBlocks(); loadTopicChildren() } 
}



watch(() => props.topicId, () => {
    if(panelOpen.value) {
        if(modView.value) loadMods()
        if(blocksView.value) { loadBlocks(); loadTopicChildren() }
    }
})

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
          <button class="btn ghost" type="button" @click="toggleModView">
            Moderators
          </button>
          <button class="btn ghost" type="button" @click="toggleBlockView">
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

          <div v-if="modsTotal > modsLimit" class="toolbar mt-2">
              <button class="btn ghost sm" :disabled="modsPage <= 1" type="button" @click="changeModsPage(modsPage - 1)">Prev</button>
              <span class="muted text-sm">{{ modsPage }} / {{ Math.ceil(modsTotal / modsLimit) }}</span>
              <button class="btn ghost sm" :disabled="modsPage >= Math.ceil(modsTotal / modsLimit)" type="button" @click="changeModsPage(modsPage + 1)">Next</button>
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

          <div v-if="blocksTotal > blocksLimit" class="toolbar mt-2">
              <button class="btn ghost sm" :disabled="blocksPage <= 1" type="button" @click="changeBlocksPage(blocksPage - 1)">Prev</button>
              <span class="muted text-sm">{{ blocksPage }} / {{ Math.ceil(blocksTotal / blocksLimit) }}</span>
              <button class="btn ghost sm" :disabled="blocksPage >= Math.ceil(blocksTotal / blocksLimit)" type="button" @click="changeBlocksPage(blocksPage + 1)">Next</button>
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
            User (Search by username)
            <UserSearch @select="(u) => promoteEmail = u.email" />
            <div v-if="promoteEmail" style="margin-top: 4px; font-size: 0.85em; color: var(--accent);">
                Selected: {{ promoteEmail }}
            </div>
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
            User (Search by username)
             <UserSearch @select="(u) => blockEmail = u.email" />
             <div v-if="blockEmail" style="margin-top: 4px; font-size: 0.85em; color: var(--accent);">
                Selected: {{ blockEmail }}
            </div>
          </label>
          <label class="label">
            Reason
            <input v-model="blockReason" type="text" />
          </label>
          <div v-if="topicChildren.length" class="stack">
            <div class="muted">Allow access to subtopic</div>
            <div class="list">
              <label v-for="child in topicChildren" :key="child._id" class="label inline">
                <input type="checkbox" :value="child._id" v-model="allowedTopics" />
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

<script setup>
import { ref, watch } from 'vue'
import axios from 'axios'

const props = defineProps({
  isOpen: { type: Boolean, required: true }
})

const emit = defineEmits(['close', 'created'])

const name = ref("")
const description = ref("")
const error = ref("")

watch(() => props.isOpen, (newVal) => {
    if(newVal) {
        name.value = ""
        description.value = ""
        error.value = ""
    }
})

async function handleSubmit(){
  error.value = ''
  if(!name.value || !description.value) { error.value="Fill all fields"; return }
  
  try {
    await axios.post('/topics/create', { name: name.value, description: description.value })
    emit('created')
    emit('close')
  } catch(err) {
    error.value = err.response?.data?.message || err.message
  }
}
</script>

<template>
    <Teleport to="body">
      <div v-if="isOpen" class="modal-backdrop" @click.self="$emit('close')">
        <div class="modal">
          <div class="modal-header">
            <h2>Create New Topic</h2>
            <button class="btn ghost" @click="$emit('close')">Close</button>
          </div>
          <form class="stack" @submit.prevent="handleSubmit">
            <label class="label">
              Name
              <input type="text" v-model="name" required />
            </label>
            <label class="label">
              Description
              <textarea v-model="description" required></textarea>
            </label>
            <div v-if="error" class="status error">{{ error }}</div>
            <div class="flex justify-end gap-2">
               <button class="btn ghost" type="button" @click="$emit('close')">Cancel</button>
               <button class="btn" type="submit">Create Topic</button>
            </div>
          </form>
        </div>
      </div>
    </Teleport>
</template>

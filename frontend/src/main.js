import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './router'
import { api } from './api'
import { state } from './state'

async function initUser() {
  try {
    const data = await api('/auth/me')
    state.user = data.user
  } finally {
    state.ready = true
  }
}

initUser()

createApp(App).use(router).mount('#app')

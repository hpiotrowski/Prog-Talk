import { createApp } from 'vue'
import './style.css'
import App from './App.vue'
import router from './router'
import { state } from './state'
import axios from 'axios'

axios.defaults.withCredentials = true
axios.defaults.baseURL = '/api'


async function initUser() {
  try {
    const { data } = await axios.get('/auth/me')
    state.user = data.user
  } finally {
    state.ready = true
  }
}

initUser()

createApp(App).use(router).mount('#app')

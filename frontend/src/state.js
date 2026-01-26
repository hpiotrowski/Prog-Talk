import { reactive, watch } from 'vue'
import axios from 'axios'

const savedNotifs = JSON.parse(localStorage.getItem('admin_notifications') || '[]')
const savedUnread = parseInt(localStorage.getItem('admin_unread') || '0', 10)

export const state = reactive({
  user: null,
  ready: false,
  notifications: savedNotifs,
  unreadCount: savedUnread,

  async fetchUser() {
    try {
      const { data } = await axios.get('/auth/me')
      this.user = data?.user || null
      this.ready = true
    } catch (err) {
      console.error('Failed to fetch user', err)
      this.user = null
    }
  },

  addNotification(msg) {
    this.notifications.unshift({
      id: Date.now() + Math.random(),
      message: msg,
      time: new Date().toLocaleTimeString()
    })
    if (this.notifications.length > 20) {
      this.notifications.pop()
    }
    this.unreadCount++
    this.persist()
  },

  markAllRead() {
    this.unreadCount = 0
    this.persist()
  },

  persist() {
    localStorage.setItem('admin_notifications', JSON.stringify(this.notifications))
    localStorage.setItem('admin_unread', this.unreadCount.toString())
  }
})

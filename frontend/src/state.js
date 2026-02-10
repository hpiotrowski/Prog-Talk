import { reactive, watch } from 'vue'
import axios from 'axios'


export const state = reactive({
  user: null,
  ready: false,
  notifications: [],
  unreadCount: 0,
  toast: { message: null, type: 'info' },

  async fetchUser() {
    try {
      const { data } = await axios.get('/auth/me')
      this.user = data?.user || null
      console.log('User fetched:', this.user?.email, 'role:', this.user?.role)
      if (this.user) {
        console.log('Calling fetchNotifications...')
        await this.fetchNotifications()
      }
    } catch (err) {
      console.error('Failed to fetch user', err)
      this.user = null
    } finally {
      this.ready = true
    }
  },

  async fetchNotifications() {
    if (!this.user) return
    try {
      const { data } = await axios.get('/notifications') //pobiera wysztskie
      console.log('Fetched notifications:', data)
      this.notifications = Array.isArray(data) ? data : []
      this.unreadCount = this.notifications.filter(n => !n.isRead).length //liczy nieprzeczytane
    } catch (err) {
      console.error('Failed to fetch notifications', err)
    }
  },

  addNotification(msg) {
    const notif = {
      _id: Date.now(),
      message: msg,
      isRead: false,
      createdAt: new Date().toISOString()
    }
    this.notifications.unshift(notif) //unshift dodaje na pocatek tab
    this.unreadCount++
  },

  async markAllRead() {
    this.notifications.forEach(n => n.isRead = true)
    this.unreadCount = 0
    try {
      await axios.post('/notifications/mark-all-read')
    } catch (err) {
      console.error('Failed mark all read', err)
    }
  },

  showToast(msg, type = 'info') {
    this.toast = { message: msg, type }
    setTimeout(() => {
      if (this.toast.message === msg) {
        this.clearToast()
      }
    }, 3000)
  },

  clearToast() {
    this.toast = { message: null, type: 'info' }
  }
})

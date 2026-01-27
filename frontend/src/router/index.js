import { createRouter, createWebHashHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import TopicsView from '../views/TopicsView.vue'
import TopicView from '../views/TopicView.vue'
import WaitingView from '../views/WaitingView.vue'
import AdminView from '../views/AdminView.vue'
import SettingsView from '../views/SettingsView.vue'
import BannedView from '../views/BannedView.vue'
import { state } from '../state'


const routes = [
  { path: '/', redirect: '/login' },
  { path: '/login', component: LoginView },
  { path: '/topics', component: TopicsView, meta: { requiresApproved: true } },
  { path: '/topics/:id', component: TopicView, meta: { requiresApproved: true } },
  { path: '/admin', component: AdminView, meta: { requiresApproved: true, requiresAdmin: true } },
  { path: '/waiting', component: WaitingView },
  { path: '/settings', component: SettingsView, meta: { requiresAuth: true } },
  { path: '/banned', component: BannedView },

]

const router = createRouter({
  history: createWebHashHistory(),
  routes,
})

function waitForReady() {
  return new Promise((resolve) => {
    if (state.ready) return resolve()
    const timer = setInterval(() => {
      if (state.ready) {
        clearInterval(timer)
        resolve()
      }
    }, 25)
  })
}

router.beforeEach(async (to) => {
  await waitForReady()


  if (state.user && state.user.isBanned && to.path !== '/banned') {
    return '/banned'
  }

  if (to.meta.requiresApproved) {
    if (!state.user) return '/login'
    const approved = state.user.isActive && state.user.registrationStatus === 'approved'
    if (!approved) return '/waiting'
  }

  if (to.meta.requiresAdmin) {
    if (!state.user) return '/login'
    if (state.user.role !== 'admin') return '/topics'
  }
  if (to.meta.requiresAuth) {
    if (!state.user) return '/login'
  }


  return true
})

export default router


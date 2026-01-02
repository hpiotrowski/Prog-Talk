import { createRouter, createWebHistory } from 'vue-router'
import LoginView from '../views/LoginView.vue'
import TopicsView from '../views/TopicsView.vue'
import TopicView from '../views/TopicView.vue'
import WaitingView from '../views/WaitingView.vue'


const routes = [
  { path: '/', redirect: '/login' },
  { path: '/login', component: LoginView },
  { path: '/topics', component: TopicsView },
  { path: '/topics/:id', component: TopicView },
  {path: '/waiting', component: WaitingView},
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

export default router

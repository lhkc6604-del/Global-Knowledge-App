import { createRouter, createWebHashHistory } from 'vue-router'
import { auth } from './stores/auth'
import LoginView from './views/LoginView.vue'
import DashboardView from './views/DashboardView.vue'
import ContentView from './views/ContentView.vue'
import EditorHubView from './views/EditorHubView.vue'
import ArticleEditorView from './views/ArticleEditorView.vue'
import VoiceView from './views/VoiceView.vue'
import MediaView from './views/MediaView.vue'
import ReviewView from './views/ReviewView.vue'
import PublishView from './views/PublishView.vue'
import UsersView from './views/UsersView.vue'
import AuditView from './views/AuditView.vue'
import SystemView from './views/SystemView.vue'

export const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/login', name: 'login', component: LoginView },
    { path: '/', name: 'dashboard', component: DashboardView, meta: { perm: 'dashboard:view' } },
    { path: '/content', name: 'content', component: ContentView, meta: { perm: 'content:view' } },
    { path: '/editor', name: 'editor', component: EditorHubView, meta: { perm: 'content:edit' } },
    { path: '/content/new', name: 'content-new', component: ArticleEditorView, meta: { perm: 'content:edit', mode: 'standard_article' } },
    { path: '/content/new-dynamic', name: 'content-new-dynamic', component: ArticleEditorView, meta: { perm: 'content:edit', mode: 'dynamic_article' } },
    { path: '/content/edit/:id', name: 'content-edit', component: ArticleEditorView, meta: { perm: 'content:edit' } },
    { path: '/voice', name: 'voice', component: VoiceView, meta: { perm: 'content:view' } },
    { path: '/media', name: 'media', component: MediaView, meta: { perm: 'content:view' } },
    { path: '/review', name: 'review', component: ReviewView, meta: { perm: 'content:review' } },
    { path: '/publish', name: 'publish', component: PublishView, meta: { perm: 'content:review' } },
    { path: '/users', name: 'users', component: UsersView, meta: { perm: 'content:view' } },
    { path: '/audit', name: 'audit', component: AuditView, meta: { perm: 'content:view' } },
    { path: '/system', name: 'system', component: SystemView, meta: { perm: 'system:manage' } },
  ],
})

router.beforeEach((to) => {
  auth.restore()
  if (to.name !== 'login' && !auth.isLoggedIn.value) return { name: 'login' }
  const perm = to.meta.perm as string | undefined
  if (perm && !auth.can(perm)) return { name: 'dashboard' }
  return true
})

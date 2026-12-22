<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { auth } from './stores/auth'

const route = useRoute()
const router = useRouter()

/** 固定左侧一级菜单：严格按后台管理系统 9 项定义 */
const navs = [
  { to: '/', label: '数据总览', perm: 'dashboard:view', icon: 'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z' },
  { to: '/content', label: '文章管理', perm: 'content:view', icon: 'M4 3h12l4 4v14H4zM16 3v4h4M7 12h10M7 16h10' },
  { to: '/editor', label: '内容编辑器', perm: 'content:edit', icon: 'M3 17l1-4 11-11 4 4L8 17zM14 6l4 4' },
  { to: '/voice', label: 'AI语音管理', perm: 'content:view', icon: 'M12 3v12M8 7v4M16 7v4M5 11v2a7 7 0 0014 0v-2M12 20v2' },
  { to: '/media', label: '图片与图表', perm: 'content:view', icon: 'M3 3h18v18H3zM3 15l5-5 4 4 3-3 6 6M8 8h.01' },
  { to: '/review', label: '内容审核', perm: 'content:review', icon: 'M9 11l3 3 5-6M4 4h16v16H4z' },
  { to: '/publish', label: '发布管理', perm: 'content:review', icon: 'M4 4h16v16H4zM8 8h8M8 12h8M8 16h5' },
  { to: '/users', label: '用户管理', perm: 'content:view', icon: 'M12 12a4 4 0 100-8 4 4 0 000 8zM4 21a8 8 0 0116 0' },
  { to: '/system', label: '系统设置', perm: 'system:manage', icon: 'M12 15a3 3 0 100-6 3 3 0 000 6zM19 12a7 7 0 00-.1-1l2-1.6-2-3.4-2.4 1a7 7 0 00-1.7-1L14.5 3h-5l-.3 2.9a7 7 0 00-1.7 1l-2.4-1-2 3.4L5 11a7 7 0 000 2l-2 1.6 2 3.4 2.4-1a7 7 0 001.7 1l.3 2.9h5l.3-2.9a7 7 0 001.7-1l2.4 1 2-3.4-2-1.6a7 7 0 00.1-1z' },
]

const titles: Record<string, string> = {
  dashboard: '数据总览',
  content: '文章管理',
  editor: '内容编辑器',
  'content-new': '新建普通图文',
  'content-new-dynamic': '新建动态图文',
  'content-edit': '编辑文章',
  voice: 'AI语音管理',
  media: '图片与图表',
  review: '内容审核',
  publish: '发布管理',
  users: '用户管理',
  audit: '操作审计',
  system: '系统设置',
}

const logout = () => { auth.logout(); router.push('/login') }
const isActive = (to: string) => to === '/' ? route.path === '/' : route.path === to || route.path.startsWith(`${to}/`)
</script>

<template>
  <RouterView v-if="route.name === 'login'" />
  <div v-else class="layout">
    <aside class="sidebar">
      <div class="logo">Global<span>Knowledge</span> · 后台</div>
      <nav aria-label="主菜单">
        <RouterLink
          v-for="n in navs"
          :key="n.to"
          :to="n.to"
          v-show="auth.can(n.perm)"
          :class="{ 'nav-active': isActive(n.to) }"
          class="nav-item"
        >
          <svg viewBox="0 0 24 24" class="nav-icon" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path :d="n.icon" />
          </svg>
          <span>{{ n.label }}</span>
        </RouterLink>
      </nav>
      <div class="foot">H5 与后台共用同一数据库<br>角色：{{ auth.state.user?.role || 'viewer' }}</div>
    </aside>
    <div class="main">
      <header class="topbar">
        <div class="title">{{ titles[String(route.name)] || '后台' }}</div>
        <div class="user">
          <span class="badge">统一服务端 · 实时同步</span>
          <span>{{ auth.state.user?.displayName }}</span>
          <button class="btn btn-ghost" style="padding:5px 10px; font-size:12px;" @click="logout">退出</button>
        </div>
      </header>
      <main class="content"><RouterView /></main>
    </div>
  </div>
</template>

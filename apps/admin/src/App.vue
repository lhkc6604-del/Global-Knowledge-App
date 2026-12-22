<script setup lang="ts">
import { useRoute, useRouter } from 'vue-router'
import { auth } from './stores/auth'
const route = useRoute()
const router = useRouter()
const navs = [
  { to: '/', label: '概览', perm: 'dashboard:view' },
  { to: '/content', label: '文章管理', perm: 'content:view' },
  { to: '/audit', label: '操作审计', perm: 'content:view' },
  { to: '/system', label: '系统设置', perm: 'system:manage' },
]
const titles: Record<string, string> = {
  dashboard: '运营概览',
  content: '文章管理',
  'content-new': '新建文章',
  'content-edit': '编辑文章',
  audit: '操作审计',
  system: '系统设置',
}
const logout = () => { auth.logout(); router.push('/login') }
</script>

<template>
  <RouterView v-if="route.name === 'login'" />
  <div v-else class="layout">
    <aside class="sidebar">
      <div class="logo">Global<span>Knowledge</span> · 后台</div>
      <nav>
        <RouterLink v-for="n in navs" :key="n.to" :to="n.to" v-show="auth.can(n.perm)">{{ n.label }}</RouterLink>
      </nav>
      <div class="foot">模拟数据 · 模拟鉴权<br>角色：{{ auth.state.user?.role || 'viewer' }}</div>
    </aside>
    <div class="main">
      <header class="topbar">
        <div class="title">{{ titles[String(route.name)] || '后台' }}</div>
        <div class="user">
          <span class="badge">模拟数据 · 视觉探索版 B</span>
          <span>{{ auth.state.user?.displayName }}</span>
          <button class="btn btn-ghost" style="padding:5px 10px; font-size:12px;" @click="logout">退出</button>
        </div>
      </header>
      <main class="content"><RouterView /></main>
    </div>
  </div>
</template>

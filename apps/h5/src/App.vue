<script setup lang="ts">
import { useRoute } from 'vue-router'
const route = useRoute()
const navs = [
  { key: 'home', name: '首页', to: '/' },
  { key: 'discover', name: '发现', to: '/discover' },
  { key: 'library', name: '知识库', to: '/library' },
  { key: 'mine', name: '我的', to: '/mine' },
]
const isNavActive = (name: string) => route.name === name
/** 动态展示页为沉浸态，隐藏底部导航；完整阅读页显示底部导航与操作区 */
const immersive = () => route.name === 'dynamic'
</script>

<template>
  <div class="stage">
    <div class="stage-note">H5 演示站 · 暂定 B 艺术编辑风探索版 · 模拟数据（视觉未最终定稿）</div>
    <div class="phone">
      <div class="phone-scroll" :class="{ immersive: immersive() }">
        <RouterView />
      </div>
      <nav v-if="!immersive()" class="tabbar">
        <RouterLink v-for="n in navs" :key="n.key" :to="n.to" class="tab" :class="{ active: isNavActive(n.name) }">
          <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" v-if="n.key === 'home'"><path d="M3 11l9-8 9 8v9H3z"/></svg>
          <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" v-else-if="n.key === 'discover'"><circle cx="12" cy="12" r="9"/><path d="M15.5 8.5l-2 5-5 2 2-5z"/></svg>
          <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" v-else-if="n.key === 'library'"><path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21z"/></svg>
          <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" v-else><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.5-6 8-6s8 2 8 6"/></svg>
          <span>{{ n.name }}</span>
        </RouterLink>
      </nav>
    </div>
  </div>
</template>

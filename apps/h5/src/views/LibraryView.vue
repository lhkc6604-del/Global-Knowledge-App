<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { onActivated } from 'vue'
import type { Article } from '@gka/shared'
import { api } from '../api/client'
import { useFavorites, reloadFavorites } from '../favorites'

const { ids, toggle, note } = useFavorites()
const published = ref<Article[]>([])
const loading = ref(false)
const err = ref('')

async function load() {
  reloadFavorites()
  loading.value = true
  err.value = ''
  try {
    const r = await api.articles({ pageSize: 100 })
    published.value = r.data.items
  } catch (e) {
    err.value = `加载失败：${String(e)}`
  } finally {
    loading.value = false
  }
}
onMounted(load)
onActivated(load)

// 仅展示仍为「已发布」的收藏；被撤回或删除的文章不会泄漏
const savedArticles = computed(() => {
  const map = new Map(published.value.map((a) => [a.id, a]))
  return ids.value.map((id) => map.get(id)).filter((a): a is Article => Boolean(a))
})
const missingCount = computed(() => ids.value.length - savedArticles.value.length)
</script>

<template>
  <div class="pad">
    <div class="masthead compact">
      <div class="masthead-top"><span class="issue">MY LIBRARY · 我的知识库</span><span class="mock-badge">个人管理</span></div>
      <div class="brand">知识库</div>
      <p class="tagline">收藏 · 沉淀 · 主题整理（骨架演示）</p>
    </div>

    <div class="note-box">{{ note }}</div>

    <div class="sec-head"><h2>收藏的内容</h2><span class="more">{{ savedArticles.length }} 篇</span></div>
    <div v-if="err" class="state-box">{{ err }} <button class="btn btn-ghost" style="margin-top:8px;" @click="load">重试</button></div>
    <div v-else-if="loading" class="state-box">加载中…</div>
    <div v-else-if="!savedArticles.length" class="empty">
      <div class="empty-mark">☆</div>
      <h3>还没有收藏内容</h3>
      <p class="muted">在文章详情页点击「收藏到知识库」，即可在此沉淀你感兴趣的内容。</p>
      <RouterLink to="/discover" class="btn" style="margin-top:14px;">去发现内容</RouterLink>
    </div>
    <template v-else>
      <div v-for="a in savedArticles" :key="a.id" class="card saved-card">
        <RouterLink :to="`/article/${a.id}`" class="saved-title">{{ a.title }}</RouterLink>
        <p class="muted" style="margin-top:5px;">{{ a.summary }}</p>
        <div class="saved-foot">
          <span class="muted">{{ a.source }} · {{ (a.publishedAt || '').slice(0, 10) }}</span>
          <button class="btn btn-ghost btn-sm" @click="toggle(a.id)">取消收藏</button>
        </div>
      </div>
      <div v-if="missingCount > 0" class="note-box" style="margin-top:12px;">
        另有 {{ missingCount }} 条收藏已不在公开内容中（可能已撤回），故不展示。
      </div>
    </template>
  </div>
</template>

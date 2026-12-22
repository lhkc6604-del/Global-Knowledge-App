<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { MOCK_SECTIONS, type Article, type SectionKey } from '@gka/shared'
import { api } from '../api/client'

const filter = ref<SectionKey | 'all'>('all')
const list = ref<Article[]>([])
const loading = ref(false)
const err = ref('')
const total = ref(0)

async function load() {
  loading.value = true
  err.value = ''
  try {
    const r = await api.articles({
      section: filter.value === 'all' ? undefined : filter.value,
      pageSize: 50,
      sort: 'newest',
    })
    list.value = r.data.items
    total.value = r.data.total
  } catch (e) {
    err.value = String(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)
function setFilter(k: SectionKey | 'all') { filter.value = k; load() }
const sectionName = (key: SectionKey) => MOCK_SECTIONS.find((s) => s.key === key)?.title || key
</script>

<template>
  <div class="pad">
    <div class="masthead compact">
      <div class="masthead-top"><span class="issue">DISCOVER · 发现</span><span class="mock-badge">已发布内容</span></div>
      <div class="brand">发现</div>
    </div>
    <div class="chips">
      <button v-for="s in [{ key: 'all' as const, title: '全部' }, ...MOCK_SECTIONS.map((x) => ({ key: x.key as SectionKey, title: x.title }))]" :key="s.key"
        class="chip" :class="{ active: filter === s.key }" @click="setFilter(s.key)">{{ s.title }}</button>
    </div>
    <div class="count-line">共 {{ total }} 篇已发布内容</div>
    <div v-if="err" class="state-box">{{ err }} <button class="btn btn-ghost" style="margin-top:8px;" @click="load">重试</button></div>
    <div v-else-if="loading" class="state-box">加载中…</div>
    <div v-else-if="!list.length" class="state-box">该分类暂无已发布内容。</div>
    <RouterLink v-for="a in list" :key="a.id" :to="`/article/${a.id}`" class="card article-card">
      <span class="kicker">{{ sectionName(a.section) }}</span>
      <h4>{{ a.title }}</h4>
      <p>{{ a.summary }}</p>
      <div class="meta">{{ a.readMinutes }} 分钟 · {{ a.source }} · {{ (a.publishedAt || '').slice(0, 10) }}</div>
    </RouterLink>
  </div>
</template>

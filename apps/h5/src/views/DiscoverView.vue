<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { MOCK_SECTIONS, type Article, type SectionKey } from '@gka/shared'
import { api } from '../api/client'
import ArticleCard from '../components/ArticleCard.vue'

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
    <div class="count-line">共 {{ total }} 篇已发布内容 · 卡片为静态预览</div>
    <div v-if="err" class="state-box">{{ err }} <button class="btn btn-ghost" style="margin-top:8px;" @click="load">重试</button></div>
    <div v-else-if="loading" class="state-box">加载中…</div>
    <div v-else-if="!list.length" class="state-box">该分类暂无已发布内容。</div>
    <ArticleCard v-for="(a, i) in list" :key="a.id" :article="a" :index="i" />
  </div>
</template>

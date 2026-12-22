<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { MOCK_ARTICLES, MOCK_SECTIONS, type Article } from '@gka/shared'
import { api } from '../api/client'

const filter = ref('all')
const list = ref<Article[]>(MOCK_ARTICLES)
onMounted(async () => {
  try { list.value = (await api.articles()).data } catch { /* 使用共享 mock 兜底 */ }
})
const filtered = () => filter.value === 'all' ? list.value : list.value.filter((a) => a.section === filter.value)
</script>

<template>
  <div class="pad">
    <div class="brand-row"><div class="brand">发现</div><span class="mock-badge">模拟数据</span></div>
    <div style="display:flex; gap:8px; flex-wrap:wrap; margin:14px 0;">
      <button v-for="s in [{ key: 'all', title: '全部' }, ...MOCK_SECTIONS.map((x) => ({ key: x.key, title: x.title }))]" :key="s.key"
        class="btn btn-ghost" :style="filter === s.key ? 'background:var(--gka-primary);color:#fff;border-color:var(--gka-primary)' : ''"
        @click="filter = s.key">{{ s.title }}</button>
    </div>
    <RouterLink v-for="a in filtered()" :key="a.id" :to="`/article/${a.id}`" class="card" style="display:block; margin-bottom:10px;">
      <span class="tag">{{ MOCK_SECTIONS.find((s) => s.key === a.section)?.title }}</span>
      <h4 style="font-size:14px; font-weight:600; margin-top:6px; line-height:1.45;">{{ a.title }}</h4>
      <p style="font-size:12px; color:var(--gka-text-muted); margin-top:6px; line-height:1.5;">{{ a.summary }}</p>
    </RouterLink>
  </div>
</template>

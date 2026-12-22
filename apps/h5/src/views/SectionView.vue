<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { MOCK_ARTICLES, MOCK_SECTIONS, type Article } from '@gka/shared'
import { api } from '../api/client'

const route = useRoute()
const list = ref<Article[]>(MOCK_ARTICLES)
onMounted(async () => {
  try { list.value = (await api.articles(`?section=${route.params.key}`)).data } catch { /* mock 兜底 */ }
})
const meta = computed(() => MOCK_SECTIONS.find((s) => s.key === route.params.key))
const items = computed(() => list.value.filter((a) => a.section === route.params.key))
</script>

<template>
  <div class="pad">
    <div class="brand-row"><div class="brand">{{ meta?.title || '板块' }}</div><RouterLink to="/" class="more">← 返回</RouterLink></div>
    <p style="font-size:12px; color:var(--gka-text-muted); margin-top:8px;">{{ meta?.subtitle }} · 模拟数据</p>
    <RouterLink v-for="a in items" :key="a.id" :to="`/article/${a.id}`" class="card" style="display:block; margin-top:12px;">
      <h4 style="font-size:14px; font-weight:600; line-height:1.45;">{{ a.title }}</h4>
      <p style="font-size:12px; color:var(--gka-text-muted); margin-top:6px; line-height:1.5;">{{ a.summary }}</p>
    </RouterLink>
    <p v-if="!items.length" style="font-size:12px; color:var(--gka-text-muted); margin-top:20px;">该板块暂无演示条目。</p>
  </div>
</template>

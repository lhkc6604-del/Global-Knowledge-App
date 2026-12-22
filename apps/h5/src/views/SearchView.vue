<script setup lang="ts">
import { ref, computed } from 'vue'
import { MOCK_ARTICLES } from '@gka/shared'
const q = ref('')
const results = computed(() => {
  const k = q.value.trim()
  return k ? MOCK_ARTICLES.filter((a) => a.title.includes(k) || a.summary.includes(k)) : MOCK_ARTICLES
})
</script>

<template>
  <div class="pad">
    <div class="brand-row"><div class="brand">搜索</div><RouterLink to="/" class="more">← 返回</RouterLink></div>
    <input v-model="q" class="input" style="margin-top:14px;" placeholder="输入关键词搜索（模拟数据）" />
    <div style="font-size:11px; color:var(--gka-text-muted); margin-top:10px;">匹配 {{ results.length }} 条演示内容</div>
    <RouterLink v-for="a in results" :key="a.id" :to="`/article/${a.id}`" class="card" style="display:block; margin-top:10px;">
      <div style="font-size:13px; font-weight:600;">{{ a.title }}</div>
    </RouterLink>
  </div>
</template>

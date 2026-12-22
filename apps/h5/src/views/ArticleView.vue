<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { MOCK_ARTICLES, MOCK_SECTIONS, type Article } from '@gka/shared'
import { api } from '../api/client'

const route = useRoute()
const article = ref<Article | null>(MOCK_ARTICLES.find((a) => a.id === route.params.id) || null)
onMounted(async () => {
  try { article.value = (await api.article(String(route.params.id))).data } catch { /* mock 兜底 */ }
})
const sectionTitle = computed(() => MOCK_SECTIONS.find((s) => s.key === article.value?.section)?.title)
</script>

<template>
  <div class="pad">
    <RouterLink to="/" class="more" style="font-size:12px;">← 返回首页</RouterLink>
    <template v-if="article">
      <span class="tag" style="margin-top:14px;">{{ sectionTitle }}</span>
      <h1 style="font-size:20px; font-weight:800; line-height:1.4; margin-top:10px;">{{ article.title }}</h1>
      <div style="font-size:11px; color:var(--gka-text-muted); margin-top:10px;">{{ article.source }} · {{ article.publishedAt }} · {{ article.readMinutes }} 分钟</div>
      <div class="card" style="margin-top:18px; line-height:1.8; font-size:13px;">
        <p>{{ article.summary }}</p>
        <p style="margin-top:12px; color:var(--gka-text-muted);">【骨架演示正文】此处为占位内容，用于验证详情页排版、返回与滚动。真实内容接入与版权合规待产品阶段确定。</p>
      </div>
    </template>
    <p v-else style="margin-top:20px; font-size:13px;">文章不存在。</p>
  </div>
</template>

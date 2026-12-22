<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { MOCK_ARTICLES, MOCK_SECTIONS, type Article, type SectionMeta } from '@gka/shared'
import { api } from '../api/client'

const router = useRouter()
const sections = ref<SectionMeta[]>(MOCK_SECTIONS)
const articles = ref<Article[]>(MOCK_ARTICLES)
const source = ref('mock')
const online = ref(false)

onMounted(async () => {
  try {
    const [s, a] = await Promise.all([api.sections(), api.articles()])
    sections.value = s.data
    articles.value = a.data
    source.value = a.meta.source
    online.value = true
  } catch {
    // 服务端未启动时使用共享 mock 数据兜底，仍明确标注为模拟数据
    source.value = 'mock'
  }
})

const featured = computed(() => articles.value.find((a) => a.isFeatured) || articles.value[0])
const today = computed(() => articles.value.filter((a) => a.isTodayBrief))
</script>

<template>
  <div class="pad">
    <div class="brand-row">
      <div class="brand">Global<span>Knowledge</span></div>
      <span class="mock-badge">{{ online ? 'API 已连接' : '本地 mock' }} · {{ source }}</span>
    </div>
    <RouterLink to="/search" class="search">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <span>搜索全球视角、主题与关键词</span>
    </RouterLink>

    <div class="sec-head"><h2>首页精选</h2><span class="more" @click="router.push('/discover')">更多 ↗</span></div>
      <RouterLink v-if="featured" :to="`/article/${featured.id}`" class="hero" :style="{ background: featured.accent }">
        <div class="kicker">{{ MOCK_SECTIONS.find((s) => s.key === featured.section)?.title }} · 精选</div>
        <h3>{{ featured.title }}</h3>
        <div class="meta">{{ featured.readMinutes }} 分钟阅读 · {{ featured.source }}</div>
      </RouterLink>

    <div class="sec-head"><h2>内容板块</h2></div>
    <div class="grid2">
      <RouterLink v-for="(s, i) in sections" :key="s.key" :to="`/section/${s.key}`" class="tile">
        <div class="num">0{{ i + 1 }}</div>
        <div class="t">{{ s.title }}</div>
        <div class="s">{{ s.subtitle }}</div>
      </RouterLink>
    </div>

    <div class="sec-head"><h2>今日值得了解</h2><span class="more">12.22</span></div>
    <div>
      <RouterLink v-for="a in today" :key="a.id" :to="`/article/${a.id}`" class="brief">
        <span class="dot" />
        <div class="body">
          <h4>{{ a.title }}</h4>
          <div class="m">{{ MOCK_SECTIONS.find((s) => s.key === a.section)?.title }} · {{ a.readMinutes }} 分钟</div>
        </div>
        <span style="color: var(--gka-text-muted)">↗</span>
      </RouterLink>
    </div>
  </div>
</template>

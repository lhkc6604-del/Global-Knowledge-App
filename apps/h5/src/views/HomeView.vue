<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { MOCK_SECTIONS, type Article, type SectionMeta } from '@gka/shared'
import { api } from '../api/client'

const router = useRouter()
const sections = ref<SectionMeta[]>(MOCK_SECTIONS)
const articles = ref<Article[]>([])
const loading = ref(true)
const err = ref('')
const source = ref('mock')
const online = ref(false)

async function load() {
  loading.value = true
  err.value = ''
  try {
    const [s, a] = await Promise.all([api.sections(), api.articles({ pageSize: 50 })])
    sections.value = s.data
    articles.value = a.data.items
    source.value = a.meta.source
    online.value = true
  } catch (e) {
    err.value = `内容加载失败：${String(e)}`
    online.value = false
  } finally {
    loading.value = false
  }
}
onMounted(load)

const featured = computed(() => articles.value.find((a) => a.isFeatured) || articles.value[0])
const today = computed(() => articles.value.filter((a) => a.isTodayBrief))
const sectionTitle = (key: Article['section']) => sections.value.find((s) => s.key === key)?.title || ''
</script>

<template>
  <div class="pad">
    <div class="masthead">
      <div class="masthead-top">
        <span class="issue">GLOBAL KNOWLEDGE · 知识探索</span>
        <span class="mock-badge">{{ online ? 'API 已连接' : '服务未连接' }} · {{ source }}</span>
      </div>
      <div class="brand">Global<span>Knowledge</span></div>
      <p class="tagline">看懂世界 · 筛选价值 · 拓宽视角</p>
    </div>

    <RouterLink to="/search" class="search">
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
      <span>搜索全球视角、主题与关键词</span>
    </RouterLink>

    <div v-if="err" class="state-box">
      <p>{{ err }}</p>
      <button class="btn btn-ghost" style="margin-top:10px;" @click="load">重试</button>
    </div>
    <div v-if="loading" class="state-box">正在加载已发布内容…</div>

    <template v-else-if="!err">
      <div class="sec-head"><h2>首页精选</h2><span class="more" @click="router.push('/discover')">全部内容 ↗</span></div>
      <RouterLink v-if="featured" :to="`/article/${featured.id}`" class="hero">
        <div class="hero-band" :style="{ background: featured.accent }"></div>
        <div class="hero-body">
          <div class="kicker">{{ sectionTitle(featured.section) }} · 精选</div>
          <h3>{{ featured.title }}</h3>
          <p class="hero-summary">{{ featured.summary }}</p>
          <div class="meta">{{ featured.readMinutes }} 分钟阅读 · {{ featured.source }}</div>
        </div>
      </RouterLink>

      <div class="sec-head"><h2>内容板块</h2><span class="more">04</span></div>
      <div class="grid2">
        <RouterLink v-for="(s, i) in sections" :key="s.key" :to="`/section/${s.key}`" class="tile">
          <div class="tile-top"><span class="num">0{{ i + 1 }}</span><span class="arrow">↗</span></div>
          <div class="t">{{ s.title }}</div>
          <div class="s">{{ s.subtitle }}</div>
        </RouterLink>
      </div>

      <div class="sec-head"><h2>今日值得了解</h2><span class="more">12.22</span></div>
      <div v-if="!today.length" class="state-box">今日暂无精选速览。</div>
      <RouterLink v-for="a in today" :key="a.id" :to="`/article/${a.id}`" class="brief">
        <span class="dot" />
        <div class="body">
          <h4>{{ a.title }}</h4>
          <div class="m">{{ sectionTitle(a.section) }} · {{ a.readMinutes }} 分钟</div>
        </div>
        <span class="arrow">↗</span>
      </RouterLink>
    </template>

    <p class="footnote">当前为暂定 B「艺术编辑风」探索版，视觉未最终定稿；全部内容为显式标注的模拟数据。</p>
  </div>
</template>

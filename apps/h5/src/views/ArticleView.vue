<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import { useRoute } from 'vue-router'
import { MOCK_SECTIONS, type Article } from '@gka/shared'
import { api } from '../api/client'
import { useFavorites } from '../favorites'

const route = useRoute()
const { has, toggle, note } = useFavorites()
const article = ref<Article | null>(null)
const related = ref<Article[]>([])
const loading = ref(true)
const err = ref('')

async function load() {
  loading.value = true
  err.value = ''
  const id = String(route.params.id)
  try {
    const [d, r] = await Promise.all([api.article(id), api.related(id)])
    article.value = d.data
    related.value = r.data
  } catch (e) {
    err.value = `文章不存在或未发布：${String(e)}`
    article.value = null
  } finally {
    loading.value = false
  }
}
onMounted(load)
watch(() => route.params.id, load)

const sectionTitle = computed(() => MOCK_SECTIONS.find((s) => s.key === article.value?.section)?.title)
const sourceUrl = computed(() => article.value?.sourceInfo?.url || '')
</script>

<template>
  <div class="pad">
    <RouterLink to="/" class="more" style="font-size:12px;">← 返回首页</RouterLink>
    <div v-if="loading" class="state-box">加载中…</div>
    <div v-else-if="err" class="state-box">{{ err }}</div>
    <article v-else-if="article" class="reading">
      <div class="kicker">{{ sectionTitle }} · 已发布</div>
      <h1>{{ article.title }}</h1>
      <div class="byline">
        <span>{{ article.author }}</span>
        <span>{{ (article.publishedAt || article.updatedAt || '').slice(0, 10) }}</span>
        <span>{{ article.readMinutes }} 分钟阅读</span>
      </div>
      <div class="rule"></div>

      <div v-if="article.cover" class="cover"><img :src="article.cover" :alt="article.title" /></div>
      <p class="lead">{{ article.summary }}</p>
      <div class="body-text">
        <p v-for="(para, i) in article.content.split(/\n+/).filter(Boolean)" :key="i">{{ para }}</p>
      </div>

      <div class="tags">
        <span v-for="t in article.tags" :key="t" class="tag">{{ t }}</span>
      </div>

      <!-- 来源说明与版权备注 -->
      <div class="source-box">
        <div class="source-title">信息源与版权说明</div>
        <div class="source-row"><span>来源名称</span><strong>{{ article.sourceInfo.name }}</strong></div>
        <div v-if="sourceUrl" class="source-row"><span>来源 URL</span><a :href="sourceUrl" target="_blank" rel="noopener noreferrer">{{ sourceUrl }}</a></div>
        <div class="source-row"><span>版权/授权备注</span><span>{{ article.sourceInfo.copyrightNote }}</span></div>
        <div class="muted" style="margin-top:8px;">本条为显式标注的模拟内容，非真实资讯或授权转载。</div>
      </div>

      <button class="fav-btn" :class="{ saved: has(article.id) }" @click="toggle(article.id)">
        {{ has(article.id) ? '★ 已加入知识库' : '☆ 收藏到知识库' }}
      </button>
      <div class="note">{{ note }}</div>

      <div v-if="related.length" class="related">
        <div class="sec-head"><h2>相关内容</h2></div>
        <RouterLink v-for="r in related" :key="r.id" :to="`/article/${r.id}`" class="brief">
          <span class="dot" />
          <div class="body"><h4>{{ r.title }}</h4><div class="m">{{ r.source }} · {{ r.readMinutes }} 分钟</div></div>
          <span class="arrow">↗</span>
        </RouterLink>
      </div>
    </article>
  </div>
</template>

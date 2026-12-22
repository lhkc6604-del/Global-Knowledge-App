<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { MOCK_SECTIONS, type Article, type SectionKey } from '@gka/shared'
import { api } from '../api/client'

const route = useRoute()
const list = ref<Article[]>([])
const loading = ref(false)
const err = ref('')
const meta = computed(() => MOCK_SECTIONS.find((s) => s.key === route.params.key))

async function load() {
  loading.value = true
  err.value = ''
  try {
    const r = await api.articles({ section: String(route.params.key) as SectionKey, pageSize: 50 })
    list.value = r.data.items
  } catch (e) {
    err.value = String(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)
</script>

<template>
  <div class="pad">
    <div class="masthead compact">
      <div class="masthead-top"><span class="issue">SECTION</span><RouterLink to="/" class="more">← 返回</RouterLink></div>
      <div class="brand">{{ meta?.title || '板块' }}</div>
      <p class="tagline">{{ meta?.subtitle }}</p>
    </div>
    <div v-if="err" class="state-box">{{ err }} <button class="btn btn-ghost" style="margin-top:8px;" @click="load">重试</button></div>
    <div v-else-if="loading" class="state-box">加载中…</div>
    <div v-else-if="!list.length" class="state-box">该板块暂无已发布内容。</div>
    <RouterLink v-for="a in list" :key="a.id" :to="`/article/${a.id}`" class="card article-card">
      <h4>{{ a.title }}</h4>
      <p>{{ a.summary }}</p>
      <div class="meta">{{ a.readMinutes }} 分钟 · {{ a.source }} · {{ (a.publishedAt || '').slice(0, 10) }}</div>
    </RouterLink>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import type { Article } from '@gka/shared'
import { api } from '../api/client'

const router = useRouter()
const q = ref('')
const results = ref<Article[]>([])
const loading = ref(false)
const err = ref('')
const searched = ref(false)
let timer: ReturnType<typeof setTimeout> | null = null

async function run() {
  const k = q.value.trim()
  if (!k) { results.value = []; searched.value = false; err.value = ''; return }
  loading.value = true
  err.value = ''
  searched.value = true
  try {
    const r = await api.articles({ q: k, pageSize: 50 })
    results.value = r.data.items
  } catch (e) {
    err.value = String(e)
  } finally {
    loading.value = false
  }
}

watch(q, () => {
  if (timer) clearTimeout(timer)
  timer = setTimeout(run, 250)
})
</script>

<template>
  <div class="pad">
    <div class="masthead compact">
      <div class="masthead-top"><span class="issue">SEARCH · 搜索</span><RouterLink to="/" class="more">← 返回</RouterLink></div>
      <div class="brand">搜索</div>
    </div>
    <input v-model="q" class="input" style="margin-top:14px;" placeholder="搜索标题、摘要、正文与标签" />
    <div class="count-line" v-if="searched && !loading">匹配 {{ results.length }} 篇已发布内容</div>
    <div v-if="err" class="state-box">{{ err }}</div>
    <div v-else-if="loading" class="state-box">搜索中…</div>
    <div v-else-if="searched && !results.length" class="state-box">没有匹配的已发布内容。</div>
    <RouterLink v-for="a in results" :key="a.id" :to="`/article/${a.id}`" class="card article-card">
      <h4>{{ a.title }}</h4>
      <p>{{ a.summary }}</p>
      <div class="meta">{{ a.source }} · {{ a.readMinutes }} 分钟</div>
    </RouterLink>
  </div>
</template>

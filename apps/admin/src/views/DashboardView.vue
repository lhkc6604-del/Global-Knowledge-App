<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { AdminOverviewData } from '@gka/shared'
import { api } from '../api/client'

const overview = ref<AdminOverviewData | null>(null)
const err = ref('')
onMounted(async () => {
  try { overview.value = (await api.overview()).data } catch (e) { err.value = String(e) }
})
</script>

<template>
  <div>
    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:16px;">
      <h1>运营概览</h1>
      <span class="badge">数据来源：{{ overview?.dataSource || 'mock' }}</span>
    </div>
    <div class="grid">
      <div class="card metric"><div class="label">演示文章数</div><div class="value">{{ overview?.articleCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">内容板块数</div><div class="value">{{ overview?.sectionCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">数据来源</div><div class="value" style="font-size:18px;">{{ overview?.dataSource ?? '—' }}</div></div>
    </div>
    <div class="card" style="margin-top:16px;">
      <h2>最近内容（模拟数据）</h2>
      <p v-if="err" class="muted">接口未连接：{{ err }}</p>
      <table v-else>
        <thead><tr><th>ID</th><th>标题</th><th>板块</th></tr></thead>
        <tbody>
          <tr v-for="a in overview?.recentArticles || []" :key="a.id"><td>{{ a.id }}</td><td>{{ a.title }}</td><td>{{ a.section }}</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

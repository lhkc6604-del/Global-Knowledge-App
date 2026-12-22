<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { MOCK_ARTICLES, MOCK_SECTIONS, type Article } from '@gka/shared'
import { api } from '../api/client'
import { auth } from '../stores/auth'

const list = ref<Article[]>(MOCK_ARTICLES)
const source = ref('mock')
onMounted(async () => {
  try { const r = await api.articles(); list.value = r.data; source.value = r.meta.source } catch { /* mock 兜底 */ }
})
const sectionName = (key: string) => MOCK_SECTIONS.find((s) => s.key === key)?.title || key
</script>

<template>
  <div>
    <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom:16px;">
      <h1>内容管理</h1>
      <span class="badge">{{ source }} · 可编辑权限：{{ auth.can('content:edit') ? '有' : '无' }}</span>
    </div>
    <div class="card">
      <table>
        <thead><tr><th>ID</th><th>标题</th><th>板块</th><th>来源</th><th>发布日期</th></tr></thead>
        <tbody>
          <tr v-for="a in list" :key="a.id">
            <td>{{ a.id }}</td><td>{{ a.title }}</td><td>{{ sectionName(a.section) }}</td>
            <td>{{ a.source }}</td><td>{{ a.publishedAt }}</td>
          </tr>
        </tbody>
      </table>
      <p class="muted" style="margin-top:14px;">编辑/发布/审核操作待产品确认内容规范后实现；当前仅展示共享契约下的模拟列表。</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { MOCK_SECTIONS, STATUS_LABELS, type AdminOverviewData } from '@gka/shared'
import { api, type AdminMetrics } from '../api/client'

const router = useRouter()
const overview = ref<(AdminOverviewData & AdminMetrics) | null>(null)
const err = ref('')
onMounted(async () => {
  try { overview.value = (await api.overview()).data } catch (e) { err.value = String(e) }
})
const sectionName = (key: string) => MOCK_SECTIONS.find((s) => s.key === key)?.title || key
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>数据总览</h1>
        <p class="muted" style="margin-top:6px;">内容生产、审核、语音与用户行为指标一览；H5 与后台共用同一数据库，数据实时同步。</p>
      </div>
      <span class="badge">数据来源：{{ overview?.dataSource || 'mock' }}</span>
    </div>
    <div v-if="err" class="alert">{{ err }}</div>

    <div class="grid">
      <div class="card metric"><div class="label">文章总数</div><div class="value">{{ overview?.articleCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">已发布</div><div class="value">{{ overview?.publishedCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">待审核</div><div class="value">{{ overview?.pendingReviewCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">草稿 / 已退回</div><div class="value">{{ overview?.draftCount ?? '—' }} / {{ overview?.rejectedCount ?? '—' }}</div></div>
    </div>
    <div class="grid" style="margin-top:14px;">
      <div class="card metric"><div class="label">语音就绪</div><div class="value">{{ overview?.voiceReadyCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">图片 / 图表</div><div class="value">{{ overview?.mediaCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">定时发布</div><div class="value">{{ overview?.scheduledCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">回收站</div><div class="value">{{ overview?.trashCount ?? '—' }}</div></div>
    </div>

    <div class="grid-2" style="margin-top:16px;">
      <div class="card">
        <h2>最近更新</h2>
        <table>
          <thead><tr><th>标题</th><th>板块</th><th>状态</th></tr></thead>
          <tbody>
            <tr v-for="a in overview?.recentArticles || []" :key="a.id">
              <td><RouterLink to="/content" style="color:var(--gka-primary);">{{ a.title }}</RouterLink></td>
              <td>{{ sectionName(a.section) }}</td>
              <td><span class="status" :class="'status-' + a.status">{{ STATUS_LABELS[a.status] }}</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="card">
        <h2>最近操作</h2>
        <ul class="log-list">
          <li v-for="l in overview?.recentLogs || []" :key="l.id">
            <span class="muted">{{ l.timestamp.slice(5, 16).replace('T', ' ') }}</span>
            <strong>{{ l.actor }}</strong> · {{ l.action }} · {{ l.articleTitle }}
          </li>
        </ul>
        <button class="btn btn-ghost btn-sm" style="margin-top:12px;" @click="router.push('/audit')">查看全部审计 →</button>
      </div>
    </div>
  </div>
</template>

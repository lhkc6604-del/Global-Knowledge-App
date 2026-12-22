<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { STATUS_LABELS, type AdminOverviewData } from '@gka/shared'
import { api } from '../api/client'

const router = useRouter()
const overview = ref<AdminOverviewData | null>(null)
const err = ref('')
onMounted(async () => {
  try { overview.value = (await api.overview()).data } catch (e) { err.value = String(e) }
})
const sectionName = (key: string) => ({ world: '看看世界', worth: '值得关注', behind: '看懂背后', angle: '换个角度' })[key] || key
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>运营概览</h1>
        <p class="muted" style="margin-top:6px;">内容生产与审核状态一览（全部为显式标注的模拟数据）。</p>
      </div>
      <span class="badge">数据来源：{{ overview?.dataSource || 'mock' }}</span>
    </div>
    <div class="grid">
      <div class="card metric"><div class="label">文章总数</div><div class="value">{{ overview?.articleCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">已发布</div><div class="value">{{ overview?.publishedCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">待审核</div><div class="value">{{ overview?.pendingReviewCount ?? '—' }}</div></div>
      <div class="card metric"><div class="label">草稿 / 已退回</div><div class="value">{{ overview?.draftCount ?? '—' }} / {{ overview?.rejectedCount ?? '—' }}</div></div>
    </div>
    <div class="grid-2" style="margin-top:16px;">
      <div class="card">
        <h2>最近更新</h2>
        <p v-if="err" class="muted">接口未连接：{{ err }}</p>
        <table v-else>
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

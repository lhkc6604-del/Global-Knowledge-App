<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { UserEvent, UserEventType } from '@gka/shared'
import { api, type EventStats } from '../api/client'

const events = ref<UserEvent[]>([])
const stats = ref<EventStats | null>(null)
const filterType = ref<UserEventType | ''>('')
const keyword = ref('')
const err = ref('')
const loading = ref(false)

const TYPE_LABELS: Record<UserEventType, string> = {
  favorite: '收藏', unfavorite: '取消收藏', share: '分享', read: '阅读',
}

const filtered = computed(() => events.value.filter((e) => {
  if (filterType.value && e.type !== filterType.value) return false
  const kw = keyword.value.trim().toLowerCase()
  if (kw && ![e.visitorId, e.articleTitle, e.articleId].join(' ').toLowerCase().includes(kw)) return false
  return true
}))

async function load() {
  loading.value = true
  err.value = ''
  try {
    const [e, s] = await Promise.all([
      api.userEvents(filterType.value ? { type: filterType.value } : {}),
      api.eventStats(),
    ])
    events.value = e.data
    stats.value = s.data
  } catch (e) { err.value = String(e) } finally { loading.value = false }
}

onMounted(load)
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>用户管理</h1>
        <p class="muted" style="margin-top:6px;">查询 H5 用户端产生的收藏、分享与阅读记录。当前为匿名访客标识（未引入真实账号体系），数据与 H5 共用同一数据库。</p>
      </div>
      <span class="badge">访客 {{ stats?.visitors ?? 0 }} 人 · 行为 {{ stats?.total ?? 0 }} 条</span>
    </div>
    <div v-if="err" class="alert">{{ err }}</div>

    <div class="grid" style="margin-bottom:16px;">
      <div class="card metric"><div class="label">收藏次数</div><div class="value">{{ stats?.favorites ?? '—' }}</div></div>
      <div class="card metric"><div class="label">分享次数</div><div class="value">{{ stats?.shares ?? '—' }}</div></div>
      <div class="card metric"><div class="label">阅读次数</div><div class="value">{{ stats?.reads ?? '—' }}</div></div>
      <div class="card metric"><div class="label">匿名访客</div><div class="value">{{ stats?.visitors ?? '—' }}</div></div>
    </div>

    <div class="grid-2" style="margin-bottom:16px;">
      <div class="card">
        <h2>热门文章行为分布</h2>
        <p v-if="!stats?.topArticles.length" class="muted">暂无行为数据。</p>
        <table v-else>
          <thead><tr><th>文章</th><th>阅读</th><th>收藏</th><th>分享</th></tr></thead>
          <tbody>
            <tr v-for="t in stats.topArticles" :key="t.articleId">
              <td>{{ t.title }}</td><td>{{ t.reads }}</td><td>{{ t.favorites }}</td><td>{{ t.shares }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="card">
        <h2>说明</h2>
        <p class="muted">H5 在用户收藏、取消收藏、分享、进入文章阅读时上报行为到统一服务端 <code>POST /api/events</code>，后台在此实时查询；不含点赞、评论、关注等社交数据。</p>
      </div>
    </div>

    <div class="card">
      <div class="page-head" style="margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--gka-border);">
        <h2>行为明细</h2>
        <div style="display:flex; gap:8px;">
          <select v-model="filterType" class="input" style="width:auto;" @change="load">
            <option value="">全部行为</option>
            <option value="favorite">收藏</option>
            <option value="unfavorite">取消收藏</option>
            <option value="share">分享</option>
            <option value="read">阅读</option>
          </select>
          <input v-model="keyword" class="input" style="width:auto;" placeholder="搜索访客 / 文章" @keyup.enter="() => {}" />
          <button class="btn btn-ghost btn-sm" @click="load">刷新</button>
        </div>
      </div>
      <div v-if="loading" class="muted">加载中…</div>
      <p v-else-if="!filtered.length" class="muted">暂无符合条件的行为记录。</p>
      <table v-else>
        <thead><tr><th>时间</th><th>访客</th><th>行为</th><th>文章</th></tr></thead>
        <tbody>
          <tr v-for="e in filtered" :key="e.id">
            <td class="muted">{{ e.timestamp.slice(0, 19).replace('T', ' ') }}</td>
            <td><code>{{ e.visitorId.slice(0, 16) }}</code></td>
            <td><span class="status status-pending_review">{{ TYPE_LABELS[e.type] }}</span></td>
            <td>{{ e.articleTitle }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

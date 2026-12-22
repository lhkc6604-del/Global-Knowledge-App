<script setup lang="ts">
import { ref, onMounted } from 'vue'
import type { AuditLog, PublishAction } from '@gka/shared'
import { api } from '../api/client'

const items = ref<AuditLog[]>([])
const total = ref(0)
const page = ref(1)
const totalPages = ref(1)
const err = ref('')
const loading = ref(false)

const ACTION_LABELS: Record<PublishAction | string, string> = {
  create: '新建草稿',
  update: '编辑内容',
  submit: '提交审核',
  approve: '通过并发布',
  reject: '退回',
  withdraw: '撤回',
}

async function load(p = 1) {
  loading.value = true
  err.value = ''
  try {
    const r = await api.auditLogs(p, 20)
    items.value = r.data.items
    total.value = r.data.total
    totalPages.value = r.data.totalPages
    page.value = r.data.page
  } catch (e) {
    err.value = String(e)
  } finally {
    loading.value = false
  }
}
onMounted(() => load(1))
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>操作审计</h1>
        <p class="muted" style="margin-top:6px;">记录操作者、时间、动作与说明（当前为 mock 内存实现，重启服务后重置）。</p>
      </div>
      <span class="badge">共 {{ total }} 条</span>
    </div>
    <div v-if="err" class="alert">{{ err }}</div>
    <div class="card">
      <div v-if="loading" class="muted">加载中…</div>
      <table v-else>
        <thead><tr><th>时间</th><th>操作者</th><th>动作</th><th>文章</th><th>说明</th></tr></thead>
        <tbody>
          <tr v-for="l in items" :key="l.id">
            <td class="muted">{{ l.timestamp.slice(0, 19).replace('T', ' ') }}</td>
            <td>{{ l.actor }} <span class="muted">({{ l.actorRole }})</span></td>
            <td><span class="status status-pending_review">{{ ACTION_LABELS[l.action] || l.action }}</span></td>
            <td>{{ l.articleTitle }}</td>
            <td class="muted">{{ l.detail || '—' }}</td>
          </tr>
        </tbody>
      </table>
      <div class="pager">
        <span class="muted">第 {{ page }} / {{ totalPages }} 页</span>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-ghost btn-sm" :disabled="page <= 1" @click="load(page - 1)">上一页</button>
          <button class="btn btn-ghost btn-sm" :disabled="page >= totalPages" @click="load(page + 1)">下一页</button>
        </div>
      </div>
    </div>
  </div>
</template>

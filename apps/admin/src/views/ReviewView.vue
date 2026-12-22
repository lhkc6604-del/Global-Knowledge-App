<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { MOCK_SECTIONS, STATUS_LABELS, type Article, type AuditLog } from '@gka/shared'
import { api } from '../api/client'

const router = useRouter()
const pending = ref<Article[]>([])
const logs = ref<AuditLog[]>([])
const rejectTarget = ref<Article | null>(null)
const rejectReason = ref('')
const err = ref('')
const toast = ref('')
const busy = ref(false)

function flash(msg: string) {
  toast.value = msg
  setTimeout(() => { if (toast.value === msg) toast.value = '' }, 3500)
}

const sectionName = (key: string) => MOCK_SECTIONS.find((s) => s.key === key)?.title || key
const reviewLogs = computed(() => logs.value.filter((l) => ['approve', 'reject', 'publish_now', 'takedown'].includes(l.action)))

async function load() {
  err.value = ''
  try {
    const [p, l] = await Promise.all([
      api.articles({ status: 'pending_review', page: 1, pageSize: 100, sort: 'updated' }),
      api.auditLogs(1, 100),
    ])
    pending.value = p.data.items
    logs.value = l.data.items
  } catch (e) { err.value = String(e) }
}

onMounted(load)

async function approve(a: Article) {
  if (!window.confirm(`审核通过「${a.title}」并发布？\n将执行发布门禁（语音就绪+版本一致+音频授权），通过后 60 秒对 H5 可见。`)) return
  busy.value = true
  try {
    await api.action(a.id, 'approve')
    flash(`「${a.title}」已通过并发布（60 秒后对 H5 可见）`)
    await load()
  } catch (e) { err.value = String(e) } finally { busy.value = false }
}

async function reject() {
  if (!rejectTarget.value) return
  busy.value = true
  try {
    await api.action(rejectTarget.value.id, 'reject', rejectReason.value)
    flash(`「${rejectTarget.value.title}」已退回`)
    rejectTarget.value = null
    rejectReason.value = ''
    await load()
  } catch (e) { err.value = String(e) } finally { busy.value = false }
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>内容审核</h1>
        <p class="muted" style="margin-top:6px;">对待审核文章执行通过 / 退回；通过时强制校验展示形式完整、AI 语音就绪且版本一致、背景音乐授权。</p>
      </div>
      <span class="badge">待审核 {{ pending.length }} 篇</span>
    </div>
    <div v-if="toast" class="toast">{{ toast }}</div>
    <div v-if="err" class="alert">{{ err }}</div>

    <div class="card">
      <h2>待审核队列</h2>
      <p v-if="!pending.length" class="muted">当前没有待审核文章。</p>
      <table v-else>
        <thead><tr><th>标题</th><th>板块</th><th>形式</th><th>语音状态</th><th>提交/更新</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="a in pending" :key="a.id">
            <td>
              <div style="font-weight:600;">{{ a.title }}</div>
              <div class="muted">{{ a.summary }}</div>
            </td>
            <td>{{ sectionName(a.section) }}</td>
            <td>{{ a.displayMode === 'dynamic_article' ? '动态图文' : '普通图文' }}</td>
            <td><span class="status" :class="a.audioReading?.status === 'ready' ? 'status-published' : 'status-rejected'">{{ a.audioReading?.status || 'none' }}</span></td>
            <td class="muted">{{ (a.updatedAt || '').slice(0, 16).replace('T', ' ') }}</td>
            <td>
              <div class="ops">
                <button class="btn btn-ghost btn-sm" @click="router.push(`/content/edit/${a.id}`)">查看</button>
                <button class="btn btn-sm" :disabled="busy" @click="approve(a)">通过并发布</button>
                <button class="btn btn-ghost btn-sm" :disabled="busy" @click="rejectTarget = a; rejectReason = ''">退回</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card" style="margin-top:16px;">
      <h2>审核历史</h2>
      <p v-if="!reviewLogs.length" class="muted">暂无审核记录。</p>
      <table v-else>
        <thead><tr><th>时间</th><th>操作者</th><th>动作</th><th>文章</th><th>说明</th></tr></thead>
        <tbody>
          <tr v-for="l in reviewLogs" :key="l.id">
            <td class="muted">{{ l.timestamp.slice(0, 19).replace('T', ' ') }}</td>
            <td>{{ l.actor }}</td>
            <td><span class="status status-pending_review">{{ STATUS_LABELS[l.action as keyof typeof STATUS_LABELS] || l.action }}</span></td>
            <td>{{ l.articleTitle }}</td>
            <td class="muted">{{ l.detail || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-if="rejectTarget" class="modal-mask">
      <div class="modal">
        <h2>退回文章</h2>
        <p class="muted">「{{ rejectTarget.title }}」将退回给编辑，请填写明确原因（2~300 字，记入审计）。</p>
        <textarea v-model="rejectReason" class="input" rows="4" placeholder="例如：数据来源说明不清晰，请补充后重新提交" style="margin-top:12px; resize:vertical;"></textarea>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="rejectTarget = null">取消</button>
          <button class="btn" :disabled="busy" @click="reject">确认退回</button>
        </div>
      </div>
    </div>
  </div>
</template>

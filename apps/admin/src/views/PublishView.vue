<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { STATUS_LABELS, type Article, type Paged } from '@gka/shared'
import { api } from '../api/client'

const articles = ref<Article[]>([])
const trash = ref<Paged<Article> | null>(null)
const err = ref('')
const toast = ref('')
const busy = ref(false)
const scheduleTarget = ref<Article | null>(null)
const scheduleAt = ref('')
const takedownTarget = ref<Article | null>(null)
const takedownReason = ref('')

function flash(msg: string) {
  toast.value = msg
  setTimeout(() => { if (toast.value === msg) toast.value = '' }, 3500)
}

async function load() {
  err.value = ''
  try {
    const [a, t] = await Promise.all([
      api.articles({ page: 1, pageSize: 100, sort: 'updated' }),
      api.trash(),
    ])
    articles.value = a.data.items
    trash.value = t.data
  } catch (e) { err.value = String(e) }
}

onMounted(load)

function confirmPurge(a: Article) {
  if (!window.confirm(`彻底删除「${a.title}」及其媒体资源？此操作不可撤销。`)) return
  run(() => api.purgeArticle(a.id), '已彻底删除')
}

function defaultScheduleTime(): string {
  const d = new Date(Date.now() + 3600 * 1000)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

async function run(fn: () => Promise<unknown>, success: string) {
  busy.value = true
  try { await fn(); flash(success); await load() }
  catch (e) { err.value = String(e) } finally { busy.value = false }
}

const publishNow = (a: Article) => {
  if (!window.confirm(`立即发布「${a.title}」？\n免审核直达发布态，仍执行发布门禁与 60 秒同步机制。`)) return
  run(() => api.publishNow(a.id), `「${a.title}」已立即发布（60 秒后对 H5 可见）`)
}

const confirmSchedule = () => {
  if (!scheduleTarget.value) return
  if (!scheduleAt.value) { err.value = '请选择定时发布时间'; return }
  const iso = new Date(scheduleAt.value).toISOString()
  const target = scheduleTarget.value
  run(async () => {
    await api.schedule(target.id, iso)
    scheduleTarget.value = null
  }, `「${target.title}」已设置定时发布`)
}

const confirmTakedown = () => {
  if (!takedownTarget.value) return
  if (takedownReason.value.trim().length < 2) { err.value = '请填写紧急下架原因（至少 2 字）'; return }
  const target = takedownTarget.value
  run(async () => {
    await api.takedown(target.id, takedownReason.value.trim())
    takedownTarget.value = null
    takedownReason.value = ''
  }, `「${target.title}」已紧急下架，从 H5 公开端移除`)
}

const syncStatusLabel = (s: Article['syncStatus']) => ({ pending: '待同步(60s)', synced: '已同步', blocked: '已阻断' })[s] || s
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>发布管理</h1>
        <p class="muted" style="margin-top:6px;">立即发布、定时发布、修改同步、紧急下架与回收站。所有发布均执行同一门禁与 60 秒同步机制，不绕过已定规则。</p>
      </div>
      <span class="badge">回收站 {{ trash?.total ?? 0 }} 篇</span>
    </div>
    <div v-if="toast" class="toast">{{ toast }}</div>
    <div v-if="err" class="alert">{{ err }}</div>

    <div class="card">
      <h2>文章发布状态与操作</h2>
      <table>
        <thead><tr><th>标题</th><th>状态</th><th>同步</th><th>语音</th><th>定时</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="a in articles" :key="a.id">
            <td style="font-weight:600;">{{ a.title }}</td>
            <td><span class="status" :class="'status-' + a.status">{{ STATUS_LABELS[a.status] }}</span></td>
            <td><span class="status" :class="a.syncStatus === 'synced' ? 'status-published' : 'status-pending_review'">{{ syncStatusLabel(a.syncStatus) }}</span></td>
            <td>{{ a.audioReading?.status || 'none' }}</td>
            <td class="muted">{{ a.scheduledAt ? a.scheduledAt.slice(0, 16).replace('T', ' ') : '—' }}</td>
            <td>
              <div class="ops">
                <button v-if="a.status !== 'published'" class="btn btn-sm" :disabled="busy" @click="publishNow(a)">立即发布</button>
                <button v-if="a.status !== 'published' && !a.scheduledAt" class="btn btn-ghost btn-sm" :disabled="busy" @click="scheduleTarget = a; scheduleAt = defaultScheduleTime()">定时发布</button>
                <button v-if="a.scheduledAt" class="btn btn-ghost btn-sm" :disabled="busy" @click="run(() => api.cancelSchedule(a.id), '已取消定时发布')">取消定时</button>
                <button v-if="a.syncStatus === 'pending'" class="btn btn-ghost btn-sm" :disabled="busy" @click="run(() => api.syncRun(a.id), '已执行同步')">修改同步</button>
                <button v-if="a.status === 'published'" class="btn btn-ghost btn-sm" :disabled="busy" @click="takedownTarget = a; takedownReason = ''">紧急下架</button>
                <button v-if="!a.inTrash" class="btn btn-ghost btn-sm" :disabled="busy" @click="run(() => api.trashArticle(a.id), '已移入回收站')">移入回收站</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="card" style="margin-top:16px;">
      <h2>回收站</h2>
      <p v-if="!trash?.items.length" class="muted">回收站为空。</p>
      <table v-else>
        <thead><tr><th>标题</th><th>原状态</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="a in trash.items" :key="a.id">
            <td>{{ a.title }}</td>
            <td>{{ STATUS_LABELS[a.status] }}</td>
            <td>
              <div class="ops">
                <button class="btn btn-ghost btn-sm" :disabled="busy" @click="run(() => api.restoreArticle(a.id), '已从回收站恢复')">恢复</button>
                <button class="btn btn-ghost btn-sm" :disabled="busy" @click="confirmPurge(a)">彻底删除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- 定时发布弹窗 -->
    <div v-if="scheduleTarget" class="modal-mask">
      <div class="modal">
        <h2>定时发布</h2>
        <p class="muted">「{{ scheduleTarget.title }}」将在设定时间自动执行发布门禁并发布，随后 60 秒对 H5 可见。</p>
        <div class="field" style="margin-top:12px;">
          <label>发布时间</label>
          <input v-model="scheduleAt" type="datetime-local" class="input" />
        </div>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="scheduleTarget = null">取消</button>
          <button class="btn" :disabled="busy" @click="confirmSchedule">确认定时</button>
        </div>
      </div>
    </div>

    <!-- 紧急下架弹窗 -->
    <div v-if="takedownTarget" class="modal-mask">
      <div class="modal">
        <h2>紧急下架</h2>
        <p class="muted">「{{ takedownTarget.title }}」将立即从 H5 公开端移除并回到草稿，须填写原因（记入审计）。</p>
        <div class="field" style="margin-top:12px;">
          <label>下架原因 <em>*</em></label>
          <textarea v-model="takedownReason" class="input" rows="3" placeholder="例如：发现信息源授权问题，需核实后重新发布"></textarea>
        </div>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="takedownTarget = null">取消</button>
          <button class="btn" :disabled="busy" @click="confirmTakedown">确认下架</button>
        </div>
      </div>
    </div>
  </div>
</template>

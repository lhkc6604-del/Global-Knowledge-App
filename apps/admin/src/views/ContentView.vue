<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import {
  MOCK_SECTIONS,
  STATUS_LABELS,
  type Article,
  type PublishAction,
  type PublishStatus,
} from '@gka/shared'
import { api } from '../api/client'
import { auth } from '../stores/auth'

const router = useRouter()
const loading = ref(false)
const err = ref('')
const toast = ref('')
const items = ref<Article[]>([])
const total = ref(0)
const page = ref(1)
const pageSize = 10
const totalPages = ref(1)
const filterStatus = ref<PublishStatus | ''>('')
const filterSection = ref<string>('')
const keyword = ref('')
const source = ref('mock')

// 退回原因弹窗
const rejectTarget = ref<Article | null>(null)
const rejectReason = ref('')

const canEdit = computed(() => auth.can('content:edit'))
const canReview = computed(() => auth.can('content:review'))
const sectionName = (key: string) => MOCK_SECTIONS.find((s) => s.key === key)?.title || key
const statusLabel = (s: PublishStatus) => STATUS_LABELS[s]

function flash(msg: string) {
  toast.value = msg
  setTimeout(() => { if (toast.value === msg) toast.value = '' }, 3500)
}

async function load(p = page.value) {
  loading.value = true
  err.value = ''
  try {
    const r = await api.articles({
      status: filterStatus.value || undefined,
      section: (filterSection.value || undefined) as Article['section'] | undefined,
      q: keyword.value.trim() || undefined,
      page: p,
      pageSize,
      sort: 'updated',
    })
    items.value = r.data.items
    total.value = r.data.total
    totalPages.value = r.data.totalPages
    page.value = r.data.page
    source.value = r.meta.source
  } catch (e) {
    err.value = String(e)
  } finally {
    loading.value = false
  }
}

onMounted(() => load(1))

function applyFilter() { load(1) }

async function runAction(article: Article, action: PublishAction, reason?: string) {
  const labels: Record<PublishAction, string> = {
    submit: '提交审核',
    approve: '审核通过并发布',
    reject: '退回',
    withdraw: '撤回为草稿',
    create: '新建',
    update: '保存',
    voice_generate: '生成语音',
    sync: '同步',
    publish_now: '立即发布',
    schedule: '定时发布',
    schedule_cancel: '取消定时发布',
    takedown: '紧急下架',
    trash: '移入回收站',
    restore: '从回收站恢复',
    purge: '彻底删除',
    voice_config: '语音配置',
  }
  // 发布/撤回等高影响操作需明确确认
  if (action === 'approve' || action === 'withdraw') {
    const hint = action === 'approve'
      ? '审核通过后，该文章将立即出现在 H5 首页与板块列表中。确认继续？'
      : '撤回后，该文章将从 H5 公开端移除并回到草稿。确认继续？'
    if (!window.confirm(`${labels[action]}：${hint}`)) return
  }
  try {
    await api.action(article.id, action, reason)
    flash(`「${article.title}」${labels[action]}成功`)
    rejectTarget.value = null
    rejectReason.value = ''
    await load()
  } catch (e) {
    err.value = String(e)
  }
}

function openReject(article: Article) {
  rejectTarget.value = article
  rejectReason.value = ''
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>文章管理</h1>
        <p class="muted" style="margin-top:6px;">草稿 → 待审核 → 已发布 / 已退回；已发布可撤回。公开端只展示已发布内容。</p>
      </div>
      <div style="display:flex; gap:8px; align-items:center;">
        <span class="badge">来源：{{ source }}</span>
        <button v-if="canEdit" class="btn" @click="router.push('/content/new')">+ 新建文章</button>
      </div>
    </div>

    <div v-if="toast" class="toast">{{ toast }}</div>
    <div v-if="err" class="alert">{{ err }}</div>

    <!-- 筛选栏 -->
    <div class="card filter-bar">
      <select v-model="filterStatus" class="input" @change="applyFilter" aria-label="按状态筛选">
        <option value="">全部状态</option>
        <option v-for="(label, key) in STATUS_LABELS" :key="key" :value="key">{{ label }}</option>
      </select>
      <select v-model="filterSection" class="input" @change="applyFilter" aria-label="按板块筛选">
        <option value="">全部板块</option>
        <option v-for="s in MOCK_SECTIONS" :key="s.key" :value="s.key">{{ s.title }}</option>
      </select>
      <input v-model="keyword" class="input" placeholder="搜索标题/摘要/正文/标签" @keyup.enter="applyFilter" />
      <button class="btn btn-ghost" @click="applyFilter">筛选</button>
      <button class="btn btn-ghost" @click="filterStatus = ''; filterSection = ''; keyword = ''; applyFilter()">重置</button>
    </div>

    <div class="card">
      <div v-if="loading" class="muted">加载中…</div>
      <div v-else-if="!items.length" class="muted">没有符合条件的文章。</div>
      <table v-else>
        <thead>
          <tr>
            <th>标题</th><th>板块</th><th>状态</th><th>更新时间</th><th>操作</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="a in items" :key="a.id">
            <td>
              <div style="font-weight:600;">{{ a.title }}</div>
              <div class="muted" style="margin-top:3px;">{{ a.source }} · {{ a.id }}</div>
              <div v-if="a.status === 'rejected' && a.rejectReason" class="reject-reason">
                退回原因：{{ a.rejectReason }}
              </div>
            </td>
            <td>{{ sectionName(a.section) }}</td>
            <td><span class="status" :class="'status-' + a.status">{{ statusLabel(a.status) }}</span></td>
            <td class="muted">{{ (a.updatedAt || '').slice(0, 16).replace('T', ' ') }}</td>
            <td>
              <div class="ops">
                <button v-if="canEdit" class="btn btn-ghost btn-sm" @click="router.push(`/content/edit/${a.id}`)">编辑</button>
                <button v-if="canEdit && (a.status === 'draft' || a.status === 'rejected')" class="btn btn-sm" @click="runAction(a, 'submit')">提交审核</button>
                <template v-if="canReview">
                  <button v-if="a.status === 'pending_review'" class="btn btn-sm" @click="runAction(a, 'approve')">通过并发布</button>
                  <button v-if="a.status === 'pending_review'" class="btn btn-ghost btn-sm" @click="openReject(a)">退回</button>
                  <button v-if="a.status === 'published'" class="btn btn-ghost btn-sm" @click="runAction(a, 'withdraw')">撤回</button>
                </template>
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      <div class="pager">
        <span class="muted">共 {{ total }} 篇 · 第 {{ page }} / {{ totalPages }} 页</span>
        <div style="display:flex; gap:8px;">
          <button class="btn btn-ghost btn-sm" :disabled="page <= 1" @click="load(page - 1)">上一页</button>
          <button class="btn btn-ghost btn-sm" :disabled="page >= totalPages" @click="load(page + 1)">下一页</button>
        </div>
      </div>
    </div>

    <!-- 退回原因弹窗 -->
    <div v-if="rejectTarget" class="modal-mask">
      <div class="modal">
        <h2>退回文章</h2>
        <p class="muted">「{{ rejectTarget.title }}」将退回给编辑，请填写明确原因（必填，会记录到操作审计）。</p>
        <textarea v-model="rejectReason" class="input" rows="4" placeholder="例如：信息源授权备注不清晰，请补充后重新提交" style="margin-top:12px; resize:vertical;"></textarea>
        <div class="modal-actions">
          <button class="btn btn-ghost" @click="rejectTarget = null">取消</button>
          <button class="btn" @click="runAction(rejectTarget, 'reject', rejectReason)">确认退回</button>
        </div>
      </div>
    </div>
  </div>
</template>

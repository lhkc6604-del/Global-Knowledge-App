<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { SectionMeta } from '@gka/shared'
import { api } from '../api/client'
import { auth, PERMISSION_MATRIX } from '../stores/auth'

const sections = ref<SectionMeta[]>([])
const health = ref<{ status: string; dataSource: string; version?: string } | null>(null)
const err = ref('')
const toast = ref('')
const busy = ref(false)
const canManage = computed(() => auth.can('system:manage'))

function flash(msg: string) {
  toast.value = msg
  setTimeout(() => { if (toast.value === msg) toast.value = '' }, 3500)
}

async function load() {
  err.value = ''
  try {
    const [s, h] = await Promise.all([api.adminSections(), api.health()])
    sections.value = s.data
    health.value = h.data
  } catch (e) { err.value = String(e) }
}

onMounted(load)

async function saveSection(s: SectionMeta) {
  busy.value = true
  try {
    await api.updateSection(s)
    flash(`「${s.title}」板块配置已保存`)
    await load()
  } catch (e) { err.value = String(e) } finally { busy.value = false }
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>系统设置</h1>
        <p class="muted" style="margin-top:6px;">四大内容板块配置、角色权限边界与服务端运行状态。板块配置实时同步至 H5 导航。</p>
      </div>
      <span class="badge">数据源：{{ health?.dataSource || '—' }} · v{{ health?.version || '—' }}</span>
    </div>
    <div v-if="toast" class="toast">{{ toast }}</div>
    <div v-if="err" class="alert">{{ err }}</div>

    <div class="card" style="margin-bottom:16px;">
      <h2>四大内容板块</h2>
      <p class="muted" style="margin-bottom:12px;">四大板块为产品基线固定结构，此处管理其展示标题、副标题与排序，不新增或删除板块。</p>
      <div v-for="s in sections" :key="s.key" class="edit-item">
        <div class="field-row">
          <div class="field">
            <label>板块标识</label>
            <input :value="s.key" class="input" disabled />
          </div>
          <div class="field">
            <label>展示标题</label>
            <input v-model="s.title" class="input" :disabled="!canManage" />
          </div>
          <div class="field">
            <label>排序</label>
            <input v-model.number="s.order" type="number" class="input" :disabled="!canManage" />
          </div>
        </div>
        <div class="field">
          <label>副标题</label>
          <input v-model="s.subtitle" class="input" :disabled="!canManage" />
        </div>
        <button class="btn btn-sm" :disabled="!canManage || busy" @click="saveSection(s)">保存该板块</button>
      </div>
    </div>

    <div class="card" style="margin-bottom:16px;">
      <h2>角色权限矩阵（模拟鉴权）</h2>
      <table>
        <thead><tr><th>角色</th><th>权限</th></tr></thead>
        <tbody>
          <tr v-for="(perms, role) in PERMISSION_MATRIX" :key="role">
            <td>{{ role }}</td><td>{{ perms.join(' · ') }}</td>
          </tr>
        </tbody>
      </table>
      <p class="muted" style="margin-top:14px;">正式权限策略属于产品拍板范围；此处为低风险骨架默认方案。</p>
    </div>

    <div class="card">
      <h2>服务端运行状态</h2>
      <div class="voice-status">
        <div>服务状态：<strong>{{ health?.status || '—' }}</strong></div>
        <div>数据源：<strong>{{ health?.dataSource || '—' }}</strong>（{{ health?.dataSource === 'real' ? '本地 SQLite 持久化' : '内存模拟' }}）</div>
        <div>服务版本：<strong>{{ health?.version || '—' }}</strong></div>
        <div>统一 API：<code>/api</code>（H5 与后台共用）</div>
      </div>
    </div>
  </div>
</template>

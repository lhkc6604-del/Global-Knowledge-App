<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { MOCK_SECTIONS, type Article, type DisplayMode } from '@gka/shared'
import { api } from '../api/client'

const router = useRouter()
const items = ref<Article[]>([])
const err = ref('')
const filterMode = ref<DisplayMode | ''>('')

onMounted(async () => {
  try {
    const r = await api.articles({ page: 1, pageSize: 100, sort: 'updated' })
    items.value = r.data.items
  } catch (e) { err.value = String(e) }
})

const sectionName = (key: string) => MOCK_SECTIONS.find((s) => s.key === key)?.title || key
const visible = () => filterMode.value ? items.value.filter((a) => a.displayMode === filterMode.value) : items.value
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>内容编辑器</h1>
        <p class="muted" style="margin-top:6px;">普通图文与动态图文使用独立编辑器；两者展示形式互斥，均支持全文章 AI 语音朗读与最终用户端预览。</p>
      </div>
      <div style="display:flex; gap:8px;">
        <button class="btn" @click="router.push('/content/new')">+ 普通图文编辑器</button>
        <button class="btn btn-ghost" @click="router.push('/content/new-dynamic')">+ 动态图文编辑器</button>
      </div>
    </div>
    <div v-if="err" class="alert">{{ err }}</div>

    <div class="grid" style="margin-bottom:18px;">
      <div class="card">
        <h2>普通图文</h2>
        <p class="muted">结构化正文块（段落 / 标题 / 图片 / 重点卡片 / 引用 / 数据 / 信息图表图片），对应 H5 完整文章阅读页。</p>
        <button class="btn" style="margin-top:12px;" @click="router.push('/content/new')">新建普通图文 →</button>
      </div>
      <div class="card">
        <h2>动态图文</h2>
        <p class="muted">逐句文字动画、图片与段落关联、自动阅读时间、可选背景音乐（须授权），对应 H5 动态展示页匀速自然滚动。</p>
        <button class="btn btn-ghost" style="margin-top:12px;" @click="router.push('/content/new-dynamic')">新建动态图文 →</button>
      </div>
    </div>

    <div class="card">
      <div class="page-head" style="margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--gka-border);">
        <h2>继续编辑现有文章</h2>
        <select v-model="filterMode" class="input" style="width:auto;" aria-label="按展示形式筛选">
          <option value="">全部形式</option>
          <option value="standard_article">普通图文</option>
          <option value="dynamic_article">动态图文</option>
        </select>
      </div>
      <table>
        <thead><tr><th>标题</th><th>板块</th><th>展示形式</th><th>状态</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="a in visible()" :key="a.id">
            <td style="font-weight:600;">{{ a.title }}</td>
            <td>{{ sectionName(a.section) }}</td>
            <td>{{ a.displayMode === 'dynamic_article' ? '动态图文' : '普通图文' }}</td>
            <td><span class="status" :class="'status-' + a.status">{{ a.status }}</span></td>
            <td><button class="btn btn-ghost btn-sm" @click="router.push(`/content/edit/${a.id}`)">打开编辑器</button></td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

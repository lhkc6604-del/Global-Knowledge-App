<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { Article, MediaAsset, MediaKind } from '@gka/shared'
import { api } from '../api/client'

const articles = ref<Article[]>([])
const media = ref<MediaAsset[]>([])
const articleId = ref('')
const kind = ref<MediaKind>('image')
const alt = ref('')
const caption = ref('')
const sourceNote = ref('')
const err = ref('')
const toast = ref('')
const busy = ref(false)

function flash(msg: string) {
  toast.value = msg
  setTimeout(() => { if (toast.value === msg) toast.value = '' }, 3500)
}

async function load() {
  err.value = ''
  try {
    const [a, m] = await Promise.all([
      api.articles({ page: 1, pageSize: 100, sort: 'updated' }),
      api.media(),
    ])
    articles.value = a.data.items
    media.value = m.data
    if (!articleId.value && articles.value.length) articleId.value = articles.value[0].id
  } catch (e) { err.value = String(e) }
}

onMounted(load)

const filtered = computed(() => media.value.filter((m) => !articleId.value || m.articleId === articleId.value))
const articleTitle = (id: string) => articles.value.find((a) => a.id === id)?.title || id

function readFile(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '')
    reader.onerror = () => reject(new Error('读取文件失败'))
    reader.readAsDataURL(file)
  })
}

async function onFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  const file = input.files?.[0]
  if (!file) return
  if (!articleId.value) { err.value = '请先选择关联文章'; return }
  const maxBytes = kind.value === 'audio' ? 20 * 1024 * 1024 : 8 * 1024 * 1024
  if (file.size > maxBytes) { err.value = `文件不得超过 ${Math.round(maxBytes / 1024 / 1024)}MB`; return }
  if (kind.value === 'audio' && !sourceNote.value.trim()) { err.value = '上传音频须填写来源与授权说明'; return }
  busy.value = true
  err.value = ''
  try {
    const dataBase64 = await readFile(file)
    const asset = (await api.uploadMedia({
      articleId: articleId.value,
      kind: kind.value,
      filename: file.name,
      mimeType: file.type || (kind.value === 'audio' ? 'audio/mpeg' : 'image/png'),
      dataBase64,
      alt: alt.value.trim() || undefined,
      caption: caption.value.trim() || undefined,
      sourceNote: sourceNote.value.trim() || undefined,
    })).data
    const kindLabel = kind.value === 'chart' ? '信息图表图片' : kind.value === 'audio' ? '授权音频' : '图片'
    flash(`已上传${kindLabel}：${asset.filename}（按文章单独归档）`)
    alt.value = ''; caption.value = ''; sourceNote.value = ''
    input.value = ''
    await load()
  } catch (e) { err.value = String(e) } finally { busy.value = false }
}

async function remove(asset: MediaAsset) {
  if (!window.confirm(`确认删除「${asset.filename}」？`)) return
  try {
    await api.deleteMedia(asset.id)
    flash('已删除媒体资源')
    await load()
  } catch (e) { err.value = String(e) }
}

function copyUrl(asset: MediaAsset) {
  const url = `${location.origin}${asset.url}`
  navigator.clipboard?.writeText(url).then(() => flash('图片地址已复制，可粘贴到文章正文或图表块')).catch(() => flash(url))
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>图片与图表</h1>
        <p class="muted" style="margin-top:6px;">图片按文章单独上传；信息图表采用上传图表图片的方式，须填写数据来源说明。资源与文章共用同一数据库，H5 可直接读取。</p>
      </div>
      <span class="badge">共 {{ media.length }} 个资源</span>
    </div>
    <div v-if="toast" class="toast">{{ toast }}</div>
    <div v-if="err" class="alert">{{ err }}</div>

    <div class="card" style="margin-bottom:16px;">
      <h2>上传图片 / 图表图片 / 授权音频</h2>
      <div class="field-row">
        <div class="field">
          <label>关联文章 <em>*</em></label>
          <select v-model="articleId" class="input">
            <option v-for="a in articles" :key="a.id" :value="a.id">{{ a.title }}</option>
          </select>
        </div>
        <div class="field">
          <label>资源类型</label>
          <select v-model="kind" class="input">
            <option value="image">文章图片</option>
            <option value="chart">信息图表图片</option>
            <option value="audio">授权音频（背景音乐 / 朗读）</option>
          </select>
        </div>
        <div class="field">
          <label>图片替代文字 alt（无障碍 / 朗读）</label>
          <input v-model="alt" class="input" placeholder="例如：2024 年各板块阅读量对比" />
        </div>
      </div>
      <div class="field-row">
        <div class="field">
          <label>图片说明 caption</label>
          <input v-model="caption" class="input" placeholder="可选" />
        </div>
        <div class="field" style="grid-column: span 2;">
          <label>数据来源与授权说明 <em v-if="kind === 'chart' || kind === 'audio'">*（{{ kind === 'chart' ? '图表图片' : '音频' }}必填）</em></label>
          <input v-model="sourceNote" class="input" :placeholder="kind === 'chart' ? '例如：来源 XX 公开年报，口径为……' : kind === 'audio' ? '例如：XX 提供的授权音频，授权范围……' : '可选'" />
        </div>
      </div>
      <label class="btn" style="cursor:pointer;">
        {{ busy ? '上传中…' : (kind === 'chart' ? '选择并上传图表图片' : kind === 'audio' ? '选择并上传授权音频' : '选择并上传文章图片') }}
        <input
          type="file"
          :accept="kind === 'audio' ? 'audio/mpeg,audio/mp3,audio/wav,audio/ogg,audio/mp4,audio/aac,audio/flac' : 'image/png,image/jpeg,image/webp,image/gif,image/svg+xml'"
          :disabled="busy"
          style="display:none;"
          @change="onFileChange"
        />
      </label>
    </div>

    <div class="card">
      <div class="page-head" style="margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--gka-border);">
        <h2>按文章归档的资源</h2>
        <select v-model="articleId" class="input" style="width:auto; max-width:320px;">
          <option value="">全部文章</option>
          <option v-for="a in articles" :key="a.id" :value="a.id">{{ a.title }}</option>
        </select>
      </div>
      <p v-if="!filtered.length" class="muted">该文章暂无上传的图片 / 图表资源。</p>
      <table v-else>
        <thead><tr><th>预览</th><th>文件名</th><th>类型</th><th>所属文章</th><th>来源说明</th><th>操作</th></tr></thead>
        <tbody>
          <tr v-for="m in filtered" :key="m.id">
            <td>
              <audio v-if="m.kind === 'audio'" :src="m.url" controls preload="none" style="max-width:220px; height:34px;" />
              <img v-else :src="m.url" :alt="m.alt || m.filename" style="width:56px; height:40px; object-fit:cover; border-radius:4px; border:1px solid var(--gka-border);" />
            </td>
            <td style="font-weight:600;">{{ m.filename }}<div class="muted">{{ (m.sizeBytes / 1024).toFixed(1) }} KB</div></td>
            <td>{{ m.kind === 'chart' ? '信息图表' : m.kind === 'audio' ? '授权音频' : '文章图片' }}</td>
            <td>{{ articleTitle(m.articleId) }}</td>
            <td class="muted">{{ m.sourceNote || '—' }}</td>
            <td>
              <div class="ops">
                <button class="btn btn-ghost btn-sm" @click="copyUrl(m)">复制地址</button>
                <button class="btn btn-ghost btn-sm" @click="remove(m)">删除</button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

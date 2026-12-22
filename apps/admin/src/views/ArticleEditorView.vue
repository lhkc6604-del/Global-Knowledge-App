<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import {
  MOCK_SECTIONS,
  STATUS_LABELS,
  audioPublishError,
  type ArticleInput,
  type BackgroundAudio,
  type BodyBlock,
  type PreviewSegment,
  type PublishStatus,
  type SectionKey,
} from '@gka/shared'
import { api } from '../api/client'

/** 编辑器专用可变结构，提交前清洗为共享契约的联合类型 */
interface EditableSegment {
  type: 'text' | 'image'
  text: string
  url: string
  alt: string
  caption: string
}
interface EditableBlock {
  type: BodyBlock['type']
  text: string
  level: 2 | 3
  title: string
  url: string
  alt: string
  caption: string
  attribution: string
  items: Array<{ label: string; value: string }>
  note: string
}
interface EditableSource {
  label: string
  url: string
  note: string
}

const route = useRoute()
const router = useRouter()
const id = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const isEdit = computed(() => Boolean(id.value))

const ACCENTS = ['#8c3b2b', '#3d5a4c', '#7a5a2e', '#4c4668']
const BLOCK_TYPE_LABELS: Record<BodyBlock['type'], string> = {
  paragraph: '段落',
  heading: '分段标题',
  image: '图片',
  highlight: '重点信息卡片',
  quote: '引用',
  data: '数据 / 案例',
  source: '来源引用',
}

const title = ref('')
const summary = ref('')
const section = ref<SectionKey>('world')
const tagsText = ref('')
const readMinutes = ref(5)
const cover = ref('')
const accent = ref(ACCENTS[0])
const isFeatured = ref(false)
const isTodayBrief = ref(false)

const segments = ref<EditableSegment[]>([{ type: 'text', text: '', url: '', alt: '', caption: '' }])
const blocks = ref<EditableBlock[]>([emptyBlock('paragraph')])
const sources = ref<EditableSource[]>([])
const sourceName = ref('')
const sourceUrl = ref('')
const copyrightNote = ref('')

const audioEnabled = ref(false)
const audio = ref<BackgroundAudio>({
  url: '', title: '', source: '', license: '', authorized: false,
})

const status = ref<PublishStatus | null>(null)
const rejectReason = ref('')
const loading = ref(false)
const saving = ref(false)
const err = ref('')
const toast = ref('')

function emptyBlock(type: BodyBlock['type']): EditableBlock {
  return { type, text: '', level: 2, title: '', url: '', alt: '', caption: '', attribution: '', items: [{ label: '', value: '' }], note: '' }
}
function emptySegment(type: 'text' | 'image'): EditableSegment {
  return { type, text: '', url: '', alt: '', caption: '' }
}

onMounted(async () => {
  if (!isEdit.value) return
  loading.value = true
  try {
    const r = await api.article(id.value)
    const a = r.data
    status.value = a.status
    rejectReason.value = a.rejectReason || ''
    title.value = a.title
    summary.value = a.summary
    section.value = a.section
    tagsText.value = a.tags.join('、')
    readMinutes.value = a.readMinutes
    cover.value = a.cover || ''
    accent.value = a.accent || ACCENTS[0]
    isFeatured.value = Boolean(a.isFeatured)
    isTodayBrief.value = Boolean(a.isTodayBrief)
    sourceName.value = a.sourceInfo.name
    sourceUrl.value = a.sourceInfo.url
    copyrightNote.value = a.sourceInfo.copyrightNote
    segments.value = a.previewSegments.map((s) => ({
      type: s.type,
      text: s.type === 'text' ? s.text : '',
      url: s.type === 'image' ? s.url : '',
      alt: s.type === 'image' ? (s.alt || '') : '',
      caption: s.type === 'image' ? (s.caption || '') : '',
    }))
    blocks.value = a.bodyBlocks.map((b) => ({
      ...emptyBlock(b.type),
      ...b,
      level: b.type === 'heading' ? (b.level || 2) : 2,
      title: 'title' in b ? (b.title || '') : '',
      url: 'url' in b ? (b.url || '') : '',
      alt: 'alt' in b ? (b.alt || '') : '',
      caption: 'caption' in b ? (b.caption || '') : '',
      attribution: 'attribution' in b ? (b.attribution || '') : '',
      items: b.type === 'data' ? b.items.map((x) => ({ ...x })) : [{ label: '', value: '' }],
      note: b.type === 'data' ? (b.note || '') : '',
    }))
    sources.value = a.sources.map((s) => ({ label: s.label, url: s.url || '', note: s.note || '' }))
    if (a.backgroundAudio) {
      audioEnabled.value = true
      audio.value = { ...a.backgroundAudio }
    }
  } catch (e) {
    err.value = String(e)
  } finally {
    loading.value = false
  }
})

function parseTags(raw: string): string[] {
  return raw.split(/[,，、\s]+/).map((t) => t.trim()).filter(Boolean).slice(0, 12)
}

function toPreviewSegments(): PreviewSegment[] {
  return segments.value.map((s) => s.type === 'text'
    ? { type: 'text' as const, text: s.text.trim() }
    : { type: 'image' as const, url: s.url.trim(), ...(s.alt.trim() ? { alt: s.alt.trim() } : {}), ...(s.caption.trim() ? { caption: s.caption.trim() } : {}) },
  )
}

function toBodyBlocks(): BodyBlock[] {
  return blocks.value.map((b) => {
    switch (b.type) {
      case 'paragraph': return { type: 'paragraph', text: b.text.trim() }
      case 'heading': return { type: 'heading', text: b.text.trim(), level: b.level }
      case 'image': return { type: 'image', url: b.url.trim(), ...(b.alt.trim() ? { alt: b.alt.trim() } : {}), ...(b.caption.trim() ? { caption: b.caption.trim() } : {}) }
      case 'highlight': return { type: 'highlight', ...(b.title.trim() ? { title: b.title.trim() } : {}), text: b.text.trim() }
      case 'quote': return { type: 'quote', text: b.text.trim(), ...(b.attribution.trim() ? { attribution: b.attribution.trim() } : {}) }
      case 'data': return { type: 'data', ...(b.title.trim() ? { title: b.title.trim() } : {}), items: b.items.map((x) => ({ label: x.label.trim(), value: x.value.trim() })).filter((x) => x.label && x.value), ...(b.note.trim() ? { note: b.note.trim() } : {}) }
      case 'source': return { type: 'source', text: b.text.trim(), ...(b.url.trim() ? { url: b.url.trim() } : {}) }
    }
  })
}

function toSources() {
  return sources.value.map((s) => ({
    label: s.label.trim(),
    ...(s.url.trim() ? { url: s.url.trim() } : {}),
    ...(s.note.trim() ? { note: s.note.trim() } : {}),
  })).filter((s) => s.label)
}

async function save(submitAfter = false) {
  err.value = ''
  toast.value = ''
  if (!title.value.trim() || !summary.value.trim()) {
    err.value = '标题与卡片摘要/导读为必填项'
    return
  }
  if (!sourceName.value.trim() || !copyrightNote.value.trim()) {
    err.value = '信息源名称与版权/授权备注为必填项'
    return
  }
  if (!segments.value.some((s) => s.type === 'text' && s.text.trim())) {
    err.value = '动态预览至少需配置 1 段文字'
    return
  }
  if (!blocks.value.some((b) => b.type === 'paragraph' && b.text.trim())) {
    err.value = '完整正文至少需配置 1 个段落块'
    return
  }
  const bgAudio = audioEnabled.value ? {
    url: audio.value.url.trim(),
    title: audio.value.title?.trim() || undefined,
    source: audio.value.source.trim(),
    license: audio.value.license.trim(),
    authorized: audio.value.authorized,
    ...(audio.value.mimeType ? { mimeType: audio.value.mimeType } : {}),
    ...(audio.value.sizeBytes ? { sizeBytes: audio.value.sizeBytes } : {}),
  } : undefined
  if (submitAfter) {
    const audioErr = audioPublishError(bgAudio)
    if (audioErr) {
      err.value = `无法提交审核：${audioErr}`
      return
    }
  }
  const payload: ArticleInput = {
    title: title.value.trim(),
    summary: summary.value.trim(),
    content: '',
    previewSegments: toPreviewSegments(),
    ...(bgAudio ? { backgroundAudio: bgAudio } : {}),
    bodyBlocks: toBodyBlocks(),
    sources: toSources(),
    section: section.value,
    tags: parseTags(tagsText.value),
    readMinutes: readMinutes.value,
    ...(cover.value.trim() ? { cover: cover.value.trim() } : {}),
    sourceInfo: { name: sourceName.value.trim(), url: sourceUrl.value.trim(), copyrightNote: copyrightNote.value.trim() },
    isFeatured: isFeatured.value,
    isTodayBrief: isTodayBrief.value,
    accent: accent.value,
  }
  saving.value = true
  try {
    let articleId = id.value
    if (isEdit.value) {
      await api.update(id.value, payload)
    } else {
      const r = await api.create(payload)
      articleId = r.data.id
    }
    if (submitAfter) {
      await api.action(articleId, 'submit')
      toast.value = '已保存并提交审核'
    } else {
      toast.value = isEdit.value ? '已保存修改' : '已保存为草稿'
    }
    setTimeout(() => router.push('/content'), 600)
  } catch (e) {
    err.value = String(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>{{ isEdit ? '编辑文章' : '新建文章' }}</h1>
        <p class="muted" style="margin-top:6px;">
          按内容体验规范配置：固定卡片摘要 → 动态预览段落（可选音乐） → 完整图文正文与信息来源。仅录入元数据，禁止自动抓取或转载真实文章。
        </p>
      </div>
      <button class="btn btn-ghost" @click="router.push('/content')">← 返回列表</button>
    </div>

    <div v-if="err" class="alert">{{ err }}</div>
    <div v-if="toast" class="toast">{{ toast }}</div>
    <div v-if="loading" class="card muted">加载中…</div>

    <div v-else class="editor">
      <div v-if="isEdit && status" class="card status-line">
        当前状态：<span class="status" :class="'status-' + status">{{ status ? STATUS_LABELS[status] : '' }}</span>
        <span v-if="rejectReason" class="reject-reason">退回原因：{{ rejectReason }}</span>
      </div>

      <!-- 一、固定卡片字段 -->
      <fieldset class="card editor-section">
        <legend>一、固定卡片 / 导读（SPEC A）</legend>
        <div class="field">
          <label>标题 <em>*</em></label>
          <input v-model="title" class="input" maxlength="120" placeholder="【示例】文章标题" />
        </div>
        <div class="field-row">
          <div class="field"><label>所属板块 <em>*</em></label>
            <select v-model="section" class="input">
              <option v-for="s in MOCK_SECTIONS" :key="s.key" :value="s.key">{{ s.title }}</option>
            </select>
          </div>
          <div class="field"><label>阅读时长（分钟）</label><input v-model.number="readMinutes" class="input" type="number" min="1" max="120" /></div>
          <div class="field"><label>标签（逗号/顿号分隔）</label><input v-model="tagsText" class="input" placeholder="示例、全球" /></div>
        </div>
        <div class="field">
          <label>卡片摘要 / 导读 <em>*</em></label>
          <textarea v-model="summary" class="input" rows="3" maxlength="400" placeholder="真实正文节选或摘要，用于固定卡片与文章导读，不写营销口号"></textarea>
        </div>
        <div class="field-row">
          <div class="field"><label>封面 URL（可选）</label><input v-model="cover" class="input" placeholder="留空则使用占位视觉" /></div>
          <div class="field"><label>占位色</label>
            <select v-model="accent" class="input"><option v-for="c in ACCENTS" :key="c" :value="c">{{ c }}</option></select>
          </div>
        </div>
        <div class="flags">
          <label><input v-model="isFeatured" type="checkbox" /> 设为首页精选</label>
          <label><input v-model="isTodayBrief" type="checkbox" /> 加入「今日值得了解」</label>
        </div>
      </fieldset>

      <!-- 二、动态预览段落 -->
      <fieldset class="card editor-section">
        <legend>二、动态展示预览段落（SPEC B）</legend>
        <p class="muted">仅用户点击进入单篇动态页后按段落平滑呈现；卡片列表不会自动滚动或发声。</p>
        <div v-for="(s, i) in segments" :key="i" class="edit-item">
          <div class="edit-item-head">
            <span class="edit-item-label">第 {{ i + 1 }} 段 · {{ s.type === 'text' ? '文字' : '图片' }}</span>
            <button class="btn btn-ghost btn-sm" @click="segments.splice(i, 1)">删除</button>
          </div>
          <template v-if="s.type === 'text'">
            <textarea v-model="s.text" class="input" rows="2" maxlength="600" placeholder="单段预览文字（建议 1~3 句，节奏可读）"></textarea>
          </template>
          <template v-else>
            <input v-model="s.url" class="input" placeholder="图片 URL（http/https 或站内路径）" />
            <div class="field-row" style="margin-top:6px;">
              <input v-model="s.alt" class="input" placeholder="替代文本 alt" />
              <input v-model="s.caption" class="input" placeholder="图注（可选）" />
            </div>
          </template>
        </div>
        <div class="add-row">
          <button class="btn btn-ghost btn-sm" @click="segments.push(emptySegment('text'))">+ 文字段</button>
          <button class="btn btn-ghost btn-sm" @click="segments.push(emptySegment('image'))">+ 图片段</button>
        </div>
      </fieldset>

      <!-- 三、可选背景音乐 -->
      <fieldset class="card editor-section">
        <legend>三、背景音乐（可选，SPEC B / 授权门禁）</legend>
        <label class="toggle-line"><input v-model="audioEnabled" type="checkbox" /> 为此内容配置背景音乐</label>
        <div v-if="audioEnabled" class="audio-fields">
          <div class="field-row">
            <div class="field"><label>音频 URL <em>*</em></label><input v-model="audio.url" class="input" placeholder="https://... 或 /static/..." /></div>
            <div class="field"><label>音乐名称</label><input v-model="audio.title" class="input" placeholder="可选" /></div>
          </div>
          <div class="field-row">
            <div class="field"><label>来源说明 <em>*</em></label><input v-model="audio.source" class="input" placeholder="音频来源" /></div>
            <div class="field"><label>授权状态 / 许可 <em>*</em></label><input v-model="audio.license" class="input" placeholder="如 CC0 / 自有版权 / 已获授权" /></div>
          </div>
          <div class="field-row">
            <div class="field"><label>格式（可选）</label><input v-model="audio.mimeType" class="input" placeholder="audio/mpeg" /></div>
            <div class="field"><label>大小（字节，可选，≤20MB）</label><input v-model.number="audio.sizeBytes" class="input" type="number" min="1" /></div>
          </div>
          <label class="toggle-line"><input v-model="audio.authorized" type="checkbox" /> 已确认拥有合法授权 / 来源记录</label>
          <p v-if="audioPublishError(audio)" class="audio-warn">⚠ {{ audioPublishError(audio) }} —— 未授权音频不得发布</p>
          <p v-else class="muted">音频授权信息完整，可随审核发布；音乐开关与自动播放降级由前端按平台能力处理。</p>
        </div>
      </fieldset>

      <!-- 四、完整正文结构化内容块 -->
      <fieldset class="card editor-section">
        <legend>四、完整文章正文（SPEC C）</legend>
        <p class="muted">按顺序排列内容块，支持段落、标题、图片、重点卡片、引用、数据/案例与来源引用。</p>
        <div v-for="(b, i) in blocks" :key="i" class="edit-item">
          <div class="edit-item-head">
            <span class="edit-item-label">块 {{ i + 1 }}</span>
            <select v-model="b.type" class="input" style="width:auto; min-width:140px;">
              <option v-for="(label, key) in BLOCK_TYPE_LABELS" :key="key" :value="key">{{ label }}</option>
            </select>
            <button class="btn btn-ghost btn-sm" @click="blocks.splice(i, 1)">删除</button>
          </div>
          <template v-if="b.type === 'paragraph' || b.type === 'heading' || b.type === 'quote'">
            <select v-if="b.type === 'heading'" v-model.number="b.level" class="input" style="margin-bottom:6px;">
              <option :value="2">二级标题</option><option :value="3">三级标题</option>
            </select>
            <textarea v-model="b.text" class="input" :rows="b.type === 'paragraph' ? 3 : 2" :placeholder="b.type === 'quote' ? '引用内容' : '正文内容'"></textarea>
            <input v-if="b.type === 'quote'" v-model="b.attribution" class="input" style="margin-top:6px;" placeholder="引用出处（可选）" />
          </template>
          <template v-else-if="b.type === 'image'">
            <input v-model="b.url" class="input" placeholder="图片 URL" />
            <div class="field-row" style="margin-top:6px;">
              <input v-model="b.alt" class="input" placeholder="替代文本 alt" />
              <input v-model="b.caption" class="input" placeholder="图注" />
            </div>
          </template>
          <template v-else-if="b.type === 'highlight'">
            <input v-model="b.title" class="input" placeholder="重点标题（可选）" />
            <textarea v-model="b.text" class="input" rows="2" style="margin-top:6px;" placeholder="重点观点 / 信息卡片内容"></textarea>
          </template>
          <template v-else-if="b.type === 'data'">
            <input v-model="b.title" class="input" placeholder="数据/案例标题（可选）" />
            <div v-for="(item, j) in b.items" :key="j" class="field-row" style="margin-top:6px;">
              <input v-model="item.label" class="input" placeholder="指标名称" />
              <input v-model="item.value" class="input" placeholder="数值 / 说明" />
              <button class="btn btn-ghost btn-sm" @click="b.items.splice(j, 1)">×</button>
            </div>
            <div class="add-row"><button class="btn btn-ghost btn-sm" @click="b.items.push({ label: '', value: '' })">+ 数据行</button></div>
            <input v-model="b.note" class="input" style="margin-top:6px;" placeholder="注释（可选，如「非真实统计」）" />
          </template>
          <template v-else-if="b.type === 'source'">
            <input v-model="b.text" class="input" placeholder="来源引用文字" />
            <input v-model="b.url" class="input" style="margin-top:6px;" placeholder="来源 URL（可选）" />
          </template>
        </div>
        <div class="add-row">
          <button v-for="(label, key) in BLOCK_TYPE_LABELS" :key="key" class="btn btn-ghost btn-sm" @click="blocks.push(emptyBlock(key))">+ {{ label }}</button>
        </div>
      </fieldset>

      <!-- 五、信息来源与参考资料 -->
      <fieldset class="card editor-section">
        <legend>五、信息来源与参考资料（SPEC C）</legend>
        <div v-for="(s, i) in sources" :key="i" class="edit-item">
          <div class="edit-item-head"><span class="edit-item-label">来源 {{ i + 1 }}</span><button class="btn btn-ghost btn-sm" @click="sources.splice(i, 1)">删除</button></div>
          <input v-model="s.label" class="input" placeholder="资料名称" />
          <input v-model="s.url" class="input" style="margin-top:6px;" placeholder="链接（可选，http/https）" />
          <input v-model="s.note" class="input" style="margin-top:6px;" placeholder="备注 / 事实核验说明（可选）" />
        </div>
        <div class="add-row"><button class="btn btn-ghost btn-sm" @click="sources.push({ label: '', url: '', note: '' })">+ 参考资料</button></div>
      </fieldset>

      <!-- 六、信息源元数据 -->
      <fieldset class="card editor-section">
        <legend>六、信息源元数据（仅录入，禁止抓取/转载）</legend>
        <div class="field"><label>来源名称 <em>*</em></label><input v-model="sourceName" class="input" maxlength="100" placeholder="如：模拟数据源" /></div>
        <div class="field"><label>来源 URL（可选）</label><input v-model="sourceUrl" class="input" placeholder="https://example.invalid/..." /></div>
        <div class="field"><label>版权 / 授权备注 <em>*</em></label><input v-model="copyrightNote" class="input" maxlength="300" placeholder="【示例】占位信息源，无真实授权内容" /></div>
      </fieldset>

      <div class="editor-actions">
        <button class="btn btn-ghost" :disabled="saving" @click="save(false)">保存草稿</button>
        <button class="btn" :disabled="saving" @click="save(true)">保存并提交审核</button>
      </div>
    </div>
  </div>
</template>

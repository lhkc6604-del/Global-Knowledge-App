<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { MOCK_SECTIONS, STATUS_LABELS, type ArticleInput, type PublishStatus, type SectionKey } from '@gka/shared'
import { api } from '../api/client'

const route = useRoute()
const router = useRouter()
const id = computed(() => typeof route.params.id === 'string' ? route.params.id : '')
const isEdit = computed(() => Boolean(id.value))

const ACCENTS = ['#8c3b2b', '#3d5a4c', '#7a5a2e', '#4c4668']
const form = ref<ArticleInput>({
  title: '',
  summary: '',
  content: '',
  section: 'world',
  tags: [],
  readMinutes: 5,
  cover: '',
  author: '演示编辑部',
  sourceInfo: { name: '', url: '', copyrightNote: '' },
  isFeatured: false,
  isTodayBrief: false,
  accent: ACCENTS[0],
})
const tagsText = ref('')
const status = ref<PublishStatus | null>(null)
const rejectReason = ref('')
const loading = ref(false)
const saving = ref(false)
const err = ref('')
const toast = ref('')

onMounted(async () => {
  if (!isEdit.value) return
  loading.value = true
  try {
    const r = await api.article(id.value)
    const a = r.data
    status.value = a.status
    rejectReason.value = a.rejectReason || ''
    form.value = {
      title: a.title,
      summary: a.summary,
      content: a.content,
      section: a.section,
      tags: [...a.tags],
      readMinutes: a.readMinutes,
      cover: a.cover || '',
      author: a.author,
      sourceInfo: { ...a.sourceInfo },
      isFeatured: Boolean(a.isFeatured),
      isTodayBrief: Boolean(a.isTodayBrief),
      accent: a.accent,
    }
    tagsText.value = a.tags.join('、')
  } catch (e) {
    err.value = String(e)
  } finally {
    loading.value = false
  }
})

function parseTags(raw: string): string[] {
  return raw.split(/[,，、\s]+/).map((t) => t.trim()).filter(Boolean).slice(0, 12)
}

async function save(submitAfter = false) {
  err.value = ''
  if (!form.value.title.trim() || !form.value.summary.trim() || !form.value.content.trim()) {
    err.value = '标题、摘要、正文均为必填项'
    return
  }
  if (!form.value.sourceInfo.name.trim() || !form.value.sourceInfo.copyrightNote.trim()) {
    err.value = '信息源名称与版权/授权备注为必填项'
    return
  }
  saving.value = true
  try {
    const payload: ArticleInput = {
      ...form.value,
      tags: parseTags(tagsText.value),
      section: form.value.section as SectionKey,
    }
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
          仅录入信息源元数据，禁止自动抓取或转载真实文章。保存后为草稿，需提交审核并由管理员发布。
        </p>
      </div>
      <button class="btn btn-ghost" @click="router.push('/content')">← 返回列表</button>
    </div>

    <div v-if="err" class="alert">{{ err }}</div>
    <div v-if="toast" class="toast">{{ toast }}</div>
    <div v-if="loading" class="card muted">加载中…</div>

    <div v-else class="card editor">
      <div v-if="isEdit && status" class="status-line">
        当前状态：<span class="status" :class="'status-' + status">{{ status ? STATUS_LABELS[status] : '' }}</span>
        <span v-if="rejectReason" class="reject-reason">退回原因：{{ rejectReason }}</span>
      </div>

      <div class="field">
        <label>标题 <em>*</em></label>
        <input v-model="form.title" class="input" maxlength="120" placeholder="【示例】文章标题" />
      </div>

      <div class="field-row">
        <div class="field">
          <label>所属板块 <em>*</em></label>
          <select v-model="form.section" class="input">
            <option v-for="s in MOCK_SECTIONS" :key="s.key" :value="s.key">{{ s.title }}</option>
          </select>
        </div>
        <div class="field">
          <label>阅读时长（分钟）</label>
          <input v-model.number="form.readMinutes" class="input" type="number" min="1" max="120" />
        </div>
        <div class="field">
          <label>标签（用逗号或顿号分隔）</label>
          <input v-model="tagsText" class="input" placeholder="示例、全球" />
        </div>
      </div>

      <div class="field">
        <label>摘要 <em>*</em></label>
        <textarea v-model="form.summary" class="input" rows="2" maxlength="400" placeholder="用于列表与精选卡片的简短摘要"></textarea>
      </div>

      <div class="field">
        <label>正文 <em>*</em></label>
        <textarea v-model="form.content" class="input" rows="9" placeholder="正文内容（当前仅使用显式标注的模拟内容）"></textarea>
      </div>

      <div class="field-row">
        <div class="field">
          <label>封面 URL（可选）</label>
          <input v-model="form.cover" class="input" placeholder="留空则使用占位色" />
        </div>
        <div class="field">
          <label>作者 / 来源说明 <em>*</em></label>
          <input v-model="form.author" class="input" maxlength="80" />
        </div>
        <div class="field">
          <label>占位色</label>
          <select v-model="form.accent" class="input">
            <option v-for="c in ACCENTS" :key="c" :value="c">{{ c }}</option>
          </select>
        </div>
      </div>

      <fieldset class="source-box">
        <legend>信息源字段（仅元数据录入，禁止自动抓取/转载）</legend>
        <div class="field">
          <label>来源名称 <em>*</em></label>
          <input v-model="form.sourceInfo.name" class="input" maxlength="100" placeholder="如：模拟数据源" />
        </div>
        <div class="field">
          <label>来源 URL（可选，需 http/https）</label>
          <input v-model="form.sourceInfo.url" class="input" placeholder="https://example.invalid/..." />
        </div>
        <div class="field">
          <label>版权 / 授权备注 <em>*</em></label>
          <input v-model="form.sourceInfo.copyrightNote" class="input" maxlength="300" placeholder="【示例】占位信息源，无真实授权内容" />
        </div>
      </fieldset>

      <div class="flags">
        <label><input v-model="form.isFeatured" type="checkbox" /> 设为首页精选</label>
        <label><input v-model="form.isTodayBrief" type="checkbox" /> 加入「今日值得了解」</label>
      </div>

      <div class="editor-actions">
        <button class="btn btn-ghost" :disabled="saving" @click="save(false)">保存草稿</button>
        <button class="btn" :disabled="saving" @click="save(true)">保存并提交审核</button>
      </div>
    </div>
  </div>
</template>

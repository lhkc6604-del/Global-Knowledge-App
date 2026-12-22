<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { Article, VoiceCacheEntry, VoiceQualityReport, VoiceSettings } from '@gka/shared'
import { api, type AudioCapabilities, type VoiceRecommendation } from '../api/client'
import { auth } from '../stores/auth'

const settings = ref<VoiceSettings | null>(null)
const cache = ref<VoiceCacheEntry[]>([])
const articles = ref<Article[]>([])
const quality = ref<VoiceQualityReport | null>(null)
const capabilities = ref<AudioCapabilities | null>(null)
const recommendation = ref<VoiceRecommendation | null>(null)
const selectedId = ref('')
const err = ref('')
const toast = ref('')
const busy = ref(false)
const recBusy = ref(false)
const canManage = computed(() => auth.can('system:manage'))

const VOICE_OPTIONS = [
  { id: 'placeholder-neutral', label: '占位 · 中立女声（默认）' },
  { id: 'placeholder-calm', label: '占位 · 沉稳男声' },
  { id: 'placeholder-warm', label: '占位 · 温和女声' },
]

function flash(msg: string) {
  toast.value = msg
  setTimeout(() => { if (toast.value === msg) toast.value = '' }, 3500)
}

async function load() {
  err.value = ''
  try {
    const [s, c, a, cap] = await Promise.all([
      api.voiceSettings(),
      api.voiceCache(),
      api.articles({ page: 1, pageSize: 100, sort: 'updated' }),
      api.audioCapabilities(),
    ])
    settings.value = s.data
    cache.value = c.data
    articles.value = a.data.items
    capabilities.value = cap.data
    if (!selectedId.value && articles.value.length) selectedId.value = articles.value[0].id
  } catch (e) { err.value = String(e) }
}

async function recommend() {
  if (!selectedId.value) return
  recBusy.value = true
  err.value = ''
  try {
    const r = await api.voiceRecommend(selectedId.value)
    recommendation.value = r.data
    flash(`已由 DeepSeek（${r.data.model}）分析并给出 3 个候选声音（文本建议）`)
  } catch (e) { err.value = String(e) } finally { recBusy.value = false }
}

onMounted(load)

async function saveSettings() {
  if (!settings.value) return
  busy.value = true
  try {
    settings.value = (await api.saveVoiceSettings(settings.value)).data
    flash('音色配置已保存（占位 TTS 下仅保存参数，不产生真实音频）')
  } catch (e) { err.value = String(e) } finally { busy.value = false }
}

async function generate(id: string) {
  busy.value = true
  try {
    await api.voiceGenerate(id)
    flash('语音已按当前正文版本生成并完成版本校验')
    await load()
    if (selectedId.value === id) await checkQuality()
  } catch (e) { err.value = String(e) } finally { busy.value = false }
}

async function checkQuality() {
  if (!selectedId.value) return
  try { quality.value = (await api.voiceQuality(selectedId.value)).data }
  catch (e) { err.value = String(e) }
}

async function clearCache(id?: string) {
  if (!window.confirm(id ? `确认清理「${cache.value.find((c) => c.articleId === id)?.title || id}」的语音缓存？` : '确认清空全部语音缓存？清理后须重新生成才可发布。')) return
  try {
    const r = await api.clearVoiceCache(id)
    flash(`已清理 ${r.data.cleared} 条语音缓存`)
    await load()
    quality.value = null
  } catch (e) { err.value = String(e) }
}

const selectedArticle = computed(() => articles.value.find((a) => a.id === selectedId.value))
</script>

<template>
  <div>
    <div class="page-head">
      <div>
        <h1>AI语音管理</h1>
        <p class="muted" style="margin-top:6px;">音色配置、按正文版本生成、试听朗读分段、质量检测与缓存管理。当前为占位 TTS 适配层，接入真实服务时无需改动上层规则。</p>
      </div>
      <span class="badge">就绪 {{ cache.filter((c) => c.status === 'ready').length }} / {{ cache.length }}</span>
    </div>
    <div v-if="toast" class="toast">{{ toast }}</div>
    <div v-if="err" class="alert">{{ err }}</div>

    <!-- 音频系统能力状态：如实披露真实 TTS / DeepSeek / 授权背景音乐 -->
    <div v-if="capabilities" class="card" style="margin-bottom:16px; padding:12px 14px;">
      <div style="display:flex; flex-wrap:wrap; gap:10px; align-items:center; font-size:12px;">
        <span class="badge" :style="{ background: capabilities.realTtsConfigured ? '#e6f4ea' : '#fdf0ec', color: capabilities.realTtsConfigured ? '#2f6b4b' : '#b8452e' }">
          真实云 TTS：{{ capabilities.realTtsConfigured ? '已接入 ' + capabilities.realTtsProvider : '未配置（文章朗读仍为占位）' }}
        </span>
        <span class="badge" :style="{ background: capabilities.deepseekConfigured ? '#e6f4ea' : '#fdf0ec', color: capabilities.deepseekConfigured ? '#2f6b4b' : '#b8452e' }">
          DeepSeek 文本分析：{{ capabilities.deepseekConfigured ? '已接入 ' + capabilities.deepseekModel : '未配置' }}
        </span>
        <span class="badge" style="background:#e6f4ea; color:#2f6b4b;">授权背景音乐：真实可播放</span>
      </div>
      <p class="muted" style="margin-top:8px; font-size:11px;">{{ capabilities.note }}</p>
      <audio :src="capabilities.licensedBgmUrl" controls preload="none" style="margin-top:8px; max-width:280px; height:34px;" />
    </div>

    <div class="grid-2">
      <!-- 音色配置 -->
      <div class="card">
        <h2>音色配置</h2>
        <div v-if="settings" class="field">
          <label>音色（占位标识）</label>
          <select v-model="settings.voiceId" class="input" :disabled="!canManage">
            <option v-for="o in VOICE_OPTIONS" :key="o.id" :value="o.id">{{ o.label }}</option>
          </select>
        </div>
        <div v-if="settings" class="field-row">
          <div class="field">
            <label>语速 {{ settings.rate.toFixed(1) }}x</label>
            <input v-model.number="settings.rate" type="range" min="0.5" max="2" step="0.1" class="input" :disabled="!canManage" />
          </div>
          <div class="field">
            <label>音调 {{ settings.pitch.toFixed(1) }}</label>
            <input v-model.number="settings.pitch" type="range" min="-1" max="1" step="0.1" class="input" :disabled="!canManage" />
          </div>
          <div class="field">
            <label>音量 {{ settings.volume.toFixed(1) }}</label>
            <input v-model.number="settings.volume" type="range" min="0" max="1" step="0.1" class="input" :disabled="!canManage" />
          </div>
        </div>
        <div v-if="settings" class="field">
          <label>输出格式</label>
          <select v-model="settings.format" class="input" :disabled="!canManage">
            <option value="mp3">mp3</option>
            <option value="wav">wav</option>
          </select>
        </div>
        <p v-if="settings?.updatedAt" class="muted">上次更新：{{ settings.updatedAt.slice(0, 19).replace('T', ' ') }} · {{ settings.updatedBy }}</p>
        <button class="btn" :disabled="!canManage || busy" @click="saveSettings">保存音色配置</button>
      </div>

      <!-- 生成 / 试听 / 质量检测 -->
      <div class="card">
        <h2>生成 · 试听 · 质量检测</h2>
        <div class="field">
          <label>选择文章</label>
          <select v-model="selectedId" class="input" @change="quality = null">
            <option v-for="a in articles" :key="a.id" :value="a.id">{{ a.title }}</option>
          </select>
        </div>
        <div class="ops" style="margin-bottom:12px;">
          <button class="btn" :disabled="busy || !selectedId" @click="generate(selectedId)">按最新正文生成语音</button>
          <button class="btn btn-ghost" :disabled="recBusy || !selectedId" @click="recommend">{{ recBusy ? '分析中…' : 'AI 推荐三个候选声音' }}</button>
          <button class="btn btn-ghost" :disabled="!selectedId" @click="checkQuality">质量检测</button>
          <button class="btn btn-ghost" :disabled="!canManage || !selectedId" @click="clearCache(selectedId)">清理该篇缓存</button>
        </div>
        <div v-if="selectedArticle" class="voice-status">
          <div>状态：<strong>{{ selectedArticle.audioReading?.status || 'none' }}</strong></div>
          <div>版本：<strong>v{{ selectedArticle.audioReading?.version || 0 }}</strong></div>
          <div>正文哈希：<code>{{ selectedArticle.contentHash || '—' }}</code></div>
          <div>分段数：<strong>{{ selectedArticle.audioReading?.segments?.length || 0 }}</strong></div>
          <div>真实音频：<strong>{{ quality?.realAudioReady ? '已就绪' : '未就绪（占位 TTS）' }}</strong></div>
        </div>

        <!-- DeepSeek 真实文本分析推荐的三候选声音 -->
        <div v-if="recommendation" style="margin-top:14px; padding-top:12px; border-top:1px solid var(--gka-border);">
          <h2>AI 推荐三个候选声音（DeepSeek 文本分析）</h2>
          <p class="muted" style="font-size:11px; margin:4px 0 8px;">依据：{{ recommendation.basis }} · 仅为文本风格建议，须在接入真实云 TTS 官方授权音色后手动确认并生成</p>
          <div v-for="c in recommendation.candidates" :key="c.rank" class="voice-seg-row" style="display:block; padding:8px 0;">
            <strong>候选 {{ c.rank }} · {{ c.style }}</strong>
            <span class="muted"> · 建议语速 {{ c.suggestedRate }}× · 音色分类 {{ c.timbreTag }}</span>
            <div class="muted">{{ c.pacing }}</div>
            <div>{{ c.reason }}</div>
          </div>
        </div>

        <div v-if="selectedArticle?.audioReading?.segments?.length" class="voice-segments">
          <div class="muted" style="margin-bottom:6px;">朗读分段预览（占位 TTS 仅文本与时间轴；真实音频就绪后可播放）：</div>
          <div v-for="(s, i) in selectedArticle.audioReading.segments" :key="i" class="voice-seg-row">
            <span class="voice-seg-time">{{ (s.startMs / 1000).toFixed(1) }}s - {{ (s.endMs / 1000).toFixed(1) }}s</span>
            <span class="voice-seg-text">{{ s.text }}</span>
          </div>
        </div>
        <div v-if="quality" style="margin-top:14px; padding-top:12px; border-top:1px solid var(--gka-border);">
          <h2>检测结果：{{ quality.passed ? '通过' : '未通过' }}</h2>
          <ul class="log-list">
            <li v-for="c in quality.checks" :key="c.name">
              <span :style="{ color: c.passed ? '#2f6b4b' : 'var(--gka-primary)', fontWeight: 700 }">{{ c.passed ? '✓' : '✗' }}</span>
              {{ c.name }} <span class="muted">— {{ c.detail }}</span>
            </li>
          </ul>
        </div>
      </div>
    </div>

    <!-- 语音缓存管理 -->
    <div class="card" style="margin-top:16px;">
      <div class="page-head" style="margin-bottom:10px; padding-bottom:10px; border-bottom:1px solid var(--gka-border);">
        <h2>语音缓存管理</h2>
        <button class="btn btn-ghost btn-sm" :disabled="!canManage" @click="clearCache()">清空全部缓存</button>
      </div>
      <table>
        <thead><tr><th>文章</th><th>状态</th><th>版本</th><th>分段</th><th>版本一致</th><th>更新时间</th></tr></thead>
        <tbody>
          <tr v-for="c in cache" :key="c.articleId">
            <td style="font-weight:600;">{{ c.title }}</td>
            <td><span class="status" :class="c.status === 'ready' ? 'status-published' : 'status-draft'">{{ c.status }}</span></td>
            <td>v{{ c.version }}</td>
            <td>{{ c.segmentCount }}</td>
            <td>{{ c.consistent ? '一致' : '不一致' }}</td>
            <td class="muted">{{ (c.updatedAt || '').slice(0, 16).replace('T', ' ') || '—' }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

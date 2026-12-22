<script setup lang="ts">
import { ref } from 'vue'
import { MOCK_ARTICLES } from '@gka/shared'

// 收藏/笔记/历史：骨架阶段用本地内存演示交互，非云端持久化
const saved = ref<string[]>([MOCK_ARTICLES[0].id])
const toggle = (id: string) => {
  saved.value = saved.value.includes(id) ? saved.value.filter((x) => x !== id) : [...saved.value, id]
}
</script>

<template>
  <div class="pad">
    <div class="brand-row"><div class="brand">知识库</div><span class="mock-badge">本地演示</span></div>
    <p style="font-size:12px; color:var(--gka-text-muted); margin-top:10px;">收藏 · 笔记 · 阅读历史 · 专题整理（骨架演示）</p>
    <div class="sec-head"><h2>收藏的内容</h2><span class="more">{{ saved.length }} 篇</span></div>
    <div v-for="a in MOCK_ARTICLES" :key="a.id" class="card" style="margin-bottom:10px;">
      <div style="display:flex; gap:10px; align-items:flex-start;">
        <div style="flex:1;">
          <RouterLink :to="`/article/${a.id}`" style="font-size:13px; font-weight:600; line-height:1.45;">{{ a.title }}</RouterLink>
          <div style="font-size:11px; color:var(--gka-text-muted); margin-top:4px;">{{ a.source }} · {{ a.readMinutes }} 分钟</div>
        </div>
        <button class="btn btn-ghost" style="padding:6px 10px; font-size:11px;" @click="toggle(a.id)">
          {{ saved.includes(a.id) ? '已收藏' : '收藏' }}
        </button>
      </div>
    </div>
  </div>
</template>

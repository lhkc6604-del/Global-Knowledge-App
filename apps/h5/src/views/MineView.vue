<script setup lang="ts">
import { useFavorites } from '../favorites'
const { ids, note } = useFavorites()
</script>

<template>
  <div class="pad">
    <div class="masthead compact">
      <div class="masthead-top"><span class="issue">PROFILE · 我的</span><span class="mock-badge">演示态</span></div>
      <div class="brand">我的</div>
    </div>
    <div class="card" style="display:flex; align-items:center; gap:12px; margin-top:16px;">
      <div style="width:48px; height:48px; border-radius:50%; background:var(--gka-primary-soft); color:var(--gka-primary); display:flex; align-items:center; justify-content:center; font-weight:700; font-family:var(--gka-font-serif);">演</div>
      <div>
        <div style="font-size:15px; font-weight:700;">演示用户</div>
        <div class="muted" style="margin-top:3px;">登录/账号体系待产品拍板</div>
      </div>
    </div>
    <div class="card" style="margin-top:14px;">
      <div style="font-size:13px; font-weight:700;">我的收藏：{{ ids.length }} 篇</div>
      <p class="muted" style="margin-top:8px;">{{ note }}</p>
      <RouterLink to="/library" class="btn btn-ghost" style="margin-top:10px;">前往知识库 →</RouterLink>
    </div>
    <div class="card" style="margin-top:14px;">
      <div style="font-size:13px; font-weight:700;">工程阶段说明</div>
      <p class="muted" style="margin-top:8px;">
        当前已完成内容发布闭环（Issue #4）：后台编辑/审核/发布 → H5 阅读/搜索/收藏。视觉暂定 B 艺术编辑风探索版，非最终定稿；真实内容源、版权、隐私与会员权益等尚未拍板，不在本阶段擅自发明。
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { PERMISSION_MATRIX } from '../stores/auth'
</script>

<template>
  <div>
    <h1>系统设置</h1>
    <div class="card" style="margin-top:16px;">
      <h2>角色权限矩阵（骨架方案）</h2>
      <table>
        <thead><tr><th>角色</th><th>权限</th></tr></thead>
        <tbody>
          <tr v-for="(perms, role) in PERMISSION_MATRIX" :key="role">
            <td>{{ role }}</td><td>{{ perms.join(' · ') }}</td>
          </tr>
        </tbody>
      </table>
      <p class="muted" style="margin-top:14px;">权限边界属于产品拍板范围；此处为低风险骨架默认方案，正式权限策略待产品负责人确认。</p>
    </div>
  </div>
</template>

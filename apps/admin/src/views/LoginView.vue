<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { api } from '../api/client'
import { auth } from '../stores/auth'

const router = useRouter()
const username = ref('admin')
const password = ref('change-me')
const error = ref('')
const loading = ref(false)

async function submit() {
  error.value = ''
  loading.value = true
  try {
    const res = await api.login({ username: username.value, password: password.value })
    auth.setSession(res.data.user, res.data.token)
    router.push('/')
  } catch (e) {
    error.value = e instanceof Error ? e.message : '登录失败'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="login-wrap">
    <div class="login-card">
      <h1>管理后台登录</h1>
      <p class="muted" style="margin:8px 0 20px;">模拟鉴权，仅用于骨架验证。演示账号见 .env.example（admin / change-me）。</p>
      <div style="margin-bottom:12px;">
        <label class="muted">账号</label>
        <input v-model="username" class="input" style="margin-top:6px;" />
      </div>
      <div style="margin-bottom:16px;">
        <label class="muted">密码</label>
        <input v-model="password" type="password" class="input" style="margin-top:6px;" />
      </div>
      <p v-if="error" style="color:#e03131; font-size:12px; margin-bottom:12px;">{{ error }}</p>
      <button class="btn" style="width:100%;" :disabled="loading" @click="submit">{{ loading ? '登录中…' : '登录' }}</button>
      <p class="muted" style="margin-top:14px;">权限矩阵：viewer 只读 / editor 内容 / admin 全部</p>
    </div>
  </div>
</template>

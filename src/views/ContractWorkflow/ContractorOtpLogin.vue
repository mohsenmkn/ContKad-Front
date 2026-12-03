<template>
  <main class="otp-page" dir="rtl">
    <section class="otp-card">
      <img src="/images/ghettarabar-logo.png" alt="گهرخدمات" class="brand" />
      <p class="eyebrow">پنل پیمانکاران</p>
      <h1>{{ sent ? 'تأیید شماره همراه' : 'ورود با کد یک‌بارمصرف' }}</h1>
      <p class="description">{{ sent ? `کد پنج‌رقمی ارسال‌شده به ${mobile} را وارد کنید.` : 'برای ورود یا شروع ثبت درخواست همکاری، شماره همراه خود را وارد کنید.' }}</p>

      <form @submit.prevent="sent ? verify() : sendCode()">
        <label for="mobile">شماره همراه</label>
        <input id="mobile" v-model="mobile" inputmode="numeric" autocomplete="tel" maxlength="11" placeholder="09123456789" :disabled="sent" required />
        <template v-if="sent">
          <label for="otp">کد یک‌بارمصرف</label>
          <input id="otp" v-model="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="5" placeholder="کد ۵ رقمی" required />
        </template>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="primary" :disabled="loading">{{ loading ? 'لطفاً صبر کنید…' : sent ? 'ورود به پنل' : 'ارسال کد ورود' }}</button>
      </form>
      <button v-if="sent" class="text-button" type="button" @click="reset">تغییر شماره همراه</button>
      <a class="staff-link" href="/login">ورود کارکنان</a>
    </section>
  </main>
</template>

<script setup>
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useAuthStore } from '@/stores/authold.js'
import { contractWorkflow } from '@/services/contractWorkflow.js'

const router = useRouter()
const auth = useAuthStore()
const mobile = ref('')
const otp = ref('')
const sent = ref(false)
const loading = ref(false)
const error = ref('')

async function sendCode() {
  error.value = ''
  loading.value = true
  try {
    mobile.value = mobile.value.replace(/\D/g, '')
    await contractWorkflow.sendOtp(mobile.value)
    sent.value = true
  } catch (e) {
    error.value = e.response?.data?.message || 'ارسال کد انجام نشد. دوباره تلاش کنید.'
  } finally {
    loading.value = false
  }
}

async function verify() {
  error.value = ''
  loading.value = true
  try {
    const { data } = await contractWorkflow.verifyOtp(mobile.value, otp.value)
    localStorage.setItem('auth_scope', 'contractor')
    auth.setToken(data.token)
    auth.setUser(data.user)
    await router.replace({ name: 'contractor.portal' })
  } catch (e) {
    error.value = e.response?.data?.message || 'کد واردشده معتبر نیست یا منقضی شده است.'
  } finally {
    loading.value = false
  }
}

function reset() {
  sent.value = false
  otp.value = ''
  error.value = ''
}
</script>

<style scoped>
.otp-page { min-height: 100dvh; display: grid; place-items: center; padding: 20px; background: #f1f5f9; color: #0f172a; font-family: 'CustomFont', Tahoma, Arial, sans-serif; }
.otp-card { width: min(100%, 440px); padding: clamp(24px, 7vw, 42px); background: #fff; border-radius: 24px; box-shadow: 0 18px 55px #0f172a14; }
.brand { display: block; width: 132px; height: 58px; object-fit: contain; margin: 0 auto 18px; }
.eyebrow { color: #0b7765; text-align: center; font-weight: 700; margin: 0 0 8px; }
h1 { text-align: center; font-size: 1.5rem; margin: 0; }
.description { text-align: center; color: #64748b; line-height: 1.9; margin: 10px 0 26px; }
form { display: grid; gap: 10px; }
label { font-size: .9rem; font-weight: 700; margin-top: 6px; }
input { width: 100%; min-height: 50px; border: 1px solid #cbd5e1; border-radius: 12px; padding: 0 14px; font: inherit; font-size: 1rem; outline: none; }
input:focus { border-color: #0b7765; box-shadow: 0 0 0 3px #0b77651c; }
.primary { min-height: 52px; margin-top: 10px; border: 0; border-radius: 12px; background: #0b7765; color: #fff; font: inherit; font-weight: 700; cursor: pointer; }
.primary:disabled { opacity: .6; cursor: wait; }
.text-button,.staff-link { display: block; text-align: center; margin: 16px auto 0; border: 0; background: none; color: #0b7765; font: inherit; cursor: pointer; text-decoration: none; }
.staff-link { margin-top: 24px; color: #64748b; font-size: .9rem; }
.error { color: #b42318; line-height: 1.7; margin: 4px 0; }
</style>

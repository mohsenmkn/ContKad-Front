<template>
  <main class="wf-page" dir="rtl">
    <div class="wf-wrap">
      <header class="wf-head">
        <div><small>گردش درخواست همکاری</small><h1>بررسی واحد ترانسپورت</h1></div>
        <div class="wf-head-actions"><button class="wf-btn wf-btn--outline wf-btn--sm" type="button" :disabled="loading" @click="load">{{ loading ? 'در حال دریافت…' : 'به‌روزرسانی' }}</button></div>
      </header>
      <p v-if="error" class="wf-alert wf-alert--error" role="alert">{{ error }}</p>

      <div v-if="auth.can('contractworkflow.sites.manage')" class="employer-contract-link">
        <RouterLink to="/contract-workflow/employer-contracts" class="wf-btn wf-btn--outline wf-btn--sm">مدیریت قراردادهای کارفرمایی</RouterLink>
      </div>

      <div class="wf-layout">
        <!-- صف -->
        <section class="wf-card wf-queue" aria-label="صف درخواست‌ها">
          <div class="wf-queue-head"><h2>در انتظار بررسی</h2><span class="wf-badge">{{ items.length }}</span></div>
          <button v-for="item in items" :key="item.id" type="button" class="wf-queue-item" :class="{ 'is-active': selected?.id === item.id }" :aria-current="selected?.id === item.id" @click="select(item, true)">
            <span class="main"><strong>{{ item.owner_name }}</strong><small>{{ item.vehicle_make }} {{ item.vehicle_model }} · {{ item.vehicle_plate }}</small><small dir="ltr" style="text-align:right">{{ item.contractor?.mobile }}</small></span>
            <span class="arrow" aria-hidden="true">‹</span>
          </button>
          <p v-if="!items.length" class="wf-empty">درخواستی در صف نیست.</p>
        </section>

        <!-- جزئیات -->
        <section v-if="selected" ref="detailEl" class="wf-card detail">
          <h2>پرونده {{ selected.owner_name }}</h2>

          <dl class="wf-facts" style="margin-top:14px">
            <div><dt>کد ملی مالک</dt><dd dir="ltr" class="num">{{ selected.owner_national_code }}</dd></div>
            <div><dt>همراه مالک</dt><dd dir="ltr" class="num">{{ selected.owner_mobile }}</dd></div>
            <div v-if="!selected.is_driver_owner" class="wf-wide"><dt>راننده معرفی‌شده</dt><dd>{{ selected.driver_name }} <span class="num" dir="ltr">· {{ selected.driver_national_code }} · {{ selected.driver_mobile }}</span></dd></div>
            <div class="wf-wide"><dt>نشانی</dt><dd>{{ selected.owner_address || 'ثبت نشده' }}</dd></div>
            <div><dt>خودرو</dt><dd>{{ selected.vehicle_make }} {{ selected.vehicle_model }} · {{ selected.vehicle_type }}</dd></div>
            <div><dt>پلاک</dt><dd dir="ltr" class="num">{{ selected.vehicle_plate }}</dd></div>
            <div><dt>سال ساخت</dt><dd>{{ selected.vehicle_year || '—' }}</dd></div>
            <div><dt>شاسی (VIN)</dt><dd dir="ltr" class="num">{{ selected.vehicle_vin || '—' }}</dd></div>
            <div><dt>بانک و حساب</dt><dd>{{ selected.bank_name }} · <span dir="ltr" class="num">{{ selected.bank_account_number || '—' }}</span></dd></div>
            <div><dt>شبا</dt><dd dir="ltr" class="num">{{ selected.bank_iban }}</dd></div>
            <div class="wf-wide"><dt>بیمه تکمیلی</dt><dd>{{ selected.supplemental_insurance_accepted ? 'پذیرفته' : 'پذیرفته نشده / انتخاب نشده' }}</dd></div>
          </dl>

          <div class="wf-section">
            <h3>مدارک ارسالی <span v-if="docsSummary" class="wf-badge wf-badge--muted">{{ docsSummary }}</span></h3>
            <div class="wf-rows">
              <div v-for="doc in selected.documents" :key="doc.id" class="wf-row">
                <button class="wf-link" type="button" @click="openDocument(doc)">{{ documentLabel(doc.type) }} · {{ doc.original_name }}</button>
                <label class="wf-check"><input v-model="reviews[doc.id].approved" type="checkbox" /> تأیید</label>
                <input v-model.trim="reviews[doc.id].note" class="wf-input" placeholder="توضیح در صورت ایراد" />
              </div>
              <p v-if="!selected.documents?.length" class="wf-hint">مدرکی ارسال نشده است.</p>
            </div>
          </div>

          <div v-if="auth.can('contractworkflow.transport.approve')" class="wf-section">
            <h3>اطلاعات ارجاع به ایمنی</h3>
            <label class="wf-field">قرارداد کارفرمایی و پروژه
              <select v-model="decision.site_id" class="wf-input" @change="onEmployerContractChange">
                <option value="">انتخاب قرارداد کارفرمایی</option>
                <option v-for="contract in employerContracts" :key="contract.id" :value="contract.id">{{ contract.contract_number }} — {{ contract.project_name }} ({{ contract.subject }})</option>
              </select>
            </label>
            <p v-if="vehicleCapacityWarning" class="wf-alert wf-alert--warn" role="status">{{ vehicleCapacityWarning }}</p>
            <div class="wf-grid" style="margin-top:12px">
              <div class="wf-field"><label for="cooperation-start">شروع قرارداد کارفرمایی</label><DatePicker id="cooperation-start" v-model="decision.cooperation_start" format="YYYY-MM-DD" display-format="jYYYY/jMM/jDD" locale="fa" :auto-submit="true" :disabled="!!decision.site_id" /></div>
              <div class="wf-field"><label for="cooperation-end">پایان قرارداد کارفرمایی</label><DatePicker id="cooperation-end" v-model="decision.cooperation_end" format="YYYY-MM-DD" display-format="jYYYY/jMM/jDD" locale="fa" :auto-submit="true" :disabled="!!decision.site_id" /></div>
            </div>
            <label class="wf-field" style="margin-top:12px">یادداشت یا علت برگشت<textarea v-model.trim="decision.note" class="wf-input" rows="2" placeholder="برای برگشت یا رد، علت را حتماً بنویسید."></textarea></label>
            <p class="wf-alert wf-alert--info">با تأیید مدیر ترانسپورت، تصویر امضای اسکن‌شده ثبت‌شده برای حساب ایشان روی پرونده ذخیره می‌شود.</p>
          </div>

          <p v-if="actionError" class="wf-alert wf-alert--error" role="alert">{{ actionError }}</p>
          <div class="wf-actions">
            <template v-if="auth.can('contractworkflow.transport.approve')">
              <button class="wf-btn wf-btn--primary" type="button" :disabled="saving" @click="review('forward')">تأیید و ارجاع به ایمنی</button>
              <button class="wf-btn wf-btn--warn" type="button" :disabled="saving" @click="review('return')">برگشت به پیمانکار</button>
              <button class="wf-btn wf-btn--danger" type="button" :disabled="saving" @click="review('reject')">رد درخواست</button>
            </template>
            <button class="wf-btn wf-btn--secondary" type="button" :disabled="saving" @click="review('review')">ثبت بررسی مدارک</button>
          </div>
        </section>
        <section v-else class="wf-card wf-empty">برای مشاهده جزئیات، یک درخواست را انتخاب کنید.</section>
      </div>
    </div>
  </main>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useAuthStore } from '@/stores/authold.js'
import { contractWorkflow } from '@/services/contractWorkflow.js'
import DatePicker from 'vue3-persian-datetime-picker'
import '@/assets/workflow-ui.css'

const auth = useAuthStore()
const items = ref([])
const employerContracts = ref([])
const selected = ref(null)
const loading = ref(false)
const detailEl = ref(null)
const saving = ref(false)
const error = ref('')
const actionError = ref('')
const reviews = reactive({})
const decision = reactive({ site_id: '', cooperation_start: '', cooperation_end: '', note: '' })
const vehicleCapacityWarning = computed(() => {
  const contract = employerContracts.value.find(item => Number(item.id) === Number(decision.site_id))
  if (!contract || !selected.value) return ''
  const requested = (contract.vehicle_requests || []).find(row => row.vehicle_type === selected.value.vehicle_type)?.quantity || 0
  const allocated = Number(contract.allocated_vehicle_counts?.[selected.value.vehicle_type] || 0)
  const additional = Number(selected.value.site?.id) === Number(contract.id) ? 0 : 1
  const total = allocated + additional
  if (total <= requested) return ''
  return `ظرفیت قراردادی ${vehicleTypeLabel(selected.value.vehicle_type)} ${requested} دستگاه است؛ با این ارجاع تعداد به ${total} می‌رسد. می‌توانید با وجود این هشدار ادامه دهید.`
})
const docsSummary = computed(() => {
  const docs = selected.value?.documents || []
  if (!docs.length) return ''
  const approved = docs.filter(doc => reviews[doc.id]?.approved).length
  return `${approved} از ${docs.length} تأیید شده`
})
const labels = { owner_id: 'مدرک هویتی', vehicle_card: 'کارت خودرو', vehicle_insurance: 'بیمه‌نامه', inspection_certificate: 'معاینه فنی', other: 'مدرک تکمیلی', power_of_attorney: 'تصویر وکالت‌نامه راننده' }

onMounted(load)

function documentLabel(type) { return labels[type] || type }

async function load() {
  loading.value = true
  error.value = ''
  try {
    const [queue, contractData] = await Promise.all([contractWorkflow.transportQueue(), contractWorkflow.employerContracts()])
    items.value = queue.data.data || []
    employerContracts.value = contractData.data.data || []
    if (selected.value) selected.value = items.value.find(item => item.id === selected.value.id) || null
    if (!selected.value && items.value.length) select(items.value[0])
  } catch (e) {
    error.value = e.response?.data?.message || 'دریافت صف ترانسپورت انجام نشد.'
  } finally { loading.value = false }
}

function vehicleTypeLabel(type) {
  return ({ sedan: 'سواری', van: 'ون', truck: 'کامیون', bus: 'اتوبوس', minibus: 'مینی‌بوس', pickup: 'وانت', other: 'سایر' })[type] || type || 'خودرو'
}

function onEmployerContractChange() {
  const contract = employerContracts.value.find(item => Number(item.id) === Number(decision.site_id))
  decision.cooperation_start = contract?.start_date || ''
  decision.cooperation_end = contract?.end_date || ''
}

function select(item, scroll = false) {
  selected.value = item
  for (const key of Object.keys(reviews)) delete reviews[key]
  for (const doc of item.documents || []) reviews[doc.id] = { approved: doc.review_status === 'approved', note: doc.review_note || '' }
  decision.site_id = item.site?.id || ''
  decision.cooperation_start = item.cooperation_start || ''
  decision.cooperation_end = item.cooperation_end || ''
  decision.note = ''
  actionError.value = ''
  if (scroll && window.innerWidth <= 860) nextTick(() => detailEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

async function openDocument(doc) {
  try {
    const { data } = await contractWorkflow.downloadDocument(doc.id)
    const url = URL.createObjectURL(data)
    window.open(url, '_blank', 'noopener')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch (e) { actionError.value = e.response?.data?.message || 'بازکردن مدرک انجام نشد.' }
}

async function review(action) {
  actionError.value = ''
  if (!selected.value) return
  const docs = selected.value.documents.map(doc => ({ id: doc.id, approved: !!reviews[doc.id]?.approved, note: reviews[doc.id]?.note || '' }))
  if (action === 'forward') {
    if (!decision.site_id || !decision.cooperation_start || !decision.cooperation_end) { actionError.value = 'سایت و بازهٔ همکاری را تکمیل کنید.'; return }
    if (docs.some(doc => !doc.approved)) { actionError.value = 'برای ارجاع، همهٔ مدارک باید تأیید شوند.'; return }
  }
  if (['return', 'reject'].includes(action) && !decision.note.trim()) { actionError.value = 'علت برگشت یا رد را بنویسید.'; return }
  if (action === 'reject' && !window.confirm('درخواست رد شود؟ این کار برای پیمانکار نمایش داده می‌شود.')) return

  saving.value = true
  try {
    await contractWorkflow.transportReview(selected.value.id, {
      action,
      documents: docs,
      note: decision.note,
      ...(action === 'forward' ? { site_id: decision.site_id, cooperation_start: decision.cooperation_start, cooperation_end: decision.cooperation_end } : {}),
    })
    selected.value = null
    await load()
  } catch (e) { actionError.value = e.response?.data?.message || Object.values(e.response?.data?.errors || {})[0]?.[0] || 'ثبت بررسی انجام نشد.' }
  finally { saving.value = false }
}
</script>

<style scoped>
.num { font-variant-numeric: tabular-nums; }
.detail h3 { display: flex; align-items: center; gap: 8px; }
.employer-contract-link { display: flex; justify-content: flex-start; margin-bottom: 14px; }
</style>

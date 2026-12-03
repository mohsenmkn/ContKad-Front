<template>
  <main class="wf-page" dir="rtl">
    <div class="wf-wrap">
      <header class="wf-head">
        <div><small>گردش کار قرارداد پیمانکار</small><h1>{{ titles[stage] }}</h1></div>
        <div class="wf-head-actions"><button class="wf-btn wf-btn--outline wf-btn--sm" type="button" :disabled="loading" @click="load">{{ loading ? 'در حال دریافت…' : 'به‌روزرسانی' }}</button></div>
      </header>
      <p v-if="loadError" class="wf-alert wf-alert--error" role="alert">{{ loadError }}</p>

      <div class="wf-layout" :class="{ 'is-legal': stage === 'legal' }">
        <!-- صف -->
        <section class="wf-card wf-queue" aria-label="کارتابل">
          <div class="wf-queue-head"><h2>کارتابل</h2><span class="wf-badge">{{ items.length }}</span></div>
          <button v-for="a in items" :key="a.id" type="button" class="wf-queue-item" :class="{ 'is-active': selected?.id === a.id }" :aria-current="selected?.id === a.id" @click="select(a, true)">
            <span class="main"><strong>{{ a.owner_name }}</strong><small>{{ a.vehicle_make }} {{ a.vehicle_model }} · {{ a.vehicle_plate }}</small></span>
            <span class="arrow" aria-hidden="true">‹</span>
          </button>
          <p v-if="!items.length" class="wf-empty">پرونده‌ای در این مرحله نیست.</p>
        </section>

        <!-- جزئیات -->
        <section v-if="selected" ref="detailEl" class="wf-card detail">
          <h2>{{ selected.owner_name }} <span class="plate" dir="ltr">{{ selected.vehicle_plate }}</span></h2>
          <p class="wf-hint">راننده: {{ driverName }} · سایت: {{ selected.site?.name || '—' }}</p>

          <!-- حقوقی -->
          <template v-if="stage === 'legal'">
            <div class="tabs" role="tablist" aria-label="بخش‌های بررسی حقوقی">
              <button v-for="t in legalTabs" :key="t.key" type="button" role="tab" class="tab" :class="{ active: tab === t.key }" :aria-selected="tab === t.key" @click="tab = t.key">
                {{ t.label }}<span v-if="t.hint" class="wf-badge wf-badge--muted">{{ t.hint }}</span>
              </button>
            </div>

            <div v-show="tab === 'docs'" role="tabpanel">
              <p class="wf-hint">کارت و بیمه‌نامه خودرو را بررسی و تأیید کنید.</p>
              <div class="wf-rows">
                <div v-for="d in legalDocs" :key="d.id" class="wf-row">
                  <button class="wf-link" type="button" @click="downloadDocument(d)">{{ labels[d.type] }}: {{ d.original_name }}</button>
                  <label class="wf-check"><input v-model="docReview[d.id].approved" type="checkbox" /> تأیید شد</label>
                  <input v-model="docReview[d.id].note" class="wf-input" placeholder="توضیح" />
                </div>
                <p v-if="!legalDocs.length" class="wf-empty">مدرکی برای بررسی ثبت نشده است.</p>
              </div>
            </div>

            <div v-show="tab === 'contract'" role="tabpanel">
              <p class="wf-hint">متن نهایی قرارداد را بنویسید یا از Word جای‌گذاری کنید. فونت، اندازه، رنگ، تراز و فهرست از نوار بالای ویرایشگر قابل تغییر است.</p>
              <ContractEditor v-model="form.contract_text" min-height="460px" />
            </div>

            <div v-show="tab === 'guarantee'" role="tabpanel">
              <label class="wf-check"><input v-model="form.guarantee_required" type="checkbox" /> این قرارداد به ضمانت نیاز دارد</label>
              <div v-if="form.guarantee_required" class="wf-grid wf-grid--3" style="margin-top:12px">
                <label class="wf-field">نوع ضمانت<select v-model="form.guarantee_type" class="wf-input"><option value="check">چک</option><option value="promissory_note">سفته</option></select></label>
                <label class="wf-field">مبلغ (ریال)<input v-model.number="form.guarantee_amount" class="wf-input" type="number" min="1" inputmode="numeric" dir="ltr" /></label>
                <label class="wf-field">بابت ضمانت<input v-model="form.guarantee_purpose" class="wf-input" placeholder="حسن انجام کار و …" /></label>
              </div>
              <p v-else class="wf-hint" style="margin-top:8px">ضمانتی برای این قرارداد ثبت نخواهد شد.</p>
            </div>
          </template>

          <!-- مالی -->
          <div v-if="stage === 'finance'" class="wf-section">
            <h3>اطلاعات بانکی ارسالی پیمانکار</h3>
            <dl class="wf-facts">
              <div><dt>بانک</dt><dd>{{ selected.bank_name || '—' }}</dd></div>
              <div><dt>شماره حساب</dt><dd dir="ltr" class="num">{{ selected.bank_account_number || '—' }}</dd></div>
              <div class="wf-wide"><dt>شماره شبا</dt><dd dir="ltr" class="num">{{ selected.bank_iban || '—' }}</dd></div>
            </dl>
            <label class="wf-field" style="margin-top:12px">بانک مورد تأیید برای اصلاح<input v-model="form.required_bank" class="wf-input" placeholder="در صورت برگشت به پیمانکار" /></label>
          </div>

          <!-- منابع انسانی -->
          <div v-if="stage === 'hr'" class="wf-section">
            <h3>اطلاعات فردی</h3>
            <dl class="wf-facts">
              <div><dt>مالک</dt><dd>{{ selected.owner_name }}</dd></div>
              <div><dt>کد ملی مالک</dt><dd dir="ltr" class="num">{{ selected.owner_national_code }}</dd></div>
              <div><dt>راننده</dt><dd>{{ driverName }}</dd></div>
              <div><dt>کد ملی راننده</dt><dd dir="ltr" class="num">{{ selected.is_driver_owner ? selected.owner_national_code : selected.driver_national_code }}</dd></div>
              <div class="wf-wide"><dt>درخواست بیمه تکمیلی</dt><dd>{{ selected.supplemental_insurance_accepted ? 'بله' : 'خیر' }}</dd></div>
            </dl>
            <template v-if="selected.supplemental_insurance_accepted">
              <label class="wf-check" style="margin-top:12px"><input v-model="form.insurance_registered" type="checkbox" /> ثبت در سامانه بیمه تکمیلی انجام شد</label>
              <label class="wf-field">شماره پیگیری (اختیاری)<input v-model="form.insurance_reference" class="wf-input" dir="ltr" /></label>
            </template>
          </div>

          <!-- مدیرعامل -->
          <div v-if="stage === 'ceo'" class="wf-section">
            <h3>متن قرارداد برای امضا</h3>
            <article class="paper" v-html="contractHtml"></article>
            <p v-if="!contractHtml" class="wf-alert wf-alert--warn">متنی برای قرارداد ثبت نشده است.</p>
            <p class="wf-alert wf-alert--info">با ثبت تأیید، امضای اسکن‌شده مدیرعامل به قرارداد افزوده و پرونده نهایی می‌شود.</p>
          </div>

          <div class="wf-section">
            <label class="wf-field">یادداشت<textarea v-model="form.note" class="wf-input" rows="2"></textarea></label>
          </div>

          <p v-if="error" class="wf-alert wf-alert--error" role="alert">{{ error }}</p>
          <div class="wf-actions">
            <button v-if="canApprove" class="wf-btn wf-btn--primary" type="button" :disabled="saving" @click="act('approve')">{{ stage === 'ceo' ? 'امضا و نهایی‌سازی' : 'تأیید و ارجاع' }}</button>
            <button v-if="stage === 'finance' && canApprove" class="wf-btn wf-btn--warn" type="button" :disabled="saving" @click="act('return')">درخواست اصلاح بانکی</button>
            <button class="wf-btn wf-btn--secondary" type="button" :disabled="saving" @click="act('review')">{{ saving ? 'در حال ثبت…' : 'ثبت بررسی' }}</button>
          </div>
        </section>
        <section v-else class="wf-card wf-empty">برای مشاهده جزئیات، پرونده‌ای را انتخاب کنید.</section>
      </div>
    </div>
  </main>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import ContractEditor from '@/components/ContractEditor.vue'
import { contractWorkflow as api } from '@/services/contractWorkflow.js'
import { useAuthStore } from '@/stores/authold.js'
import { sanitizeContractHtml } from '@/utils/contractHtml.js'
import '@/assets/workflow-ui.css'

const route = useRoute()
const stage = route.meta.stage
const auth = useAuthStore()
const canApprove = auth.can(stage === 'ceo' ? 'contractworkflow.ceo.sign' : `contractworkflow.${stage}.approve`)

const titles = { legal: 'واحد حقوقی و قراردادها', finance: 'واحد مالی', hr: 'منابع انسانی', ceo: 'امضای مدیرعامل' }
const labels = { vehicle_card: 'کارت خودرو', vehicle_insurance: 'بیمه‌نامه خودرو' }
const LEGAL_DOC_TYPES = ['vehicle_card', 'vehicle_insurance']

const items = ref([])
const selected = ref(null)
const detailEl = ref(null)
const loading = ref(false)
const saving = ref(false)
const loadError = ref('')
const error = ref('')
const tab = ref('docs')
const docReview = reactive({})
const form = reactive({
  contract_text: '', guarantee_required: false, guarantee_type: 'check', guarantee_amount: null, guarantee_purpose: '',
  required_bank: '', insurance_registered: false, insurance_reference: '', note: '',
})

const driverName = computed(() => (selected.value?.is_driver_owner ? selected.value?.owner_name : selected.value?.driver_name) || '—')
const legalDocs = computed(() => (selected.value?.documents || []).filter(d => LEGAL_DOC_TYPES.includes(d.type)))
const contractHtml = computed(() => sanitizeContractHtml(selected.value?.legal_contract_text || ''))
const legalTabs = computed(() => {
  const approved = legalDocs.value.filter(d => docReview[d.id]?.approved).length
  return [
    { key: 'docs', label: 'مدارک خودرو', hint: legalDocs.value.length ? `${approved}/${legalDocs.value.length}` : '' },
    { key: 'contract', label: 'متن قرارداد', hint: form.contract_text ? '' : 'خالی' },
    { key: 'guarantee', label: 'ضمانت', hint: form.guarantee_required ? 'دارد' : '' },
  ]
})

onMounted(load)

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const { data } = await api.departmentQueue(stage)
    items.value = data.data || []
    if (selected.value) select(items.value.find(x => x.id === selected.value.id) || items.value[0])
    else if (items.value.length) select(items.value[0])
  } catch (e) {
    loadError.value = e.response?.data?.message || 'دریافت کارتابل انجام نشد.'
  } finally {
    loading.value = false
  }
}

function select(a, scroll = false) {
  selected.value = a || null
  if (!a) return
  error.value = ''
  tab.value = 'docs'
  Object.assign(form, {
    contract_text: a.legal_contract_text || '',
    guarantee_required: !!a.legal_guarantee_required,
    guarantee_type: a.legal_guarantee_type || 'check',
    guarantee_amount: a.legal_guarantee_amount,
    guarantee_purpose: a.legal_guarantee_purpose || '',
    required_bank: '', insurance_registered: false, insurance_reference: '', note: '',
  })
  for (const d of a.documents || []) docReview[d.id] = { approved: d.legal_review_status === 'approved', note: d.legal_review_note || '' }
  if (scroll && window.innerWidth <= 860) nextTick(() => detailEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

async function act(action) {
  if (saving.value) return
  error.value = ''
  if (stage === 'legal' && action === 'approve' && !form.contract_text.trim()) {
    tab.value = 'contract'
    error.value = 'قبل از تأیید، متن قرارداد را بنویسید.'
    return
  }
  saving.value = true
  try {
    const payload = { action, ...form }
    if (stage === 'legal') payload.documents = legalDocs.value.map(d => ({ id: d.id, ...docReview[d.id] }))
    await api.departmentAction(selected.value.id, stage, payload)
    await load()
  } catch (e) {
    error.value = e.response?.data?.message || Object.values(e.response?.data?.errors || {})[0]?.[0] || 'ثبت عملیات انجام نشد.'
  } finally {
    saving.value = false
  }
}

async function downloadDocument(d) {
  try {
    const { data } = await api.downloadDocument(d.id)
    const url = URL.createObjectURL(data)
    window.open(url, '_blank', 'noopener')
    setTimeout(() => URL.revokeObjectURL(url), 60000)
  } catch {
    error.value = 'دریافت مدرک انجام نشد.'
  }
}
</script>


<style scoped>
.plate { margin-inline-start: 6px; color: var(--wf-muted); font-size: .86rem; font-weight: 400; }
.num { font-variant-numeric: tabular-nums; }
.detail h2 + .wf-hint { margin-bottom: 14px; }
.is-legal { grid-template-columns: minmax(220px, .6fr) minmax(0, 3fr); }

.tabs { display: flex; gap: 4px; margin: 4px 0 16px; border-bottom: 1px solid var(--wf-line); overflow-x: auto; scrollbar-width: none; }
.tabs::-webkit-scrollbar { display: none; }
.tab { display: inline-flex; align-items: center; gap: 6px; min-height: 44px; padding: 8px 14px; border: 0; border-bottom: 3px solid transparent; background: transparent; color: var(--wf-muted); font: inherit; font-weight: 700; font-size: .92rem; white-space: nowrap; cursor: pointer; margin-bottom: -1px; }
.tab:hover { color: var(--wf-ink); }
.tab.active { color: var(--wf-brand); border-bottom-color: var(--wf-brand); }
.tab:focus-visible { outline: 3px solid #0b776533; outline-offset: -3px; border-radius: 6px; }

/* پیش‌نمایش متن قرارداد (شبیه برگه) */
.paper { max-height: 70vh; overflow: auto; padding: clamp(16px, 4vw, 36px); background: #fff; border: 1px solid #d3dee0; border-radius: 10px; box-shadow: 0 2px 10px #203a4010; color: #142a32; font-size: 16px; line-height: 2.1; text-align: justify; overflow-wrap: anywhere; }
.paper :deep(p) { margin: 0 0 .5em; }
.paper :deep(h1) { font-size: 1.5rem; margin: .6em 0 .4em; }
.paper :deep(h2) { font-size: 1.25rem; margin: .6em 0 .4em; }
.paper :deep(h3) { font-size: 1.1rem; margin: .6em 0 .4em; }
.paper :deep(ol), .paper :deep(ul) { padding: 0 1.6em 0 0; margin: 0 0 .6em; }
.paper :deep(blockquote) { margin: .6em 0; padding: 2px 12px 2px 0; border-right: 4px solid #cfe3de; color: #3b5a60; }
.paper :deep(a) { color: #176a91; }

@media (max-width: 860px) { .is-legal { grid-template-columns: 1fr; } }
</style>

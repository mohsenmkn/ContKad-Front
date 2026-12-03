<template>
  <main class="wf-page" dir="rtl">
    <div class="wf-wrap">
      <header class="wf-head">
        <div><small>گردش درخواست همکاری</small><h1>بازبینی واحد ایمنی و محیط‌زیست</h1></div>
        <div class="wf-head-actions"><button class="wf-btn wf-btn--outline wf-btn--sm" type="button" @click="load">به‌روزرسانی صف</button></div>
      </header>
      <p v-if="error" class="wf-alert wf-alert--error" role="alert">{{ error }}</p>

      <!-- مدیریت چک‌لیست -->
      <section v-if="auth.can('contractworkflow.safety.checklist.manage')" class="wf-card checklist-manager">
        <button class="manager-toggle" type="button" :aria-expanded="showManager" @click="showManager = !showManager">
          <span><strong>مدیریت چک‌لیست خودروها</strong><small>پرسش‌ها برای هر نوع خودرو جداگانه ذخیره می‌شوند.</small></span>
          <span class="chev" :class="{ open: showManager }" aria-hidden="true">‹</span>
        </button>

        <div v-show="showManager" class="manager-body">
          <label class="wf-field vehicle-select">نوع خودرو
            <select v-model="checklistType" class="wf-input" @change="loadChecklistDefinitions">
              <option v-for="(label, key) in vehicleTypes" :key="key" :value="key">{{ label }}</option>
            </select>
          </label>
          <form class="new-question" @submit.prevent="addChecklistQuestion">
            <input v-model.trim="newQuestion" class="wf-input" maxlength="200" required placeholder="متن پرسش جدید" aria-label="متن پرسش جدید" />
            <button class="wf-btn wf-btn--primary" :disabled="savingQuestion || !newQuestion">افزودن پرسش</button>
          </form>
          <p v-if="checklistError" class="wf-alert wf-alert--error" role="alert">{{ checklistError }}</p>
          <div v-if="loadingChecklist" class="wf-empty">در حال دریافت پرسش‌ها…</div>
          <div v-else class="managed-questions">
            <div v-for="item in checklistItems" :key="item.id" class="managed-question">
              <input v-model.trim="item.label" class="wf-input" maxlength="200" aria-label="متن پرسش" />
              <label class="wf-check"><input v-model="item.is_active" type="checkbox" /> فعال</label>
              <div class="mq-actions">
                <button class="wf-btn wf-btn--secondary wf-btn--sm" type="button" :disabled="savingQuestion || !item.label" @click="saveChecklistQuestion(item)">ذخیره</button>
                <button class="wf-btn wf-btn--danger wf-btn--sm" type="button" :disabled="savingQuestion" @click="deleteChecklistQuestion(item)">حذف</button>
              </div>
            </div>
            <p v-if="!checklistItems.length" class="wf-empty">برای این نوع خودرو هنوز پرسشی تعریف نشده است.</p>
          </div>
        </div>
      </section>

      <div class="wf-layout">
        <!-- صف -->
        <section class="wf-card wf-queue" aria-label="صف بازبینی">
          <div class="wf-queue-head"><h2>در انتظار بازبینی</h2><span class="wf-badge">{{ items.length }}</span></div>
          <button v-for="item in items" :key="item.id" type="button" class="wf-queue-item" :class="{ 'is-active': selected?.id === item.id }" :aria-current="selected?.id === item.id" @click="select(item, true)">
            <span class="main"><strong>{{ item.owner_name }}</strong><small>{{ item.vehicle_make }} {{ item.vehicle_model }} · {{ item.vehicle_plate }}</small><small>{{ item.site?.name || 'سایت ثبت نشده' }}</small></span>
            <span class="arrow" aria-hidden="true">‹</span>
          </button>
          <p v-if="!items.length" class="wf-empty">پرونده‌ای در صف ایمنی نیست.</p>
        </section>

        <!-- جزئیات -->
        <section v-if="selected" ref="detailEl" class="wf-card detail">
          <h2>{{ selected.owner_name }} <span class="plate">{{ selected.vehicle_plate }}</span></h2>
          <dl class="wf-facts" style="margin-top:12px">
            <div><dt>خودرو</dt><dd>{{ selected.vehicle_make }} {{ selected.vehicle_model }} · {{ selected.vehicle_type }}</dd></div>
            <div><dt>سایت</dt><dd>{{ selected.site?.name || '—' }}</dd></div>
            <div class="wf-wide"><dt>بازه همکاری</dt><dd>{{ formatJalaliDate(selected.cooperation_start) }} تا {{ formatJalaliDate(selected.cooperation_end) }}</dd></div>
          </dl>

          <div class="wf-section">
            <div class="check-head">
              <div><h3>چک‌لیست خودرو</h3><p class="wf-hint">هر مورد را پس از بازدید مشخص کنید. برای عدم‌انطباق، توضیح روشن برای پیمانکار بنویسید.</p></div>
              <span class="wf-badge" :class="allConforming ? '' : 'wf-badge--warn'">{{ conformingCount }} از {{ checklist.length }} منطبق</span>
            </div>
            <div class="wf-rows">
              <div v-for="item in checklist" :key="item.id" class="wf-row" :class="{ failed: !item.conforming }">
                <div class="check-title">
                  <strong>{{ item.label }}</strong>
                  <small v-if="oldItems[item.id]?.repaired_by_contractor">پیمانکار اعلام کرده این مورد را رفع کرده است.</small>
                  <small v-else-if="oldItems[item.id] && !oldItems[item.id].conforming">عدم‌انطباق قبلی: {{ oldItems[item.id].note || 'بدون توضیح' }}</small>
                </div>
                <label class="wf-check"><input v-model="item.conforming" type="checkbox" /> منطبق است</label>
                <input v-model.trim="item.note" class="wf-input" :disabled="item.conforming" placeholder="شرح عدم‌انطباق" />
              </div>
              <p v-if="!checklist.length" class="wf-empty">چک‌لیستی برای این نوع خودرو تعریف نشده است.</p>
            </div>
          </div>

          <div v-if="allConforming" class="wf-section">
            <div class="check-head"><h3>دوره‌های آموزشی ایمنی</h3><button class="wf-btn wf-btn--outline wf-btn--sm" type="button" @click="addTraining">+ افزودن دوره</button></div>
            <div v-for="(training, index) in trainings" :key="index" class="training-row">
              <label class="wf-field">عنوان دوره<input v-model.trim="training.course_name" class="wf-input" required placeholder="برای نمونه، ایمنی تردد در سایت" /></label>
              <div class="wf-field"><label :for="`training-date-${index}`">تاریخ برگزاری</label><DatePicker :id="`training-date-${index}`" v-model="training.training_date" format="YYYY-MM-DD" display-format="jYYYY/jMM/jDD" locale="fa" :auto-submit="true" /></div>
              <label class="wf-field">مربی / برگزارکننده<input v-model.trim="training.instructor" class="wf-input" placeholder="اختیاری" /></label>
              <button v-if="trainings.length > 1" class="wf-btn wf-btn--danger wf-btn--sm" type="button" @click="trainings.splice(index, 1)">حذف</button>
            </div>
            <div class="wf-grid" style="margin-top:14px">
              <label class="wf-field">شماره نامه ایمنی<input v-model.trim="letter.reference" class="wf-input" required /></label>
              <div class="wf-field"><label for="safety-letter-date">تاریخ نامه</label><DatePicker id="safety-letter-date" v-model="letter.date" format="YYYY-MM-DD" display-format="jYYYY/jMM/jDD" locale="fa" :auto-submit="true" /></div>
            </div>
            <p class="wf-alert wf-alert--info">با تأیید مدیر ایمنی، تصویر امضای اسکن‌شده ثبت‌شده برای حساب ایشان روی پرونده ذخیره می‌شود.</p>
          </div>

          <div class="wf-section">
            <label class="wf-field">یادداشت برای پرونده<span class="wf-hint" style="font-weight:400;margin:0">در صورت برگشت، شرح عدم‌انطباق را بنویسید.</span><textarea v-model.trim="note" class="wf-input" rows="2"></textarea></label>
          </div>

          <p v-if="actionError" class="wf-alert wf-alert--error" role="alert">{{ actionError }}</p>
          <div class="wf-actions">
            <template v-if="auth.can('contractworkflow.safety.approve')">
              <button v-if="!allConforming" class="wf-btn wf-btn--warn" type="button" :disabled="saving" @click="review('return')">ارسال چک‌لیست برای پیمانکار</button>
              <button v-else class="wf-btn wf-btn--primary" type="button" :disabled="saving" @click="review('approve')">تأیید ایمنی و آماده ارجاع</button>
            </template>
            <button class="wf-btn wf-btn--secondary" type="button" :disabled="saving" @click="review('review')">ثبت بررسی ایمنی</button>
          </div>
        </section>
        <section v-else class="wf-card wf-empty">برای بازبینی، یک پرونده را انتخاب کنید.</section>
      </div>
    </div>
  </main>
</template>

<script setup>
import { computed, nextTick, onMounted, reactive, ref } from 'vue'
import { useAuthStore } from '@/stores/authold.js'
import { contractWorkflow } from '@/services/contractWorkflow.js'
import DatePicker from 'vue3-persian-datetime-picker'
import { formatJalaliDate } from '@/utils/dates.js'
import '@/assets/workflow-ui.css'

const auth = useAuthStore()
const items = ref([])
const detailEl = ref(null)
const showManager = ref(false)
const selected = ref(null)
const checklist = ref([])
const trainings = ref([])
const oldItems = reactive({})
const letter = reactive({ reference: '', date: '' })
const note = ref('')
const saving = ref(false)
const error = ref('')
const actionError = ref('')
const vehicleTypes = ref({})
const checklistType = ref('sedan')
const checklistItems = ref([])
const newQuestion = ref('')
const loadingChecklist = ref(false)
const savingQuestion = ref(false)
const checklistError = ref('')
const conformingCount = computed(() => checklist.value.filter(item => item.conforming).length)
const allConforming = computed(() => checklist.value.length > 0 && checklist.value.every(item => item.conforming))

onMounted(async () => {
  if (auth.can('contractworkflow.safety.checklist.manage')) await loadChecklistDefinitions()
  await load()
})

async function loadChecklistDefinitions() {
  loadingChecklist.value = true
  checklistError.value = ''
  try {
    const { data } = await contractWorkflow.checklistDefinitions()
    vehicleTypes.value = data.vehicle_types || {}
    if (!vehicleTypes.value[checklistType.value]) checklistType.value = Object.keys(vehicleTypes.value)[0] || ''
    checklistItems.value = data.data?.[checklistType.value] || []
  } catch (e) {
    checklistError.value = e.response?.data?.message || 'دریافت تنظیمات چک‌لیست انجام نشد.'
  } finally {
    loadingChecklist.value = false
  }
}

async function addChecklistQuestion() {
  if (!newQuestion.value || !checklistType.value) return
  savingQuestion.value = true
  checklistError.value = ''
  try {
    const { data } = await contractWorkflow.createChecklistItem(checklistType.value, { label: newQuestion.value })
    checklistItems.value.push(data.data)
    newQuestion.value = ''
  } catch (e) {
    checklistError.value = e.response?.data?.message || Object.values(e.response?.data?.errors || {})[0]?.[0] || 'افزودن پرسش انجام نشد.'
  } finally {
    savingQuestion.value = false
  }
}

async function saveChecklistQuestion(item) {
  savingQuestion.value = true
  checklistError.value = ''
  try {
    const { data } = await contractWorkflow.updateChecklistItem(checklistType.value, item.id, {
      label: item.label,
      is_active: item.is_active,
      sort_order: item.sort_order,
    })
    Object.assign(item, data.data)
  } catch (e) {
    checklistError.value = e.response?.data?.message || Object.values(e.response?.data?.errors || {})[0]?.[0] || 'ذخیره پرسش انجام نشد.'
  } finally {
    savingQuestion.value = false
  }
}

async function deleteChecklistQuestion(item) {
  if (!window.confirm(`پرسش «${item.label}» از چک‌لیست این نوع خودرو حذف شود؟`)) return
  savingQuestion.value = true
  checklistError.value = ''
  try {
    await contractWorkflow.deleteChecklistItem(checklistType.value, item.id)
    checklistItems.value = checklistItems.value.filter(question => question.id !== item.id)
  } catch (e) {
    checklistError.value = e.response?.data?.message || 'حذف پرسش انجام نشد.'
  } finally {
    savingQuestion.value = false
  }
}

async function load() {
  error.value = ''
  try {
    const { data } = await contractWorkflow.safetyQueue()
    items.value = data.data || []
    if (selected.value) selected.value = items.value.find(item => item.id === selected.value.id) || null
    if (!selected.value && items.value.length) await select(items.value[0])
  } catch (e) { error.value = e.response?.data?.message || 'دریافت صف ایمنی انجام نشد.' }
}

async function select(application, scroll = false) {
  selected.value = application
  actionError.value = ''
  note.value = ''
  letter.reference = ''
  letter.date = ''
  trainings.value = [{ course_name: '', training_date: todayISODate(), instructor: '' }]
  for (const key of Object.keys(oldItems)) delete oldItems[key]
  for (const item of application.safety_checklist || []) oldItems[item.id] = item
  try {
    const { data } = await contractWorkflow.checklist(application.vehicle_type)
    const savedItems = new Map((application.safety_checklist || []).map(item => [item.id, item]))
    const activeItems = data.data.map(item => ({ ...item, ...(savedItems.get(item.id) || {}), conforming: savedItems.get(item.id)?.conforming ?? true, note: savedItems.get(item.id)?.note || '' }))
    const activeIds = new Set(activeItems.map(item => item.id))
    const savedInactiveItems = [...savedItems.values()]
        .filter(item => !activeIds.has(item.id))
        .map(item => ({ ...item, conforming: !!item.conforming, note: item.note || '' }))
    checklist.value = [...activeItems, ...savedInactiveItems]
  } catch (e) { actionError.value = e.response?.data?.message || 'دریافت چک‌لیست خودرو انجام نشد.' }
  if (scroll && window.innerWidth <= 860) nextTick(() => detailEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

function addTraining() {
  trainings.value.push({ course_name: '', training_date: todayISODate(), instructor: '' })
}

function todayISODate() {
  const today = new Date()
  const offset = today.getTimezoneOffset() * 60_000
  return new Date(today.getTime() - offset).toISOString().slice(0, 10)
}

async function review(action) {
  actionError.value = ''
  if (action === 'return') {
    if (!note.value.trim()) { actionError.value = 'برای هر مورد عدم‌انطباق، شرح آن را بنویسید.'; return }
  } else if (action === 'approve') {
    if (!allConforming.value) { actionError.value = 'همه موارد باید منطبق باشند.'; return }
    if (trainings.value.some(item => !item.course_name || !item.training_date)) { actionError.value = 'عنوان و تاریخ همه دوره‌های آموزشی را تکمیل کنید.'; return }
    if (!letter.reference || !letter.date) { actionError.value = 'شماره و تاریخ نامه ایمنی را وارد کنید.'; return }
  }
  saving.value = true
  try {
    await contractWorkflow.safetyReview(selected.value.id, {
      action,
      note: note.value,
      checklist: checklist.value,
      ...(action === 'approve' ? { trainings: trainings.value, letter_reference: letter.reference, letter_date: letter.date } : {}),
    })
    selected.value = null
    checklist.value = []
    await load()
  } catch (e) { actionError.value = e.response?.data?.message || Object.values(e.response?.data?.errors || {})[0]?.[0] || 'ثبت بازبینی انجام نشد.' }
  finally { saving.value = false }
}
</script>

<style scoped>
.plate { margin-inline-start: 6px; color: var(--wf-muted); font-size: .86rem; font-weight: 400; }
.detail h3 { margin-bottom: 0; }
.check-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; margin-bottom: 8px; flex-wrap: wrap; }
.check-title { display: grid; gap: 2px; min-width: 0; }
.check-title small { color: #a05a0c; }
.wf-row.failed { background: #fffaf9; margin-inline: -8px; padding-inline: 8px; border-radius: 8px; }
.training-row { display: grid; grid-template-columns: 1.3fr 1fr 1.2fr auto; gap: 10px; margin-top: 12px; align-items: end; }

/* مدیریت چک‌لیست */
.manager-toggle { width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 0; border: 0; background: transparent; font: inherit; color: inherit; text-align: start; cursor: pointer; }
.manager-toggle span:first-child { display: grid; gap: 2px; }
.manager-toggle small { color: var(--wf-muted); }
.manager-toggle:focus-visible { outline: 3px solid #0b776533; outline-offset: 4px; border-radius: 8px; }
.chev { font-size: 1.5rem; color: var(--wf-muted); transform: rotate(-90deg); transition: transform .2s; }
.chev.open { transform: rotate(90deg); }
.checklist-manager { margin-bottom: 14px; }
.manager-body { margin-top: 14px; }
.vehicle-select { max-width: 380px; }
.new-question { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 8px; margin-top: 12px; }
.managed-questions { margin-top: 10px; }
.managed-question { display: grid; grid-template-columns: minmax(0, 1fr) auto auto; gap: 8px; align-items: center; padding: 8px 0; border-top: 1px solid #edf1f2; }
.mq-actions { display: flex; gap: 6px; }

@media (max-width: 860px) { .training-row { grid-template-columns: 1fr 1fr; } .training-row > .wf-btn { grid-column: 1 / -1; } }
@media (max-width: 600px) {
  .training-row, .new-question { grid-template-columns: 1fr; }
  .managed-question { grid-template-columns: minmax(0, 1fr) auto; }
  .managed-question > .wf-input { grid-column: 1 / -1; }
  .mq-actions { justify-content: flex-end; }
}
@media (prefers-reduced-motion: reduce) { .chev { transition: none; } }
</style>
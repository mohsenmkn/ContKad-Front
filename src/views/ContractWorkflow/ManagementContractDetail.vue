<template>
  <main class="detail-page" dir="rtl">
    <header class="detail-header">
      <Button label="بازگشت به فهرست" icon="pi pi-arrow-right" text @click="router.push({ name: 'Dashboard' })" />
      <Button label="به‌روزرسانی" icon="pi pi-refresh" outlined :loading="loading" @click="loadContract" />
    </header>

    <div v-if="loading" class="state-card"><ProgressSpinner /><span>در حال دریافت جزئیات قرارداد…</span></div>
    <Message v-else-if="error" severity="error" :closable="false">{{ error }}</Message>

    <template v-else-if="contract">
      <section class="hero-card">
        <div><span class="eyebrow">پرونده شماره {{ contract.id }}</span><h1>{{ contract.owner_name || contract.contractor?.name || 'جزئیات قرارداد' }}</h1><p>{{ contract.contractor?.name || 'پیمانکار' }} · {{ contract.vehicle_plate || 'بدون پلاک' }}</p></div>
        <Tag :value="contract.status_label" :severity="statusSeverity(contract.status)" />
      </section>

      <section v-for="section in detailSections" :key="section.title" class="info-card">
        <h2>{{ section.title }}</h2>
        <dl class="facts-grid">
          <div v-for="field in section.fields" :key="field.label" :class="{ wide: field.wide }">
            <dt>{{ field.label }}</dt><dd>{{ field.value ?? '—' }}</dd>
          </div>
        </dl>
      </section>

      <section v-if="contract.documents?.length" class="info-card">
        <h2>فایل‌های بارگذاری‌شده</h2>
        <p v-if="imageDocuments.length === 0" class="muted">تصویری برای پیش‌نمایش در این پرونده ثبت نشده است.</p>
        <div class="image-grid">
          <figure v-for="document in imageDocuments" :key="document.id" class="image-card">
            <button v-if="imageUrls[document.id]" class="image-open" type="button" @click="openImage(imageUrls[document.id])" :aria-label="`نمایش ${document.original_name}`">
              <img :src="imageUrls[document.id]" :alt="document.original_name" loading="lazy" />
            </button>
            <div v-else class="image-loading">{{ previewErrors[document.id] || 'در حال بارگذاری تصویر…' }}</div>
            <figcaption>{{ document.original_name }}<small>{{ document.review_status || 'ثبت‌شده' }}</small></figcaption>
          </figure>
        </div>
        <ul v-if="otherDocuments.length" class="other-documents">
          <li v-for="document in otherDocuments" :key="document.id">{{ document.original_name }} <small>({{ document.mime_type || 'فایل' }})</small></li>
        </ul>
      </section>

      <section v-if="contract.safety_checklist && Object.keys(contract.safety_checklist).length" class="info-card">
        <h2>نتیجه چک‌لیست ایمنی</h2>
        <pre class="checklist-copy">{{ JSON.stringify(contract.safety_checklist, null, 2) }}</pre>
      </section>

      <section v-if="contract.legal_contract_text" class="info-card">
        <h2>متن قرارداد</h2>
        <article class="contract-copy" v-html="safeContractHtml" />
      </section>

      <section v-if="contract.trainings?.length" class="info-card">
        <h2>سوابق آموزش ایمنی</h2>
        <DataTable :value="contract.trainings" stripedRows responsiveLayout="scroll">
          <Column field="course_name" header="نام دوره" />
          <Column field="training_date" header="تاریخ" />
          <Column field="instructor" header="مربی" />
          <Column header="وضعیت"><template #body="{ data }">{{ data.passed ? 'گذرانده' : 'ناتمام' }}</template></Column>
        </DataTable>
      </section>
    </template>
  </main>
</template>

<script setup>
import { computed, onUnmounted, reactive, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { contractWorkflow } from '@/services/contractWorkflow.js'
import { sanitizeContractHtml } from '@/utils/contractHtml.js'

const route = useRoute()
const router = useRouter()
const contract = ref(null)
const loading = ref(false)
const error = ref('')
const imageUrls = reactive({})
const previewErrors = reactive({})
const previewableImageTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'image/bmp']
const imageDocuments = computed(() => (contract.value?.documents || []).filter(doc => previewableImageTypes.includes(doc.mime_type)))
const otherDocuments = computed(() => (contract.value?.documents || []).filter(doc => !previewableImageTypes.includes(doc.mime_type)))
const safeContractHtml = computed(() => sanitizeContractHtml(contract.value?.legal_contract_text || ''))

const detailSections = computed(() => {
  const c = contract.value || {}
  return [
    { title: 'اطلاعات مالک و پیمانکار', fields: [
      { label: 'نام پیمانکار', value: c.contractor?.name }, { label: 'تلفن پیمانکار', value: c.contractor?.mobile },
      { label: 'نام مالک', value: c.owner_name }, { label: 'کد ملی مالک', value: c.owner_national_code },
      { label: 'شماره همراه مالک', value: c.owner_mobile }, { label: 'نشانی مالک', value: c.owner_address, wide: true },
      { label: 'راننده', value: c.is_driver_owner ? c.owner_name : c.driver_name },
      { label: 'کد ملی راننده', value: c.is_driver_owner ? c.owner_national_code : c.driver_national_code },
      { label: 'شماره همراه راننده', value: c.is_driver_owner ? c.owner_mobile : c.driver_mobile },
    ] },
    { title: 'اطلاعات خودرو و همکاری', fields: [
      { label: 'نوع خودرو', value: c.vehicle_type }, { label: 'سازنده و مدل', value: [c.vehicle_make, c.vehicle_model].filter(Boolean).join(' ') },
      { label: 'سال ساخت', value: c.vehicle_year }, { label: 'شماره پلاک', value: c.vehicle_plate }, { label: 'شماره شاسی', value: c.vehicle_vin },
      { label: 'محل قرارداد', value: c.site?.name }, { label: 'مرجع قرارداد محل', value: c.site?.contract_reference },
      { label: 'نام پروژه', value: c.site?.project_name },
      { label: 'شروع همکاری', value: c.cooperation_start }, { label: 'پایان همکاری', value: c.cooperation_end },
      { label: 'یادداشت ترانسپورت', value: c.transport_note, wide: true },
      { label: 'یادداشت ایمنی', value: c.safety_note, wide: true }, { label: 'شماره نامه ایمنی', value: c.safety_letter_reference },
      { label: 'تاریخ نامه ایمنی', value: c.safety_letter_date },
    ] },
    { title: 'اطلاعات مالی و بیمه', fields: [
      { label: 'بانک', value: c.bank_name }, { label: 'شماره حساب', value: c.bank_account_number }, { label: 'شماره شبا', value: c.bank_iban },
      { label: 'بانک موردنیاز برای اصلاح', value: c.finance_required_bank }, { label: 'یادداشت مالی', value: c.finance_note, wide: true },
      { label: 'بیمه تکمیلی', value: c.supplemental_insurance_accepted ? 'درخواست شده' : 'درخواست نشده' },
      { label: 'ثبت بیمه تکمیلی', value: c.hr_supplemental_insurance_registered ? 'ثبت شده' : 'ثبت نشده' },
      { label: 'شماره پیگیری بیمه', value: c.hr_insurance_reference },
    ] },
    { title: 'بررسی‌ها و توضیحات', fields: [
      { label: 'یادداشت حقوقی', value: c.legal_note, wide: true }, { label: 'یادداشت منابع انسانی', value: c.hr_note, wide: true },
      { label: 'ضمانت لازم است', value: c.legal_guarantee_required ? 'بله' : 'خیر' }, { label: 'نوع ضمانت', value: c.legal_guarantee_type },
      { label: 'مبلغ ضمانت', value: c.legal_guarantee_amount }, { label: 'بابت ضمانت', value: c.legal_guarantee_purpose },
      { label: 'تاریخ امضای مدیرعامل', value: c.ceo_signed_at },
    ] },
  ]
})

function statusSeverity(status) {
  if (status === 'contract_signed') return 'success'
  if (status === 'rejected') return 'danger'
  if (String(status).includes('return')) return 'warn'
  return 'info'
}

function clearImageUrls() {
  Object.values(imageUrls).forEach(URL.revokeObjectURL)
  Object.keys(imageUrls).forEach(key => delete imageUrls[key])
  Object.keys(previewErrors).forEach(key => delete previewErrors[key])
}

async function loadContract() {
  clearImageUrls()
  loading.value = true
  error.value = ''
  try {
    const { data } = await contractWorkflow.managementApplication(route.params.id)
    contract.value = data.data
    await Promise.all(imageDocuments.value.map(async document => {
      try {
        const response = await contractWorkflow.previewDocument(document.id)
        imageUrls[document.id] = URL.createObjectURL(response.data)
      } catch {
        previewErrors[document.id] = 'پیش‌نمایش این تصویر در دسترس نیست.'
      }
    }))
  } catch (err) {
    error.value = err.response?.status === 404 ? 'پرونده قرارداد پیدا نشد.' : 'دریافت جزئیات قرارداد انجام نشد.'
  } finally {
    loading.value = false
  }
}

function openImage(url) {
  window.open(url, '_blank', 'noopener,noreferrer')
}

watch(() => route.params.id, loadContract, { immediate: true })
onUnmounted(clearImageUrls)
</script>

<style scoped>
.detail-page { display: grid; gap: 1rem; color: #172033; }
.detail-header { display: flex; justify-content: space-between; align-items: center; }
.hero-card, .info-card, .state-card { padding: 1.25rem; border: 1px solid #e5eaf2; border-radius: 16px; background: #fff; }
.hero-card { display: flex; align-items: center; justify-content: space-between; gap: 1rem; background: linear-gradient(120deg, #fff, #f4f8ff); }
.hero-card h1 { margin: .4rem 0; font-size: 1.45rem; }.hero-card p, .muted { margin: 0; color: #64748b; }
.eyebrow { color: #2563eb; font-size: .82rem; font-weight: 700; }.info-card h2 { margin: 0 0 1rem; font-size: 1.05rem; }
.facts-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 1rem; margin: 0; }
.facts-grid div { min-width: 0; padding: .75rem; border-radius: 10px; background: #f8fafc; }.facts-grid .wide { grid-column: 1 / -1; }
.facts-grid dt { color: #64748b; font-size: .8rem; }.facts-grid dd { margin: .3rem 0 0; overflow-wrap: anywhere; white-space: pre-wrap; }
.state-card { display: flex; align-items: center; justify-content: center; gap: .75rem; color: #64748b; }
.image-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: 1rem; }
.image-card { min-width: 0; margin: 0; overflow: hidden; border: 1px solid #e2e8f0; border-radius: 12px; background: #f8fafc; }
.image-open { display: grid; place-items: center; width: 100%; height: 190px; padding: 0; border: 0; background: #eef2f7; cursor: zoom-in; }.image-open img { width: 100%; height: 100%; object-fit: contain; }
.image-loading { display: grid; place-items: center; height: 190px; color: #64748b; font-size: .85rem; }
.image-card figcaption { display: grid; gap: .25rem; padding: .65rem .75rem; overflow-wrap: anywhere; font-size: .85rem; }.image-card small, .other-documents small { color: #64748b; }
.other-documents { margin-bottom: 0; color: #334155; }.contract-copy { max-height: 600px; overflow: auto; padding: 1rem; border-radius: 10px; background: #f8fafc; }
.checklist-copy { max-height: 420px; overflow: auto; margin: 0; padding: 1rem; border-radius: 10px; background: #f8fafc; white-space: pre-wrap; direction: ltr; text-align: left; }
@media (max-width: 760px) { .facts-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }.hero-card { align-items: flex-start; flex-direction: column; } }
@media (max-width: 480px) { .facts-grid { grid-template-columns: 1fr; }.facts-grid .wide { grid-column: auto; } }
</style>

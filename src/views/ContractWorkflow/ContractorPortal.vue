<template>
  <main class="wf-page" dir="rtl">
    <div class="wf-wrap wf-wrap--narrow">
      <header class="wf-head">
        <div><small>پنل پیمانکار</small><h1>درخواست همکاری</h1></div>
        <div class="wf-head-actions">
          <span class="user-name">{{ auth.user?.name || auth.user?.mobile }}</span>
          <button class="wf-btn wf-btn--outline wf-btn--sm" type="button" @click="logout">خروج</button>
        </div>
      </header>

      <!-- در حال بارگذاری -->
      <div v-if="loading" class="wf-card skeleton" aria-busy="true" aria-live="polite">
        <span></span><span></span><span></span>
        <p class="wf-hint">در حال دریافت پرونده…</p>
      </div>

      <template v-else>
        <!-- وضعیت پرونده -->
        <section class="wf-card status-card">
          <div class="status-top">
            <div>
              <small class="wf-hint">وضعیت پرونده</small>
              <strong class="status-title">{{ application?.status_label || 'هنوز ثبت نشده' }}</strong>
            </div>
            <span class="wf-badge" :class="isRejected ? 'wf-badge--danger' : isFinal ? '' : 'wf-badge--info'">
              {{ isRejected ? 'رد شده' : isFinal ? 'نهایی شد' : `مرحله ${currentStageIndex + 1} از ${timelineSteps.length}` }}
            </span>
          </div>

          <div class="progress" role="progressbar" :aria-valuenow="progressPercent" aria-valuemin="0" aria-valuemax="100" :class="{ rejected: isRejected }">
            <span :style="{ width: progressPercent + '%' }"></span>
          </div>

          <p v-if="application?.transport_note" class="wf-alert wf-alert--warn"><b>پیام ترانسپورت:</b> {{ application.transport_note }}</p>
          <p v-if="application?.safety_note" class="wf-alert wf-alert--warn"><b>پیام واحد ایمنی:</b> {{ application.safety_note }}</p>
          <p v-if="application?.finance_note" class="wf-alert wf-alert--warn"><b>پیام واحد مالی:</b> {{ application.finance_note }}</p>

          <ol class="timeline" aria-label="مراحل درخواست همکاری">
            <li
                v-for="(step, index) in timelineSteps"
                :key="step.key"
                class="timeline-step"
                :aria-current="!isFinal && index === currentStageIndex ? 'step' : undefined"
                :class="{
                done: isFinal || index < currentStageIndex,
                active: !isFinal && !isRejected && index === currentStageIndex,
                rejected: isRejected && index === currentStageIndex,
              }"
            >
              <span class="timeline-marker">{{ isFinal || index < currentStageIndex ? '✓' : isRejected && index === currentStageIndex ? '✕' : index + 1 }}</span>
              <div><strong>{{ step.title }}</strong><small>{{ step.description }}</small></div>
            </li>
          </ol>
          <p class="wf-alert" :class="isRejected ? 'wf-alert--error' : 'wf-alert--info'" style="margin-top:0">{{ timelineMessage }}</p>
        </section>

        <!-- اصلاح عدم‌انطباق ایمنی -->
        <section v-if="application?.status === 'safety_returned'" class="wf-card">
          <h2>موارد عدم‌انطباق خودرو</h2>
          <p class="wf-hint">هر مورد را رفع کنید، تیک «رفع شد» را بزنید و اقدام انجام‌شده را بنویسید. سپس پرونده دوباره به واحد ایمنی می‌رود.</p>
          <div class="fix-list">
            <div v-for="item in failedItems" :key="item.id" class="fix-row">
              <div><strong>{{ item.label }}</strong><small>{{ item.note || 'این مورد نیاز به اصلاح دارد.' }}</small></div>
              <label class="wf-check"><input v-model="repairs[item.id].repaired" type="checkbox" /> رفع شد</label>
              <input v-model="repairs[item.id].note" class="wf-input" placeholder="اقدام اصلاحی شما" />
            </div>
          </div>
          <p v-if="error" class="wf-alert wf-alert--error" role="alert">{{ error }}</p>
          <p v-if="success" class="wf-alert wf-alert--success" role="status">{{ success }}</p>
          <div class="wf-actions"><button class="wf-btn wf-btn--primary" type="button" :disabled="saving" @click="sendCorrections">{{ saving ? 'در حال ارسال…' : 'ارسال برای بازبینی ایمنی' }}</button></div>
        </section>

        <!-- اصلاح اطلاعات بانکی -->
        <section v-if="application?.status === 'finance_returned'" class="wf-card">
          <h2>اصلاح اطلاعات بانکی</h2>
          <p class="wf-hint">واحد مالی بانک «{{ application.finance_required_bank }}» را برای ثبت اطلاعات انتخاب کرده است.</p>
          <div class="wf-grid" style="margin-top:14px">
            <label class="wf-field">نام بانک<input v-model.trim="bankCorrection.bank_name" class="wf-input" required /></label>
            <label class="wf-field">شماره حساب<input v-model.trim="bankCorrection.bank_account_number" class="wf-input" inputmode="numeric" dir="ltr" required /></label>
            <label class="wf-field wf-wide">شماره شبا<input v-model.trim="bankCorrection.bank_iban" class="wf-input" dir="ltr" placeholder="IR…" required /></label>
          </div>
          <p v-if="error" class="wf-alert wf-alert--error" role="alert">{{ error }}</p>
          <div class="wf-actions"><button class="wf-btn wf-btn--primary" type="button" :disabled="saving" @click="sendBankCorrection">{{ saving ? 'در حال ارسال…' : 'ارسال برای بررسی مالی' }}</button></div>
        </section>

        <!-- اطلاعات ثبت‌شده (فقط‌خواندنی) -->
        <section v-if="application && !canEdit" class="wf-card">
          <div class="wf-section-head"><h2>اطلاعات ثبت‌شده درخواست</h2><p class="wf-hint">این اطلاعات پس از ارسال درخواست قابل ویرایش نیستند.</p></div>

          <div class="wf-section">
            <h3>مشخصات مالک خودرو</h3>
            <dl class="wf-facts">
              <div><dt>نام مالک</dt><dd>{{ displayValue(application.owner_name) }}</dd></div>
              <div><dt>کد ملی مالک</dt><dd dir="ltr" class="num">{{ displayValue(application.owner_national_code) }}</dd></div>
              <div><dt>شماره همراه</dt><dd dir="ltr" class="num">{{ displayValue(application.owner_mobile) }}</dd></div>
              <div class="wf-wide"><dt>نشانی</dt><dd>{{ displayValue(application.owner_address) }}</dd></div>
            </dl>
          </div>

          <div class="wf-section">
            <h3>راننده</h3>
            <p class="wf-hint" style="margin:0 0 10px">{{ application.is_driver_owner ? 'مالک خودرو راننده است.' : 'راننده خودرو شخص دیگری است.' }}</p>
            <dl v-if="!application.is_driver_owner" class="wf-facts">
              <div><dt>نام راننده</dt><dd>{{ displayValue(application.driver_name) }}</dd></div>
              <div><dt>کد ملی راننده</dt><dd dir="ltr" class="num">{{ displayValue(application.driver_national_code) }}</dd></div>
              <div><dt>شماره همراه راننده</dt><dd dir="ltr" class="num">{{ displayValue(application.driver_mobile) }}</dd></div>
            </dl>
          </div>

          <div class="wf-section">
            <h3>مشخصات خودرو</h3>
            <dl class="wf-facts">
              <div><dt>نوع خودرو</dt><dd>{{ vehicleTypes[application.vehicle_type] || displayValue(application.vehicle_type) }}</dd></div>
              <div><dt>شماره پلاک</dt><dd dir="ltr" class="num">{{ displayValue(application.vehicle_plate) }}</dd></div>
              <div><dt>سازنده و مدل</dt><dd>{{ [application.vehicle_make, application.vehicle_model].filter(Boolean).join(' ') || '—' }}</dd></div>
              <div><dt>سال ساخت</dt><dd>{{ displayValue(application.vehicle_year) }}</dd></div>
              <div class="wf-wide"><dt>شماره شاسی (VIN)</dt><dd dir="ltr" class="num">{{ displayValue(application.vehicle_vin) }}</dd></div>
            </dl>
          </div>

          <div class="wf-section">
            <h3>اطلاعات بانکی و بیمه</h3>
            <dl class="wf-facts">
              <div><dt>بانک</dt><dd>{{ displayValue(application.bank_name) }}</dd></div>
              <div><dt>شماره حساب</dt><dd dir="ltr" class="num">{{ displayValue(application.bank_account_number) }}</dd></div>
              <div><dt>شماره شبا</dt><dd dir="ltr" class="num">{{ displayValue(application.bank_iban) }}</dd></div>
              <div><dt>بیمه تکمیلی</dt><dd>{{ application.supplemental_insurance_accepted ? 'پذیرفته شده' : 'پذیرفته نشده' }}</dd></div>
            </dl>
          </div>

          <div class="wf-section">
            <h3>مدارک ارسال‌شده</h3>
            <div v-if="application.documents?.length" class="doc-list">
              <div v-for="doc in application.documents" :key="doc.id" class="doc-item">
                <span>{{ documentLabel(doc.type) }}</span>
                <strong>{{ doc.original_name }}</strong>
                <span class="wf-badge" :class="reviewBadge(doc.review_status)">{{ reviewLabel(doc.review_status) }}</span>
                <small v-if="doc.review_note" class="doc-note">{{ doc.review_note }}</small>
              </div>
            </div>
            <p v-else class="wf-hint">مدرکی ثبت نشده است.</p>
          </div>

          <div v-if="application.site || application.cooperation_start || application.cooperation_end" class="wf-section">
            <h3>اطلاعات همکاری</h3>
            <dl class="wf-facts">
              <div class="wf-wide"><dt>سایت خدمت</dt><dd>{{ application.site?.name || '—' }}</dd></div>
              <div><dt>شروع همکاری</dt><dd>{{ displayValue(application.cooperation_start) }}</dd></div>
              <div><dt>پایان همکاری</dt><dd>{{ displayValue(application.cooperation_end) }}</dd></div>
            </dl>
          </div>

          <div v-if="application.safety_checklist?.length || application.trainings?.length" class="wf-section">
            <h3>بررسی ایمنی و آموزش‌ها</h3>
            <div v-if="application.safety_checklist?.length" class="doc-list">
              <div v-for="item in application.safety_checklist" :key="item.id" class="doc-item">
                <span>{{ item.label }}</span><span></span>
                <span class="wf-badge" :class="item.conforming ? '' : 'wf-badge--danger'">{{ item.conforming ? 'منطبق' : 'نیازمند اصلاح' }}</span>
                <small v-if="item.note" class="doc-note">{{ item.note }}</small>
              </div>
            </div>
            <div v-if="application.trainings?.length" class="doc-list" style="margin-top:8px">
              <div v-for="training in application.trainings" :key="training.id" class="doc-item">
                <span>{{ training.course_name }}</span>
                <small>{{ displayValue(training.training_date) }}<template v-if="training.instructor"> — {{ training.instructor }}</template></small>
                <span class="wf-badge" :class="training.passed ? '' : 'wf-badge--danger'">{{ training.passed ? 'قبول شده' : 'قبول نشده' }}</span>
              </div>
            </div>
          </div>
        </section>

        <!-- فرم ثبت/ویرایش -->
        <form v-if="canEdit" class="wf-card" novalidate @submit.prevent="save">
          <div class="wf-section">
            <div class="wf-section-head"><h2>مشخصات مالک خودرو</h2><p class="wf-hint">اطلاعات را مطابق مدارک وارد کنید.</p></div>
            <div class="wf-grid">
              <label class="wf-field">نام و نام خانوادگی مالک<span class="req" aria-hidden="true">*</span><input v-model.trim="form.owner_name" class="wf-input" required maxlength="160" autocomplete="name" /></label>
              <label class="wf-field">کد ملی مالک<input v-model.trim="form.owner_national_code" class="wf-input" required inputmode="numeric" maxlength="20" dir="ltr" @blur="normalize('owner_national_code')" /></label>
              <label class="wf-field">شماره همراه مالک<input v-model.trim="form.owner_mobile" class="wf-input" required type="tel" inputmode="numeric" maxlength="11" placeholder="09123456789" dir="ltr" autocomplete="tel" @blur="normalize('owner_mobile')" /></label>
              <label class="wf-field wf-wide">نشانی مالک<textarea v-model.trim="form.owner_address" class="wf-input" rows="2" maxlength="500" autocomplete="street-address"></textarea></label>
            </div>
          </div>

          <div class="wf-section">
            <div class="wf-section-head"><h2>راننده خودرو</h2><p class="wf-hint">اگر راننده شخص دیگری است، مشخصات او و تصویر وکالت‌نامه را ثبت کنید.</p></div>
            <div class="wf-choice">
              <label><input v-model="form.is_driver_owner" type="radio" :value="true" /> مالک خودرو راننده است</label>
              <label><input v-model="form.is_driver_owner" type="radio" :value="false" /> راننده شخص دیگری است</label>
            </div>
            <div v-if="!form.is_driver_owner" class="wf-grid wf-grid--3" style="margin-top:14px">
              <label class="wf-field">نام و نام خانوادگی راننده<input v-model.trim="form.driver_name" class="wf-input" required maxlength="160" /></label>
              <label class="wf-field">کد ملی راننده<input v-model.trim="form.driver_national_code" class="wf-input" required inputmode="numeric" maxlength="10" dir="ltr" @blur="normalize('driver_national_code')" /></label>
              <label class="wf-field">شماره همراه راننده<input v-model.trim="form.driver_mobile" class="wf-input" required type="tel" inputmode="numeric" maxlength="11" placeholder="09123456789" dir="ltr" @blur="normalize('driver_mobile')" /></label>
            </div>
          </div>

          <div class="wf-section">
            <div class="wf-section-head"><h2>مشخصات خودرو</h2><p class="wf-hint">نوع، مدل و پلاک خودرو را ثبت کنید.</p></div>
            <div class="wf-grid">
              <label class="wf-field">نوع خودرو<select v-model="form.vehicle_type" class="wf-input" required><option value="" disabled>انتخاب کنید</option><option v-for="(label, key) in vehicleTypes" :key="key" :value="key">{{ label }}</option></select></label>
              <label class="wf-field">شماره پلاک<input v-model.trim="form.vehicle_plate" class="wf-input" required maxlength="30" /></label>
              <label class="wf-field">سازنده<input v-model.trim="form.vehicle_make" class="wf-input" required maxlength="100" placeholder="برای نمونه، ایران‌خودرو" /></label>
              <label class="wf-field">مدل<input v-model.trim="form.vehicle_model" class="wf-input" required maxlength="100" /></label>
              <label class="wf-field">سال ساخت<input v-model.number="form.vehicle_year" class="wf-input" type="number" inputmode="numeric" min="1300" max="1500" dir="ltr" /></label>
              <label class="wf-field">شماره شاسی (VIN)<input v-model.trim="form.vehicle_vin" class="wf-input" maxlength="40" dir="ltr" /></label>
            </div>
          </div>

          <div class="wf-section">
            <div class="wf-section-head"><h2>اطلاعات بانکی</h2><p class="wf-hint">حساب باید به نام مالک یا پیمانکار باشد.</p></div>
            <div class="wf-grid">
              <label class="wf-field">نام بانک<input v-model.trim="form.bank_name" class="wf-input" required maxlength="120" /></label>
              <label class="wf-field">شماره حساب<input v-model.trim="form.bank_account_number" class="wf-input" inputmode="numeric" maxlength="50" dir="ltr" @blur="normalize('bank_account_number')" /></label>
              <label class="wf-field wf-wide">شماره شبا<input v-model.trim="form.bank_iban" class="wf-input" required maxlength="34" placeholder="IR…" dir="ltr" @blur="normalize('bank_iban')" /></label>
            </div>
          </div>

          <div class="wf-section">
            <div class="wf-section-head"><h2>بیمه تکمیلی</h2><p class="wf-hint">در صورت درخواست، پذیرش مقررات بیمه تکمیلی را مشخص کنید.</p></div>
            <label class="wf-check"><input v-model="form.supplemental_insurance_accepted" type="checkbox" /> مقررات بیمه تکمیلی را می‌پذیرم</label>
          </div>

          <div class="wf-section">
            <div class="wf-section-head"><h2>مدارک و امضا</h2><p class="wf-hint">تصویر مدارک باید خوانا و کامل باشد. حداکثر حجم هر فایل ۱۰ مگابایت.</p></div>
            <div class="upload-grid">
              <label v-for="doc in visibleDocumentTypes" :key="doc.key" class="upload-tile" :class="{ filled: selectedFiles[doc.key] || existingDocName(doc.key) }">
                <span class="upload-title">{{ doc.label }}<b v-if="doc.required" class="req" aria-label="الزامی">*</b></span>
                <span class="upload-name">{{ selectedFiles[doc.key]?.name || existingDocName(doc.key) || (doc.key === 'power_of_attorney' ? 'انتخاب تصویر (PNG یا JPG)' : 'انتخاب تصویر یا PDF') }}</span>
                <input type="file" :accept="doc.key === 'power_of_attorney' ? 'image/png,image/jpeg' : 'image/png,image/jpeg,application/pdf'" @change="selectFile(doc.key, $event)" />
              </label>
            </div>
            <div class="signature-section"><span>امضای پیمانکار <b class="req">*</b></span><SignaturePad ref="signaturePad" /></div>
          </div>

          <p v-if="error" class="wf-alert wf-alert--error" role="alert">{{ error }}</p>
          <p v-if="success" class="wf-alert wf-alert--success" role="status">{{ success }}</p>
          <div class="wf-actions form-actions">
            <button class="wf-btn wf-btn--primary" type="submit" :disabled="saving">{{ saving ? 'در حال ذخیره…' : 'ذخیره اطلاعات' }}</button>
            <button v-if="application?.status === 'draft' || application?.status === 'transport_returned'" class="wf-btn wf-btn--outline" type="button" :disabled="saving" @click="submit">ارسال درخواست همکاری</button>
          </div>
        </form>

        <!-- قرارداد نهایی -->
        <section v-if="isFinal" class="wf-card final-card">
          <h2>قرارداد نهایی شد</h2>
          <p class="wf-hint">نسخه قرارداد با امضای واحدهای تأییدکننده آماده دریافت است.</p>
          <p v-if="error" class="wf-alert wf-alert--error" role="alert">{{ error }}</p>
          <div class="wf-actions"><button class="wf-btn wf-btn--primary" type="button" @click="downloadContract">مشاهده و چاپ قرارداد امضاشده</button></div>
        </section>
      </template>
    </div>
  </main>
</template>

<script setup>
import { computed, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import SignaturePad from '@/components/SignaturePad.vue'
import { useAuthStore } from '@/stores/authold.js'
import { contractWorkflow } from '@/services/contractWorkflow.js'
import { formatJalaliDate } from '@/utils/dates.js'
import '@/assets/workflow-ui.css'

const router = useRouter()
const auth = useAuthStore()
const loading = ref(true)
const saving = ref(false)
const error = ref('')
const success = ref('')
const application = ref(null)
const vehicleTypes = ref({})
const signaturePad = ref(null)
const selectedFiles = reactive({})
const repairs = reactive({})
const bankCorrection = reactive({ bank_name: '', bank_account_number: '', bank_iban: '' })
const documentTypes = [
  { key: 'owner_id', label: 'مدرک هویتی مالک', required: true },
  { key: 'vehicle_card', label: 'کارت خودرو', required: true },
  { key: 'vehicle_insurance', label: 'بیمه‌نامه خودرو', required: true },
  { key: 'inspection_certificate', label: 'معاینه فنی', required: false },
  { key: 'other', label: 'مدرک تکمیلی', required: false },
  { key: 'power_of_attorney', label: 'تصویر وکالت‌نامه راننده', required: true },
]
const visibleDocumentTypes = computed(() => documentTypes.filter(doc => doc.key !== 'power_of_attorney' || !form.is_driver_owner))
const form = reactive({
  owner_name: '', owner_national_code: '', owner_mobile: '', owner_address: '',
  is_driver_owner: true, driver_name: '', driver_national_code: '', driver_mobile: '',
  vehicle_type: '', vehicle_plate: '', vehicle_make: '', vehicle_model: '', vehicle_year: '', vehicle_vin: '',
  bank_name: '', bank_account_number: '', bank_iban: '', supplemental_insurance_accepted: false,
})

const timelineSteps = computed(() => {
  const status = application.value?.status
  const transportDescription = {
    submitted: 'در انتظار بررسی مدارک و تعیین محل خدمت',
    transport_returned: 'برای اصلاح اطلاعات یا مدارک برگشت داده شده',
    safety_review: 'بررسی ترانسپورت تأیید شد',
    safety_returned: 'بررسی ترانسپورت تأیید شد',
    ready_for_next_unit: 'بررسی ترانسپورت تأیید شد',
    rejected: 'درخواست در واحد ترانسپورت رد شد',
  }[status] || 'پس از ثبت درخواست بررسی می‌شود'
  const safetyDescription = {
    safety_review: 'در انتظار بررسی خودرو و آموزش ایمنی',
    safety_returned: 'موارد عدم‌انطباق برای اصلاح ارسال شده',
    ready_for_next_unit: 'تأیید شده و آماده ارجاع به مرحله بعد',
  }[status] || 'پس از تأیید ترانسپورت آغاز می‌شود'

  return [
    { key: 'application', title: 'ثبت اطلاعات', description: status && status !== 'draft' ? 'درخواست ثبت شده' : 'تکمیل اطلاعات و ارسال درخواست' },
    { key: 'transport', title: 'واحد ترانسپورت', description: transportDescription },
    { key: 'safety', title: 'واحد ایمنی', description: safetyDescription },
    { key: 'legal', title: 'حقوقی و قراردادها', description: status === 'legal_review' ? 'در حال بررسی مدارک و تنظیم متن قرارداد' : 'بررسی بیمه‌نامه و کارت خودرو و تنظیم قرارداد' },
    { key: 'finance', title: 'واحد مالی', description: status === 'finance_returned' ? 'اطلاعات بانکی برای اصلاح برگشت داده شده' : 'بررسی حساب بانکی پیمانکار' },
    { key: 'hr', title: 'منابع انسانی', description: 'بررسی اطلاعات فردی و بیمه تکمیلی' },
    { key: 'ceo', title: 'مدیرعامل', description: 'امضای نهایی قرارداد' },
  ]
})
const currentStageIndex = computed(() => {
  const status = application.value?.status
  if (['submitted', 'transport_returned', 'rejected'].includes(status)) return 1
  if (['safety_review', 'safety_returned'].includes(status)) return 2
  if (status === 'ready_for_next_unit') return 3
  if (status === 'legal_review') return 3
  if (['finance_review', 'finance_returned'].includes(status)) return 4
  if (status === 'hr_review') return 5
  if (['ceo_review', 'contract_signed'].includes(status)) return 6
  return 0
})
const isRejected = computed(() => application.value?.status === 'rejected')
const timelineMessage = computed(() => {
  if (!application.value || application.value.status === 'draft') return 'پس از ارسال درخواست، مرحله جاری در این بخش نمایش داده می‌شود.'
  if (isRejected.value) return application.value.transport_note || 'درخواست همکاری رد شده است.'
  return application.value.status_label || 'وضعیت درخواست در حال بررسی است.'
})
const isFinal = computed(() => application.value?.status === 'contract_signed')
const progressPercent = computed(() => {
  if (isFinal.value) return 100
  if (!application.value || application.value.status === 'draft') return 0
  return Math.round((currentStageIndex.value / timelineSteps.value.length) * 100)
})
const canEdit = computed(() => !application.value || ['draft', 'transport_returned'].includes(application.value.status))
const failedItems = computed(() => (application.value?.safety_checklist || []).filter(item => !item.conforming))

function displayValue(value) {
  if (value === null || value === undefined || value === '') return '—'
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}(?:T|$)/.test(value)
      ? formatJalaliDate(value)
      : value
}

function documentLabel(type) {
  return documentTypes.find(document => document.key === type)?.label || type
}

function reviewBadge(status) {
  return ({ pending: 'wf-badge--warn', approved: '', rejected: 'wf-badge--danger' })[status] ?? 'wf-badge--muted'
}

// تبدیل ارقام فارسی/عربی به انگلیسی برای فیلدهای عددی
const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹'
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩'
function normalize(key) {
  const value = form[key]
  if (typeof value !== 'string') return
  form[key] = value.replace(/[۰-۹٠-٩]/g, ch => String(FA_DIGITS.includes(ch) ? FA_DIGITS.indexOf(ch) : AR_DIGITS.indexOf(ch))).replace(/\s+/g, '')
}

function reviewLabel(status) {
  return ({ pending: 'در انتظار بررسی', approved: 'تأیید شده', rejected: 'نیازمند اصلاح' })[status] || 'ثبت‌شده'
}

onMounted(load)

async function load() {
  try {
    const { data } = await contractWorkflow.mine()
    application.value = data.application
    if (application.value) application.value.status_label = ({ legal_review: 'در انتظار بررسی حقوقی', finance_review: 'در انتظار بررسی مالی', finance_returned: 'اطلاعات بانکی نیازمند اصلاح', hr_review: 'در انتظار بررسی منابع انسانی', ceo_review: 'در انتظار امضای مدیرعامل', contract_signed: 'قرارداد نهایی و امضا شد' })[application.value.status] || application.value.status_label
    vehicleTypes.value = data.vehicle_types || {}
    if (application.value) {
      for (const key of Object.keys(form)) {
        if (application.value[key] !== null && application.value[key] !== undefined) form[key] = application.value[key]
      }
      form.supplemental_insurance_accepted = !!application.value.supplemental_insurance_accepted
      Object.assign(bankCorrection, { bank_name: application.value.bank_name || '', bank_account_number: application.value.bank_account_number || '', bank_iban: application.value.bank_iban || '' })
      for (const item of failedItems.value) repairs[item.id] = { repaired: !!item.repaired_by_contractor, note: item.contractor_note || '' }
    }
  } catch (e) {
    error.value = e.response?.data?.message || 'دریافت پرونده انجام نشد.'
  } finally {
    loading.value = false
  }
}

const MAX_FILE_SIZE = 10 * 1024 * 1024
function selectFile(type, event) {
  const file = event.target.files?.[0] || null
  if (file && file.size > MAX_FILE_SIZE) {
    error.value = `حجم فایل «${file.name}» بیشتر از ۱۰ مگابایت است.`
    event.target.value = ''
    selectedFiles[type] = null
    return
  }
  error.value = ''
  selectedFiles[type] = file
}

function existingDocName(type) {
  return application.value?.documents?.find(doc => doc.type === type)?.original_name
}

async function save() {
  error.value = ''
  success.value = ''
  const signature = signaturePad.value?.getSignature()
  if (!signature && !application.value?.contractor_signature_url) {
    error.value = 'امضای خود را ثبت کنید.'
    return
  }
  saving.value = true
  try {
    await contractWorkflow.saveMine({ ...form, signature: signature || await existingSignatureFallback() })
    application.value = (await contractWorkflow.mine()).data.application
    for (const [type, file] of Object.entries(selectedFiles)) {
      if (!file) continue
      const data = new FormData()
      data.append('type', type)
      data.append('file', file)
      await contractWorkflow.uploadDocument(data)
      selectedFiles[type] = null
    }
    application.value = (await contractWorkflow.mine()).data.application
    success.value = 'اطلاعات و مدارک ذخیره شد.'
  } catch (e) {
    error.value = e.response?.data?.message || Object.values(e.response?.data?.errors || {})[0]?.[0] || 'ذخیره اطلاعات انجام نشد.'
  } finally {
    saving.value = false
  }
}

async function existingSignatureFallback() {
  const response = await fetch(application.value.contractor_signature_url, { headers: { Authorization: `Bearer ${auth.token}` } })
  const blob = await response.blob()
  return await new Promise(resolve => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.readAsDataURL(blob)
  })
}

async function submit() {
  await save()
  if (error.value) return
  try {
    await contractWorkflow.submitMine()
    await load()
    success.value = 'درخواست شما برای واحد ترانسپورت ارسال شد.'
  } catch (e) {
    error.value = e.response?.data?.message || Object.values(e.response?.data?.errors || {})[0]?.[0] || 'ارسال درخواست انجام نشد.'
  }
}

async function sendBankCorrection() {
  saving.value = true; error.value = ''
  try { const { data } = await contractWorkflow.submitBankCorrection(bankCorrection); application.value = data.application; await load() }
  catch (e) { error.value = e.response?.data?.message || Object.values(e.response?.data?.errors || {})[0]?.[0] || 'ثبت اطلاعات بانکی انجام نشد.' }
  finally { saving.value = false }
}

async function downloadContract() {
  try { const { data } = await contractWorkflow.signedContract(application.value.id); const url = URL.createObjectURL(new Blob([data], { type: 'text/html' })); window.open(url, '_blank', 'noopener'); setTimeout(() => URL.revokeObjectURL(url), 60000) }
  catch (e) { error.value = e.response?.data?.message || 'دریافت قرارداد انجام نشد.' }
}

async function sendCorrections() {
  error.value = ''
  saving.value = true
  try {
    const items = failedItems.value.map(item => ({ id: item.id, repaired: !!repairs[item.id]?.repaired, note: repairs[item.id]?.note || '' }))
    await contractWorkflow.submitCorrections(items)
    await load()
    success.value = 'درخواست بازبینی مجدد برای واحد ایمنی ثبت شد.'
  } catch (e) {
    error.value = e.response?.data?.message || 'ثبت اصلاحات انجام نشد.'
  } finally {
    saving.value = false
  }
}

async function logout() {
  await auth.logout()
  await router.replace({ name: 'contractor.login' })
}
</script>

<style scoped>
.user-name { color: var(--wf-muted); font-size: .88rem; }
.num { font-variant-numeric: tabular-nums; text-align: right; }

/* اسکلت بارگذاری */
.skeleton { display: grid; gap: 10px; }
.skeleton span { height: 16px; border-radius: 8px; background: linear-gradient(90deg, #eef2f3, #f7f9f9, #eef2f3); background-size: 200% 100%; animation: sk 1.4s linear infinite; }
.skeleton span:nth-child(2) { width: 70%; } .skeleton span:nth-child(3) { width: 45%; }
@keyframes sk { to { background-position: -200% 0; } }

/* وضعیت */
.status-top { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
.status-title { display: block; margin-top: 2px; font-size: 1.1rem; }
.progress { height: 8px; margin: 14px 0; border-radius: 8px; background: #e8eff0; overflow: hidden; }
.progress span { display: block; height: 100%; border-radius: inherit; background: var(--wf-brand); transition: width .5s ease; }
.progress.rejected span { background: var(--wf-danger); }
.timeline { list-style: none; margin: 14px 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 8px; }
.timeline-step { display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; border: 1px solid #e5ecee; border-radius: 12px; color: #7d8d92; background: #fafcfc; min-width: 0; }
.timeline-step > div { display: grid; gap: 2px; min-width: 0; }
.timeline-step strong { font-size: .86rem; }
.timeline-step small { font-size: .76rem; line-height: 1.6; }
.timeline-marker { display: grid; place-items: center; flex: 0 0 26px; width: 26px; height: 26px; border: 1px solid #cbd8db; border-radius: 50%; font-size: .78rem; background: #fff; }
.timeline-step.done { color: #0b7765; border-color: #b4dccb; background: #f2fbf6; }
.timeline-step.done .timeline-marker { color: #fff; border-color: #0b7765; background: #0b7765; }
.timeline-step.active { color: #174c62; border-color: #8cc7d6; background: #f1f9fb; box-shadow: 0 0 0 3px #167c9618; }
.timeline-step.active .timeline-marker { color: #fff; border-color: #167c96; background: #167c96; }
.timeline-step.rejected { color: #a92f28; border-color: #efb7b2; background: #fff5f4; }
.timeline-step.rejected .timeline-marker { color: #fff; border-color: #b42318; background: #b42318; }

/* اصلاح عدم‌انطباق */
.fix-list { margin-top: 10px; }
.fix-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: 10px; align-items: center; border-top: 1px solid #edf1f2; padding: 12px 0; }
.fix-row > div { display: grid; gap: 2px; }
.fix-row small { color: var(--wf-muted); }
.fix-row > .wf-input { grid-column: 1 / -1; }

/* مدارک ثبت‌شده */
.doc-list { display: grid; gap: 8px; }
.doc-item { display: grid; grid-template-columns: minmax(110px, .7fr) minmax(0, 1fr) auto; gap: 6px 12px; align-items: center; padding: 10px 12px; border: 1px solid #edf1f2; border-radius: 10px; font-size: .84rem; }
.doc-item > span:first-child { color: var(--wf-muted); }
.doc-item > strong { overflow-wrap: anywhere; font-weight: 600; }
.doc-note { grid-column: 1 / -1; color: var(--wf-muted); line-height: 1.7; }

/* بارگذاری مدارک */
.upload-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.upload-tile { position: relative; display: grid; gap: 4px; min-height: 76px; align-content: center; padding: 12px 14px; border: 1.5px dashed #b9cbcf; border-radius: 12px; background: #fcfdfd; cursor: pointer; min-width: 0; transition: border-color .15s, background-color .15s; }
.upload-tile:hover, .upload-tile:focus-within { border-color: var(--wf-brand); background: var(--wf-brand-soft); }
.upload-tile.filled { border-style: solid; border-color: #a9d8c2; background: #f2fbf6; }
.upload-title { font-size: .86rem; font-weight: 700; color: #344b52; }
.upload-name { font-size: .8rem; color: var(--wf-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.upload-tile.filled .upload-name { color: #0b7765; }
.upload-tile input[type='file'] { position: absolute; inset: 0; width: 100%; height: 100%; opacity: 0; cursor: pointer; }
.signature-section { display: grid; gap: 8px; margin-top: 18px; color: #344b52; font-weight: 600; font-size: .88rem; }

.form-actions { justify-content: flex-start; }
.final-card { border-color: #a9d8c2; background: #f2fbf6; }

@media (max-width: 600px) {
  .user-name { display: none; }
  .upload-grid { grid-template-columns: 1fr; }
  .doc-item { grid-template-columns: minmax(0, 1fr) auto; }
  .doc-item > span:first-child, .doc-item > strong { grid-column: 1 / -1; }
}
@media (prefers-reduced-motion: reduce) { .progress span, .skeleton span { transition: none; animation: none; } }
</style>
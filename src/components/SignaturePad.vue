<template>
  <div class="signature-field">
    <canvas
      ref="canvas"
      class="signature-canvas"
      aria-label="محل ثبت امضا"
      @pointerdown="startDrawing"
      @pointermove="draw"
      @pointerup="stopDrawing"
      @pointerleave="stopDrawing"
      @pointercancel="stopDrawing"
    />
    <div class="signature-actions">
      <span>امضا را با انگشت یا قلم ثبت کنید</span>
      <button type="button" @click="clear">پاک کردن</button>
    </div>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'

const canvas = ref(null)
let drawing = false
let hasInk = false

function resize() {
  const element = canvas.value
  if (!element) return
  const ratio = Math.max(window.devicePixelRatio || 1, 1)
  const width = element.clientWidth
  const height = 150
  element.width = width * ratio
  element.height = height * ratio
  hasInk = false
  const context = element.getContext('2d')
  context.scale(ratio, ratio)
  context.lineWidth = 2.2
  context.lineCap = 'round'
  context.lineJoin = 'round'
  context.strokeStyle = '#172554'
}

function point(event) {
  const bounds = canvas.value.getBoundingClientRect()
  return { x: event.clientX - bounds.left, y: event.clientY - bounds.top }
}

function startDrawing(event) {
  drawing = true
  hasInk = true
  canvas.value.setPointerCapture(event.pointerId)
  const { x, y } = point(event)
  const context = canvas.value.getContext('2d')
  context.beginPath()
  context.moveTo(x, y)
}

function draw(event) {
  if (!drawing) return
  const { x, y } = point(event)
  const context = canvas.value.getContext('2d')
  context.lineTo(x, y)
  context.stroke()
}

function stopDrawing() {
  drawing = false
}

function clear() {
  const element = canvas.value
  if (!element) return
  element.getContext('2d').clearRect(0, 0, element.width, element.height)
  hasInk = false
}

function getSignature() {
  if (!hasInk) return null
  return canvas.value.toDataURL('image/png')
}

onMounted(() => {
  resize()
  window.addEventListener('resize', resize)
})

onUnmounted(() => window.removeEventListener('resize', resize))

defineExpose({ getSignature, clear })
</script>

<style scoped>
.signature-field { width: 100%; }
.signature-canvas { display: block; width: 100%; height: 150px; border: 1px dashed #94a3b8; border-radius: 14px; background: #fff; touch-action: none; }
.signature-actions { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-top: 8px; color: #64748b; font-size: .8rem; }
.signature-actions button { border: 0; background: transparent; color: #b42318; font: inherit; cursor: pointer; }
</style>

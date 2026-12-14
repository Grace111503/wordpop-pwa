<template>
  <div v-if="store.formOpen" class="mask" @click.self="store.closeForm()">
    <div class="sheet">
      <div class="sheet-head">
        <button class="txt-btn" @click="store.closeForm()">取消</button>
        <strong>{{ store.editingId ? '编辑单词' : '录一个新词' }}</strong>
        <button class="txt-btn primary" :disabled="!canSave" @click="save">保存</button>
      </div>

      <!-- 配图 -->
      <div class="img-row">
        <label class="img-box">
          <img v-if="previewUrl" :src="previewUrl" alt="配图预览" />
          <div v-else class="img-empty">
            <span class="plus">＋</span>
            <span>配图</span>
          </div>
          <input type="file" accept="image/*" hidden @change="onPick" />
        </label>
        <button v-if="previewUrl" class="txt-btn danger" @click="clearImage">移除图片</button>
      </div>

      <label class="field">
        <span class="lbl">单词 *</span>
        <div class="term-row">
          <input
            v-model.trim="form.term"
            placeholder="如：colander"
            autocomplete="off"
            autocapitalize="none"
            autocorrect="off"
            spellcheck="false"
          />
          <button v-if="form.term" class="speak" @click.prevent="speak(form.term)" aria-label="朗读">🔊</button>
        </div>
      </label>

      <label class="field">
        <span class="lbl">释义 *</span>
        <input v-model.trim="form.meaning" placeholder="如：滤水篮" autocomplete="off" />
      </label>

      <label class="field">
        <span class="lbl">例句 / 备注</span>
        <textarea v-model.trim="form.example" rows="2" placeholder="可选，写点自己的理解"></textarea>
      </label>

      <div class="field">
        <span class="lbl">标签</span>
        <input v-model.trim="form.tagText" placeholder="多个标签用逗号分隔，如：厨房, 吃喝" autocomplete="off" />
        <div v-if="store.tags.length" class="tag-chips">
          <button
            v-for="t in store.tags"
            :key="t"
            class="chip"
            :class="{ on: parsedTags.includes(t) }"
            @click="toggleTag(t)"
          >{{ t }}</button>
        </div>
      </div>

      <button v-if="store.editingId" class="del-btn" @click="doDelete">删除这个单词</button>
    </div>
  </div>
</template>

<script setup>
import { computed, reactive, ref, watch } from 'vue'
import { useWordsStore } from '../store/words'
import { compressImage, getBlobUrl, evictBlobUrl } from '../utils/image'
import { speak } from '../utils/speech'

const store = useWordsStore()

const form = reactive({ term: '', meaning: '', example: '', tagText: '' })
const imageBlob = ref(null)
const previewUrl = ref('')

const FORM_PREVIEW_KEY = '__form_preview__'

const parsedTags = computed(() =>
  form.tagText.split(/[，,、;；\s]+/).map((s) => s.trim()).filter(Boolean)
)
const canSave = computed(() => form.term && form.meaning)

// 打开表单时回填（编辑模式）
watch(
  () => store.formOpen,
  (open) => {
    if (!open) return
    const w = store.editingWord
    form.term = w?.term || ''
    form.meaning = w?.meaning || ''
    form.example = w?.example || ''
    form.tagText = (w?.tags || []).join(', ')
    imageBlob.value = w?.imageBlob || null
    evictBlobUrl(FORM_PREVIEW_KEY)
    previewUrl.value = w?.imageBlob ? getBlobUrl(FORM_PREVIEW_KEY, w.imageBlob) : ''
  }
)

async function onPick(e) {
  const file = e.target.files?.[0]
  e.target.value = ''
  if (!file) return
  imageBlob.value = await compressImage(file)
  evictBlobUrl(FORM_PREVIEW_KEY)
  previewUrl.value = getBlobUrl(FORM_PREVIEW_KEY, imageBlob.value)
}

function clearImage() {
  imageBlob.value = null
  evictBlobUrl(FORM_PREVIEW_KEY)
  previewUrl.value = ''
}

function toggleTag(t) {
  const set = new Set(parsedTags.value)
  set.has(t) ? set.delete(t) : set.add(t)
  form.tagText = [...set].join(', ')
}

async function save() {
  if (!canSave.value) return
  await store.saveWord({
    term: form.term,
    meaning: form.meaning,
    example: form.example,
    tags: parsedTags.value,
    imageBlob: imageBlob.value
  })
}

async function doDelete() {
  if (!confirm(`删除「${form.term}」及其复习记录？`)) return
  await store.remove(store.editingId)
  store.closeForm()
}
</script>

<style scoped>
.mask {
  position: fixed;
  inset: 0;
  background: rgba(30, 25, 15, 0.35);
  display: flex;
  align-items: flex-end;
  justify-content: center;
  z-index: 50;
}

.sheet {
  width: 100%;
  max-width: 520px;
  max-height: 88vh;
  overflow-y: auto;
  background: var(--card);
  border-radius: 26px 26px 0 0;
  padding: 14px 20px calc(28px + env(safe-area-inset-bottom));
}

.sheet-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 16px;
  font-size: 16px;
}

.txt-btn {
  border: 0;
  background: transparent;
  font-size: 15px;
  color: var(--ink-2);
  cursor: pointer;
  padding: 4px 2px;
}
.txt-btn.primary { color: var(--ink); font-weight: 700; }
.txt-btn.primary:disabled { opacity: 0.35; }
.txt-btn.danger { color: #b3452f; margin-top: 8px; }

.img-row { display: flex; align-items: flex-start; gap: 12px; margin-bottom: 14px; }

.img-box {
  width: 108px;
  height: 108px;
  border-radius: 18px;
  overflow: hidden;
  background: var(--pill);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}
.img-box img { width: 100%; height: 100%; object-fit: cover; }
.img-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  color: var(--ink-2);
  font-size: 13px;
}
.img-empty .plus { font-size: 26px; line-height: 1; }

.field { display: block; margin-bottom: 14px; }
.lbl { display: block; font-size: 13px; color: var(--ink-2); margin-bottom: 6px; }

.field input,
.field textarea {
  width: 100%;
  border: 0;
  background: var(--pill);
  border-radius: 14px;
  padding: 12px 14px;
  font-size: 16px;
  color: var(--ink);
  font-family: inherit;
  resize: none;
}
.field input:focus,
.field textarea:focus { outline: 2px solid #c9bfa8; }

.term-row { display: flex; gap: 8px; align-items: center; }
.term-row input { flex: 1; }
.speak {
  border: 0;
  background: var(--pill);
  border-radius: 12px;
  width: 46px;
  height: 46px;
  font-size: 18px;
  cursor: pointer;
  flex-shrink: 0;
}

.tag-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
.chip {
  border: 0;
  background: var(--pill);
  color: var(--ink-2);
  border-radius: 999px;
  padding: 6px 13px;
  font-size: 13px;
  cursor: pointer;
}
.chip.on { background: var(--accent); color: var(--card); }

.del-btn {
  width: 100%;
  margin-top: 10px;
  border: 0;
  background: transparent;
  color: #b3452f;
  font-size: 15px;
  padding: 12px;
  border-radius: 14px;
  cursor: pointer;
}
</style>

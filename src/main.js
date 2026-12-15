import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import './style.css'
import { primeSpeech } from './utils/speech'

primeSpeech()

createApp(App).use(createPinia()).mount('#app')

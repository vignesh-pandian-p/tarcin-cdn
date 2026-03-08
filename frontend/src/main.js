import { createApp } from 'vue'
import { createPinia } from 'pinia'
import { RouterLink, RouterView } from 'vue-router'
import router from './router/index'
import App from './App.vue'
import './style.css'

const app = createApp(App)

app.use(createPinia())
app.use(router)
app.component('RouterLink', RouterLink)
app.component('RouterView', RouterView)

app.mount('#app')

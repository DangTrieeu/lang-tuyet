import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

/**
 * Thẻ og:image phải là địa chỉ tuyệt đối. Điền tên miền lúc build:
 * - tự động trên Vercel (VERCEL_PROJECT_PRODUCTION_URL, ví dụ "lang-tuyet.vercel.app")
 * - hoặc đặt biến SITE_URL (ví dụ "https://langtuyet.com") khi dùng tên miền riêng
 * - không có biến nào (chạy dev) thì để trống, đường dẫn thành tương đối.
 */
function siteUrl(): Plugin {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL
  const base = (process.env.SITE_URL || (vercel ? `https://${vercel}` : '')).replace(/\/+$/, '')
  return { name: 'site-url', transformIndexHtml: (html) => html.replaceAll('%SITE_URL%', base) }
}

export default defineConfig({
  plugins: [react(), siteUrl()],
  server: { port: 5170, strictPort: true },
  preview: { port: 5170, strictPort: true },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
})

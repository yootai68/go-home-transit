import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Supports both root hosting (Vercel/Netlify: "/") and subpath hosting (GitHub Pages: "/<repo>/")
export default defineConfig({
  base: process.env.VITE_BASE_PATH || '/',
  plugins: [react()],
});

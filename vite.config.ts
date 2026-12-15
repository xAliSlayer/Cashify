import { defineConfig } from 'vite'

export default defineConfig({
  server: {
    // Cargo locks intermediate binaries while the native shell is compiling.
    watch: { ignored: ['**/src-tauri/**', '**/release/**'] },
  },
})

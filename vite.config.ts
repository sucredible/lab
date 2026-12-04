import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages(https://<user>.github.io/lab/)처럼 하위 경로에 올려도 동작하도록 상대 경로로 빌드
  base: './',
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.ts'],
  },
});

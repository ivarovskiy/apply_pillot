import { defineConfig } from 'tsup';

// dts is off: consumers read types from ./src (the "types" export), so no
// cross-package .d.ts emit is needed. Runtime consumers get ./dist (cjs/esm).
export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm', 'cjs'],
  dts: false,
  sourcemap: true,
  clean: true,
});

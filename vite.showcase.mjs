import { defineConfig, mergeConfig } from 'vite';
import base from './vite.config.mjs';
export default mergeConfig(base, defineConfig({ base: './', build: { outDir: 'dist-showcase', rollupOptions: { input: 'showcase.html' } } }));

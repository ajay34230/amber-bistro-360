import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// VITE_BASE is set only for the GitHub Pages build (project site under /amber-bistro-360/). Local and test builds use '/'.
export default defineConfig({ base: process.env.VITE_BASE ?? '/', plugins: [react()] });

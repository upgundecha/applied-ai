import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
export default defineConfig({
 site:'https://upgundecha.github.io',
 base:'/applied-ai',
 output:'static',
 trailingSlash:'always',
 build:{format:'directory'},
 vite:{plugins:[tailwindcss()]}
});

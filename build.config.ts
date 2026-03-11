import { defineBuildConfig } from 'unbuild'

export default defineBuildConfig({
  declaration: true,
  entries: [
    {
      builder: 'mkdist',
      input: './src/runtime',
      outDir: './dist/runtime',
      pattern: ['**/*.ts'],
      format: 'esm',
      ext: 'js'
    }
  ],
  externals: [
    'nuxt',
    'nuxt/schema',
    '@nuxt/schema',
    '@nuxt/kit',
    'vue',
    'vue-router',
    '#app',
    '#imports'
  ]
})

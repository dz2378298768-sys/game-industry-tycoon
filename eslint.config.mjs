import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import reactHooks from 'eslint-plugin-react-hooks'
import reactRefresh from 'eslint-plugin-react-refresh'

export default tseslint.config(
  // docs/ 存放文档与浏览器取证脚本（Node CommonJS，运行在 CDP 上下文），
  // 不参与应用构建，不受应用 TS 规范约束；归档脚本不应让 lint:check 失败。
  { ignores: ['dist', 'node_modules', 'docs', 'code'] },
  js.configs.recommended,
  {files:['scripts/sim315/*.mjs'],languageOptions:{globals:{console:'readonly',process:'readonly'}}},
  ...tseslint.configs.recommended,
  {
    rules: {
      '@typescript-eslint/no-explicit-any': 'off',
      // 中文文案用全角空格（U+3000）作视觉分隔，例如标题与副标题之间的留白；它是文案内容而不是代码空白。
      // 只放行字符串/模板/正则/JSX 文本里的全角空格；出现在代码缩进或其他位置仍报错。
      'no-irregular-whitespace': ['error', { skipStrings: true, skipRegExps: true, skipTemplates: true, skipJSXText: true }],
    },
  },
  {
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
      'react-refresh': reactRefresh,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'react-refresh/only-export-components': ['warn', { allowConstantExport: true }],
    },
  }
)

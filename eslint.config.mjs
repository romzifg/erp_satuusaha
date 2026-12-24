import parser from '@typescript-eslint/parser'
import ts from '@typescript-eslint/eslint-plugin'
import hooks from 'eslint-plugin-react-hooks'

export default [{
  files: ['resources/js/**/*.{ts,tsx}'],
  languageOptions: { parser },
  plugins: { '@typescript-eslint': ts, 'react-hooks': hooks },
  rules: {
    'no-unreachable': 'error',
    'no-dupe-keys': 'error',
    'no-async-promise-executor': 'error',
    '@typescript-eslint/no-non-null-asserted-optional-chain': 'error',
    'react-hooks/rules-of-hooks': 'error',
  },
}]

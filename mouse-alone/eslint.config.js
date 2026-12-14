import ts from 'typescript-eslint';
export default ts.config({ ignores: ['src/world/domus/**'] }, ...ts.configs.recommended);

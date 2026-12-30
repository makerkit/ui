import { eslintCompatPlugin } from 'vite-plus/lint/plugins';

import paddingAroundMultilineStatements from './padding-around-multiline-statements.mjs';

/** @public */
export default eslintCompatPlugin({
  meta: { name: 'makerkit-ui' },
  rules: {
    'padding-around-multiline-statements': paddingAroundMultilineStatements,
  },
});

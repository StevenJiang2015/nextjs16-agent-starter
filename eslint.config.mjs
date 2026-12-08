import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  // 架构边界静态守卫规则：用 ESLint 固化单向依赖与服务端隔离
  {
    files: ["src/components/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/scenes/*", "@/app/*", "@/core/server/*"],
              message:
                "components/ 属于跨场景通用设计系统，禁止反向依赖 scenes/、app/ 或 core/server/。",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/scenes/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/core/server/*"],
              message:
                "scenes/ 客户端交互组件禁止直接引入 core/server/，请通过 app/ RSC Props、Server Actions 或 app/api/ Route Handler 通信。",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/core/shared/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["@/core/server/*", "@/scenes/*", "@/components/*", "@/app/*"],
              message:
                "core/shared/ 必须保持双端同构纯净，禁止依赖任何上层目录或服务端模块。",
            },
          ],
        },
      ],
    },
  },
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
  ]),
]);

export default eslintConfig;

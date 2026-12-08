import { LoginScene } from "@/scenes/auth/login-scene";
import { loginAction } from "@/app/login/actions";

/**
 * 薄路由 RSC 壳：仅负责将 Server Action 注入 scenes/auth 登录场景
 */
export default function LoginPage() {
  return <LoginScene loginAction={loginAction} />;
}

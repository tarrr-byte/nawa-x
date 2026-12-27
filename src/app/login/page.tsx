
import LoginPanel from "../../components/LoginPanel";

export default function LoginPage() {
  return (
    <LoginPanel
      title="Sign In"
      description="Enter your email & password to login"
      endpoint="/api/auth/login"
      redirectTo="/"
      usernamePlaceholder="Enter your email"
      loginFieldName="email"
    />
  );
}

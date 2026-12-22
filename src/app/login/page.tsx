import LoginPanel from "../../components/LoginPanel";

export default function LoginPage() {
  return (
    <LoginPanel
      title="Sign In"
      description="Sign in to access your Nawa-X"
      endpoint="/api/auth/login"
      redirectTo="/"
      usernamePlaceholder="Enter your email"
      loginFieldName="email"
    />
  );
}
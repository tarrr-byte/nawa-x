import LoginPanel from "../../components/LoginPanel";

export default function MasterLoginPage() {
  return (
    <LoginPanel
      title="Sign In"
      description="Welcome | Administrator"
      endpoint="/api/auth/master/login"
      redirectTo="/adm/dashboard"
      usernamePlaceholder="Master username"
    />
  );
}
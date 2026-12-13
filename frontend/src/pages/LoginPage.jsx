import AuthForm from "../components/AuthForm.jsx";
import useLogin from "../hooks/useLogin.js";

export default function LoginPage() {
  const { isPending, error, loginMutation } = useLogin();
  return <AuthForm onSubmit={loginMutation} pending={isPending} error={error} />;
}

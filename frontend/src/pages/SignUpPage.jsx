import AuthForm from "../components/AuthForm.jsx";
import useSignUp from "../hooks/useSignUp.js";

export default function SignUpPage() {
  const { isPending, error, signupMutation } = useSignUp();
  return <AuthForm signup onSubmit={signupMutation} pending={isPending} error={error} />;
}

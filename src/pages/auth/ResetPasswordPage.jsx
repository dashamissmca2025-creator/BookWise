import { ResetPasswordPanel } from '@/components/ResetPasswordPanel';

export function ResetPasswordPage() {
  return (
    <ResetPasswordPanel
      title="Set New Password"
      subtitle="Choose a strong password for your administrator account."
      loginPath="/admin/login"
      forgotPasswordPath="/admin/forgot-password"
      showLogo
      wrappedInMain
    />
  );
}

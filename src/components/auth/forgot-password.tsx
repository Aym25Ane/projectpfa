import type { DictionaryType } from "@/lib/get-dictionary"

import {
  Auth,
  AuthDescription,
  AuthForm,
  AuthHeader,
  AuthTitle,
} from "./auth-layout"
import { ForgotPasswordForm } from "./forgot-password-form"

export function ForgotPassword({ dictionary }: { dictionary: DictionaryType }) {
  const authDictionary = dictionary.auth
  const forgotPasswordDictionary = authDictionary?.forgotPassword

  return (
    <Auth dictionary={dictionary}>
      <AuthHeader>
        <AuthTitle>
          {forgotPasswordDictionary?.title ?? "Forgot Password"}
        </AuthTitle>
        <AuthDescription>
          {forgotPasswordDictionary?.description ??
            "Enter your email below to send you instructions to reset your password"}
        </AuthDescription>
      </AuthHeader>
      <AuthForm>
        <ForgotPasswordForm dictionary={authDictionary} />
      </AuthForm>
    </Auth>
  )
}

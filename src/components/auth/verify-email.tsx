import type { DictionaryType } from "@/lib/get-dictionary"

import {
  Auth,
  AuthDescription,
  AuthForm,
  AuthHeader,
  AuthTitle,
} from "./auth-layout"
import { VerifyEmailForm } from "./verify-email-form"

export function VerifyEmail({ dictionary }: { dictionary: DictionaryType }) {
  const authDictionary = dictionary.auth
  const verifyEmailCopy = authDictionary?.verifyEmail

  return (
    <Auth dictionary={dictionary}>
      <AuthHeader>
        <AuthTitle>{verifyEmailCopy?.title ?? "Verify Your Email"}</AuthTitle>
        <AuthDescription>
          {verifyEmailCopy?.description ??
            "Check your inbox for an email from us and follow the verification link"}
        </AuthDescription>
      </AuthHeader>
      <AuthForm>
        <VerifyEmailForm dictionary={authDictionary} />
      </AuthForm>
    </Auth>
  )
}

import type { DictionaryType } from "@/lib/get-dictionary"

import {
  Auth,
  AuthDescription,
  AuthForm,
  AuthHeader,
  AuthTitle,
} from "./auth-layout"
import { NewPasswordForm } from "./new-password-form"

export function NewPassword({ dictionary }: { dictionary: DictionaryType }) {
  const authDictionary = dictionary.auth
  const newPasswordCopy = authDictionary?.newPassword

  return (
    <Auth dictionary={dictionary}>
      <AuthHeader>
        <AuthTitle>{newPasswordCopy?.title ?? "New Password"}</AuthTitle>
        <AuthDescription>
          {newPasswordCopy?.description ?? "Enter your new password"}
        </AuthDescription>
      </AuthHeader>
      <AuthForm>
        <NewPasswordForm dictionary={authDictionary} />
      </AuthForm>
    </Auth>
  )
}

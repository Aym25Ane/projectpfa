import type { DictionaryType } from "@/lib/get-dictionary"

import {
  Auth,
  AuthDescription,
  AuthForm,
  AuthHeader,
  AuthTitle,
} from "./auth-layout"
import { RegisterForm } from "./register-form"

export function Register({ dictionary }: { dictionary: DictionaryType }) {
  const authDictionary = dictionary.auth ?? {}
  const signUpCopy = authDictionary.signUp ?? {}

  return (
    <Auth
      imgSrc="/images/illustrations/misc/welcome.svg"
      dictionary={dictionary}
    >
      <AuthHeader>
        <AuthTitle>{signUpCopy.title ?? "Sign Up"}</AuthTitle>
        <AuthDescription>
          {signUpCopy.description ??
            "Enter your information to create an account"}
        </AuthDescription>
      </AuthHeader>
      <AuthForm>
        <RegisterForm dictionary={authDictionary} />
      </AuthForm>
    </Auth>
  )
}

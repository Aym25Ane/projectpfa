import type { DictionaryType } from "@/lib/get-dictionary"

import {
  Auth,
  AuthDescription,
  AuthForm,
  AuthHeader,
  AuthTitle,
} from "./auth-layout"
import { SignInForm } from "./sign-in-form"

export function SignIn({ dictionary }: { dictionary: DictionaryType }) {
  const authDictionary = dictionary.auth ?? {}
  const signInCopy = authDictionary.signIn ?? {}

  return (
    <Auth
      imgSrc="/images/illustrations/misc/welcome.svg"
      dictionary={dictionary}
    >
      <AuthHeader>
        <AuthTitle>{signInCopy.title ?? "Sign In"}</AuthTitle>
        <AuthDescription>
          {signInCopy.description ??
            "Enter your email below to sign in to your account"}
        </AuthDescription>
      </AuthHeader>
      <AuthForm>
        <SignInForm dictionary={authDictionary} />
      </AuthForm>
    </Auth>
  )
}

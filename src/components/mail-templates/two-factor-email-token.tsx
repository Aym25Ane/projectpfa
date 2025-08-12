import * as React from 'react';
import { BaseEmailTemplate } from './based-email-templte';

interface TwoFactorTokenEmailProps {
  token: string;
  loginUrl: string;
}

export const TwoFactorTokenEmail: React.FC<Readonly<TwoFactorTokenEmailProps>> = ({
  token,
  loginUrl,
}) => (
  <BaseEmailTemplate
    title="Two-Factor Authentication Code"
    content={
      <p>Your 2FA code is: <strong>{token}</strong>. Please enter this code to complete your login.</p>
    }
    buttonText="Login to Your Account"
    buttonUrl={loginUrl}
  />
);
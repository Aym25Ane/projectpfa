import * as React from 'react';
import { BaseEmailTemplate } from './based-email-templte';

interface PasswordResetEmailProps {
  resetLink: string;
}

export const PasswordResetEmail: React.FC<Readonly<PasswordResetEmailProps>> = ({
  resetLink,
}) => (
  <BaseEmailTemplate
    title="Reset Your Password"
    content={
      <p>You have requested to reset your password. Click the button below to set a new password.</p>
    }
    buttonText="Reset Password"
    buttonUrl={resetLink}
  />
);
import * as React from 'react';
import { BaseEmailTemplate } from './based-email-templte';

interface VerificationEmailProps {
  confirmLink: string;
}

export const VerificationEmail: React.FC<Readonly<VerificationEmailProps>> = ({
  confirmLink,
}) => (
  <BaseEmailTemplate
    title="Confirm Your Email"
    content={
      <p>Thank you for signing up! Please confirm your email address to complete your registration.</p>
    }
    buttonText="Confirm Email"
    buttonUrl={confirmLink}
  />
);
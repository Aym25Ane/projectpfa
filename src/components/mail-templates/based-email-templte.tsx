import * as React from 'react';

interface BaseEmailTemplateProps {
  title: string;
  content: React.ReactNode;
  buttonText?: string;
  buttonUrl?: string;
}

export const BaseEmailTemplate: React.FC<Readonly<BaseEmailTemplateProps>> = ({
  title,
  content,
  buttonText,
  buttonUrl,
}) => (
  <div style={{ fontFamily: 'Arial, sans-serif', lineHeight: 1.6, color: '#333', maxWidth: '600px', margin: '0 auto', padding: '20px' }}>
    <table width="100%" cellPadding="0" cellSpacing="0" style={{ backgroundColor: '#f8f8f8', padding: '20px' }}>
      <tr>
        <td>
          <h1 style={{ color: '#444', textAlign: 'center' }}>{title}</h1>
          <div style={{ backgroundColor: '#ffffff', borderRadius: '5px', padding: '20px', marginTop: '20px' }}>
            {content}
            {buttonText && buttonUrl && (
              <a href={buttonUrl} style={{ display: 'inline-block', backgroundColor: '#007bff', color: '#ffffff', textDecoration: 'none', padding: '10px 20px', borderRadius: '5px', textAlign: 'center' }}>
                {buttonText}
              </a>
            )}
          </div>
          <p style={{ textAlign: 'center', marginTop: '20px', fontSize: '12px', color: '#666' }}>This is an automated email. Please do not reply.</p>
        </td>
      </tr>
    </table>
  </div>
);
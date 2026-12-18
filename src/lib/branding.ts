import { pool } from './db';

export interface CompanyBranding {
  softwareName: string;
  companyName: string;
  logoUrl: string | null;
  address: string;
  phone: string;
  email: string;
  currencyCode: string;
  defaultLanguage: 'en' | 'ur';
}

export async function getCompanyBranding(): Promise<CompanyBranding> {
  const { rows } = await pool.query<{
    software_name: string;
    company_name: string;
    logo_key: string | null;
    address: string | null;
    phone: string | null;
    email: string | null;
    currency_code: string;
    default_language: 'en' | 'ur';
  }>(`SELECT * FROM company_settings WHERE id = 1`);

  const row = rows[0];
  return {
    softwareName: row?.software_name || 'AI TRADING',
    companyName: row?.company_name || 'AI Trading Company',
    logoUrl: row?.logo_key ? `/api/attachments/logo?key=${encodeURIComponent(row.logo_key)}` : null,
    address: row?.address || '',
    phone: row?.phone || '',
    email: row?.email || '',
    currencyCode: row?.currency_code || 'PKR',
    defaultLanguage: row?.default_language || 'en',
  };
}

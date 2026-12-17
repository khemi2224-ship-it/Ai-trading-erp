import { getRequestConfig } from 'next-intl/server';

export default getRequestConfig(async ({ requestLocale }) => {
  const requestedLocale = await requestLocale;
  const locale = requestedLocale === 'ur' ? 'ur' : 'en';

  return {
    locale,
    messages: {},
  };
});

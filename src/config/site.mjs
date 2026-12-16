export const site = process.env.PUBLIC_SITE_URL || 'https://yajrabox.com';
export const production = process.env.CF_PAGES === '1' && process.env.CF_PAGES_BRANCH === 'main';
export const ads = {
    enabled: production && process.env.PUBLIC_ADS_ENABLED !== 'false',
    client: process.env.PUBLIC_ADSENSE_CLIENT || 'ca-pub-2399525660597307',
    slots: { sidebar: '5965792075', article: '6524198363' },
};
export const measurementId = process.env.PUBLIC_GA_MEASUREMENT_ID || 'G-L84M3XWG39';

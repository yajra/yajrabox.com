export const site = process.env.PUBLIC_SITE_URL || 'https://yajrabox.com';
export const production = process.env.CF_PAGES === '1' && process.env.CF_PAGES_BRANCH === 'main';

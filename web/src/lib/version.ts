/** The version of the release, from package.json. On the laptop it says so, not to be taken for the live app. */
export const appVersion = `v${__APP_VERSION__}${import.meta.env.DEV ? ' · local' : ''}`

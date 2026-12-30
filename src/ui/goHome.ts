import { router } from 'expo-router';

/** Back to the menu, also when the app was opened from a link and there is nothing to go back to. */
export const goHome = () => (router.canGoBack() ? router.back() : router.replace('/'));

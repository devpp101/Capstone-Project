// frontend/utils/navigation.js

/**
 * Safe back navigation helper for expo-router.
 *
 * Usage:
 *   const router = useRouter();
 *   safeBack(router);                         // default fallback
 *   safeBack(router, '/(tabs)/discover_CIOs'); // custom fallback
 */
export function safeBack(router, fallback = '/(tabs)/Logged_In/homepage') {
  try {
    // Web: if there is actual history, go back
    if (typeof window !== 'undefined' && window.history && window.history.length > 1) {
      router.back();
      return;
    }

    // Native / expo: use canGoBack when available
    if (typeof router?.canGoBack === 'function' && router.canGoBack()) {
      router.back();
      return;
    }

    // Otherwise: hard replace to a safe default
    if (typeof router?.replace === 'function') {
      router.replace(fallback);
    }
  } catch (e) {
    // If router explodes for some reason, last resort: try replace
    try {
      router?.replace?.(fallback);
    } catch {
      // at this point navigation is cursed; nothing else to do
    }
  }
}
/**
 * Asks the browser to look for a new version of the app now. Browsers only do it on a page load, and an
 * app installed on the iPhone home screen is rarely reloaded: without this, the new version can wait days.
 * With `registerType: 'autoUpdate'`, a new worker found here installs and takes over by itself, which
 * fires `controllerchange` and shows the « Nouvelle version disponible » banner (UpdateNotice).
 */
export type UpdateCheckResult = 'unsupported' | 'up-to-date' | 'updating' | 'error';

type Registration = Pick<ServiceWorkerRegistration, 'update' | 'installing' | 'waiting'>;
type Container = { getRegistration(): Promise<Registration | undefined> };

function serviceWorkerContainer(): Container | undefined {
  return typeof navigator === 'undefined' ? undefined : (navigator.serviceWorker as Container | undefined);
}

export async function checkForUpdate(container: Container | undefined = serviceWorkerContainer()): Promise<UpdateCheckResult> {
  if (!container) return 'unsupported';
  try {
    const registration = await container.getRegistration();
    if (!registration) return 'unsupported';
    await registration.update();
    return registration.installing || registration.waiting ? 'updating' : 'up-to-date';
  } catch {
    return 'error';
  }
}

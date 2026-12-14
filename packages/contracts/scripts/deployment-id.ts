/** Separate Ignition journals across installations while keeping retries idempotent. */
export function deploymentIdForInstance(base: string, instance = process.env.DPP_INSTANCE): string {
  if (instance === 'legacy') return base;
  if (!instance || !/^[a-f0-9]{16}$/.test(instance))
    throw new Error('Missing or invalid DPP_INSTANCE. See docs/installation.md before deploying.');
  return 'instance-' + instance + '-' + base;
}

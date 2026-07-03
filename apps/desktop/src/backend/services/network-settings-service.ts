import type { NexusNetworkSettings } from '@nexus/shared-types';

export function defaultNetworkSettings(): NexusNetworkSettings {
  return {
    httpProxy: '',
    httpsProxy: '',
    noProxy: '',
    extraCaCertPath: '',
    mcpOfflineResolution: false,
  };
}

export function mergeNetworkSettings(
  partial?: Partial<NexusNetworkSettings>,
): NexusNetworkSettings {
  return { ...defaultNetworkSettings(), ...partial };
}

export function buildMcpSpawnEnv(opts: {
  baseEnv?: NodeJS.ProcessEnv;
  network: NexusNetworkSettings;
  serverEnv?: Record<string, string>;
}): Record<string, string> {
  const env: Record<string, string> = {};
  for (const [key, value] of Object.entries(opts.baseEnv ?? process.env)) {
    if (value !== undefined) env[key] = value;
  }

  if (opts.network.httpProxy.trim()) {
    env.HTTP_PROXY = opts.network.httpProxy.trim();
    env.http_proxy = opts.network.httpProxy.trim();
  }
  if (opts.network.httpsProxy.trim()) {
    env.HTTPS_PROXY = opts.network.httpsProxy.trim();
    env.https_proxy = opts.network.httpsProxy.trim();
  }
  if (opts.network.noProxy.trim()) {
    env.NO_PROXY = opts.network.noProxy.trim();
    env.no_proxy = opts.network.noProxy.trim();
  }
  if (opts.network.extraCaCertPath.trim()) {
    env.NODE_EXTRA_CA_CERTS = opts.network.extraCaCertPath.trim();
  }

  Object.assign(env, opts.serverEnv ?? {});
  return env;
}

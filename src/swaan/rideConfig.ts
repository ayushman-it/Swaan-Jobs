export type RideVehicle = 'bike' | 'auto' | 'car';
export type MobilityModule = 'ride' | 'local_services';
export type MobilityConfig = {
  defaultModule: MobilityModule;
  labels: Record<MobilityModule, string>;
  vehicles: RideVehicle[];
};
export const defaultMobilityConfig: MobilityConfig = {
  defaultModule: 'ride',
  labels: { ride: 'Swaan Ride', local_services: 'Local Services' },
  vehicles: ['bike', 'auto', 'car'],
};
export function parseMobilityConfig(value: unknown): MobilityConfig {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const labels = raw.labels && typeof raw.labels === 'object' ? raw.labels as Record<string, unknown> : {};
  const label = (key: MobilityModule) => typeof labels[key] === 'string' && labels[key].trim() && labels[key].trim().length <= 40 ? labels[key].trim() : defaultMobilityConfig.labels[key];
  const vehicles = Array.isArray(raw.vehicles) ? defaultMobilityConfig.vehicles.filter(v => (raw.vehicles as unknown[]).includes(v)) : defaultMobilityConfig.vehicles;
  return {
    defaultModule: raw.defaultModule === 'local_services' ? 'local_services' : 'ride',
    labels: { ride: label('ride'), local_services: label('local_services') },
    vehicles: vehicles.length ? vehicles : [...defaultMobilityConfig.vehicles],
  };
}

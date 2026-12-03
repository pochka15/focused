export type Mode<T = unknown> = { enabled: boolean; data: T };

export type Modes = {
  help: Mode;
  syncing: Mode<{ lastUpdated: number }>;
};

export type ModeName = keyof Modes;

export const getDefaultModes = (): Modes => ({
  help: { enabled: false, data: {} },
  syncing: { enabled: false, data: { lastUpdated: 0 } },
});

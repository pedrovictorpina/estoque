import * as migration_20261210_022323_inicial from './20261210_022323_inicial';

export const migrations = [
  {
    up: migration_20261210_022323_inicial.up,
    down: migration_20261210_022323_inicial.down,
    name: '20261210_022323_inicial'
  },
];

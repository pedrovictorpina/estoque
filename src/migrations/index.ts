import * as migration_20261210_022323_inicial from './20261210_022323_inicial';
import * as migration_20261210_025647_fotos_no_bucket from './20261210_025647_fotos_no_bucket';
import * as migration_20261210_152952_revisao_projeto from './20261210_152952_revisao_projeto';

export const migrations = [
  {
    up: migration_20261210_022323_inicial.up,
    down: migration_20261210_022323_inicial.down,
    name: '20261210_022323_inicial',
  },
  {
    up: migration_20261210_025647_fotos_no_bucket.up,
    down: migration_20261210_025647_fotos_no_bucket.down,
    name: '20261210_025647_fotos_no_bucket',
  },
  {
    up: migration_20261210_152952_revisao_projeto.up,
    down: migration_20261210_152952_revisao_projeto.down,
    name: '20261210_152952_revisao_projeto'
  },
];

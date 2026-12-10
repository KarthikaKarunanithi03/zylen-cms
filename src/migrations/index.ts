import * as migration_20261210_054828_initial from './20261210_054828_initial';
import * as migration_20261210_055449_articles_api_keys from './20261210_055449_articles_api_keys';

export const migrations = [
  {
    up: migration_20261210_054828_initial.up,
    down: migration_20261210_054828_initial.down,
    name: '20261210_054828_initial',
  },
  {
    up: migration_20261210_055449_articles_api_keys.up,
    down: migration_20261210_055449_articles_api_keys.down,
    name: '20261210_055449_articles_api_keys'
  },
];

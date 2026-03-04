import { Configuration } from '../../db/models/entity';
import ConfigurationController from '../controllers/ConfigurationController';
import { BaseRouter } from './BaseRouter';

export class ConfigurationRouter extends BaseRouter<Configuration> {
  private configurationController: ConfigurationController;

  constructor() {
    const controller = new ConfigurationController();
    super('/configuration', controller);
    this.configurationController = controller;
  }
}


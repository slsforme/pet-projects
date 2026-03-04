import { Configuration } from "../../db/models/entity";
import ConfigurationService from "../services/ConfigurationService";
import { BaseController } from "./BaseController";

class ConfigurationController extends BaseController<Configuration> {
  private configurationService: ConfigurationService;
  
  constructor() {
    const service = new ConfigurationService();
    super(service);
    this.configurationService = service;
  }
}

export default ConfigurationController;
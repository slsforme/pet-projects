import { Configuration } from "../../db/models/entity";
import { BaseService } from "./BaseService";

class ConfigurationService extends BaseService<Configuration> {
    constructor() {
        super(Configuration);
    }
}

export default ConfigurationService;

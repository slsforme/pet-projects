import { AuthToken } from "../../db/models/entity";
import { BaseService } from "./BaseService";

class AuthTokenService extends BaseService<AuthToken> {
    constructor() {
        super(AuthToken);
    }

    override async findById(discordID: string) {
      return await this.repository.findOneBy({ 
        discordID: discordID 
      });
    }

    async update(discordID: string, data: Partial<AuthToken>): Promise<AuthToken | null> {
      const result = await this.repository.update({ discordID: discordID }, data as any);
  
      if (result.affected === 0) {
        return null; 
      }
      
      return this.findById(discordID);
    }
  
    override async delete(id: string): Promise<AuthToken | null> {
      const entityToRemove = await this.findById(id);
      if (!entityToRemove) {
        return null;
      }
      
      const result = await this.repository.delete({ discordID: id });
      if (result.affected > 0) {
        return entityToRemove;
      }
      
      return null;
    }
}

export default AuthTokenService;

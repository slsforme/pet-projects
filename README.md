# PumpFunRuggerMonitor 

### Monitor with API & CLI & DB for detecting ruggers in Solana Blockchain.

#### Installation:

1.     git clone https://github.com/slsforme/PumpFunRuggerMonitor.git
2.     npm i
    
Start application:

3.     docker-compose up -d


### Architecture & Technological Stack of the Project:

Project contains 4 Main Modules: **BASE**, **API**, **CLI**, **DATABASE**. (Discord Bot should be implemented in future)

Current Technogical Stack is: Typescript, NodeJS, ExpressJS, MongoDB (with TypeORM), Kafka, Redis and Docker.

#### Arhictecture:
BASE has 4 modules, which connected to each other in next way:

    pumpFunMonitor.ts got new pump.fun token from Yellowstone Geyser, after getting it's metadata (Bonding Curve and Mint Address) it sends message with Metadata to tokensTransfersMonitor.ts.

    tokensTransfersMonitor.ts in turn sending fresh Bonding Curve to already created gRPC Stream, so all TXs connected to this Token will be tracked. After retrieving data - Buy or Sell we check if TX amount more, than 0.1 $SOL, then we check if it's was bought by WL or BL wallet (so we won't add to cache). Then if everything is clear we getting Metadata of TX (like AccountKeys and so on) and adding data to Redis Cache, which gonna be read by transactionsMonitor.ts. 

    In turn transactionMonitor.ts reading all new Blocks in Solana Blockchain. Every Block contain TXs, which current module is reading and check for match in Redis Cache. If we found match - we checking tx: If it has 0.1 Amount of $SOL Being transfered - skipping this TX. If it has more than 7 Account Keys - we skipping it again, because everything, that has more than 7 Account Keys are Swaps / TX connected to Jito and etc, so we don't even need to parse them. If TX got through our checks we get type of TX - if it's Outflow then we:
    
    Check if it's WL Wallet - if it's in out WL cache - we skipping it, if it has total Balance (100K in assets - $SOL + $JUP + $RAY) - we skip it. Also we check if this TX connected to Blacklisted wallet. If it is - we check again, if it's in our WL Cache - we don't adding it to Blacklist. Also again we check it's Balance - if total sum of Assets > 100K$ we don't add it to Blacklist. In other way we add it to Blacklist. IF All checks return false, we just adding receiver to cache and keep tracking it. 

    If it's Inflow:

    We just check if sender in Blacklist. If he is - we add current wallet to Blacklist too, in another case we just adding sender wallet to cache.

    So if we added wallet to cache, then we sending it via Kafka to accountsMonitor.ts so a relation will be formed.
    
    Relation:
        Relation between wallets is the one of the hardest things in this project.
        It's forming like this:

        Mint Address 1: Key Account 1 -> WalletX -> Wallet123
                        Key Account 2 -> WalletY -> Wallet456
                        Key Account 3 -> WalletZ -> Wallet890

        Mint Address 2: Key Account 4 -> WalletU -> WalletLOL
                        Key Account 5 -> WalletI -> WalletKEK
                        Key Account 6 -> WalletO -> WalletGGG

    Description:
        So Mint Address is a pump.fun token, which holds Dictionaries of KeyAccount: Wallets (Array Of Wallets to be more precise) in it. Key Account - is the first wallet in chain - wallet, which bought pump.fun token. Next wallet in chain - wallet which is connected to it (so Key Wallet sent $SOL to him, or Key Wallet got $SOL from him). The chain continues, if wallet also got Inflow or Outflow TX. 

        So if we found 3 OR MORE coincidence in relations of ONE Mint Address - we Blacklisting that account and all Accounts, which are connected to it in CHAIN. (so if Wallet123 got blacklisted in First Chain in Example, we blacklist WalletX and Key Account 1 as well)


<hr>

### Structure of the Project:

### src/ (Base)
#### Main Modules in src/ 
- pump.fun Monitor: Detects new pump.fun tokens.
- Token Transfers Monitor: Detects Buys & Sells of tracked tokens.
- Transactions Monitor: Detects Transaction of tracked wallets.
- Accounts Monitor: Used for detecting relations between wallets & managing DB.

    **Submodules**: 
        redis: Used for Redis Management
        utils: Used for handling useful functions
        whitelist: Used for handling functions for Whitelist checking 

### api/ (Application Programming Interface)
#### Main modules in api/
- middleware: Middleware for Custom Authentication.
- schema: Main Module which represent whole API with 1 main endpoint .

    **Submodules**:
        types: Used for static typing Incoming Request from Client & Response from Server.
        Auth Token Manager: Used for Auth Token generating & includes helpful functions for creating Auth Token DB Object.



### cli/ (Command Line Application)
#### Main Modules in cli/
- cli: Entry Point to CLI
- menus: Includes all Menus for CLI: Main Menu, Authentication Token Management Menu, Blacklist & Whitelist Management Menu

    **Submodules**:
        utils: Includes all useful function for CLI (Like user-friendly Datetime converter)


### config/ (Configuration)
#### Modules in config/
- App Config: Includes all useful Objects (like Logger or Kafka Config) for App
- User Config: Created for User: Includes Configurational Data like Node URL, Backup Node URL and so on.
- Variables Config: Includes Parsed Data from User config. Dynamically updates if User Config being changed.


### db/ (Database)
#### Modules in db/
- models: Includes all Entities in Database.


### nginx/ (Reverse - Proxy Server)
- Includes configuration file for NGINX.


### bot/ (Discord Bot)
- Not Implemented Yet.



import { Injectable, OnModuleDestroy, OnModuleInit } from "@nestjs/common";
import { drizzle } from 'drizzle-orm/neon-http'
import * as schema from "./schema/index.js";

@Injectable()
export class DrizzleService implements OnModuleInit, OnModuleDestroy {

    private db: ReturnType<typeof drizzle<typeof schema>>;

    async onModuleInit() {
        this.db = drizzle(process.env.DATABASE_URL!)
    }
    onModuleDestroy() {

    }
}
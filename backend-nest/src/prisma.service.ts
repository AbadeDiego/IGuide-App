import { Injectable, OnModuleDestroy } from '@nestjs/common';
import postgres from '@prisma/orm-postgres/runtime';
import { contractFromJson } from '@prisma/orm-postgres/static';
import type { Contract } from './prisma/contract.d.js';
import contractJson from './prisma/contract.json' with { type: 'json' };

function connect() {
  const url = process.env.DATABASE_URL;
  if (!url) throw Error('Configure DATABASE_URL');
  return postgres({ contract: contractFromJson<Contract>(contractJson), url });
}

@Injectable()
export class PrismaService implements OnModuleDestroy {
  readonly client = connect();

  async onModuleDestroy() {
    await this.client.close();
  }
}

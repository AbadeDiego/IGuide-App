import {
  Controller, Get, NotFoundException, Param, ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

@Controller()
export class CatalogController {
  constructor(private readonly db: PrismaService) {}

  @Get('health')
  async health() {
    try {
      await this.db.client.orm.public.Story.first();
      return { status: 'ok' };
    } catch {
      throw new ServiceUnavailableException('Banco de dados indisponível.');
    }
  }

  @Get('stories')
  list() {
    return this.db.client.orm.public.Story.orderBy(s => s.displayOrder.asc()).all();
  }

  @Get('stories/:id')
  async detail(@Param('id') id: string) {
    if (!/^[a-z0-9-]{1,80}$/.test(id)) throw new NotFoundException('História não encontrada.');
    const story = await this.db.client.orm.public.Story.where({ id }).first();
    if (!story) throw new NotFoundException('História não encontrada.');
    return story;
  }
}

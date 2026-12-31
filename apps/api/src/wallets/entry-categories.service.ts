import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { WALLET_CATEGORIES } from './wallet.constants';
import type { EntryDirection } from './wallet.constants';
import {
  CreateEntryCategoryDto,
  UpdateEntryCategoryDto,
} from './dto/entry-category.dto';

const FIELDS = {
  id: true,
  name: true,
  direction: true,
  base_category: true,
  is_active: true,
} as const;

@Injectable()
export class EntryCategoriesService {
  constructor(private prisma: PrismaService) {}

  /** Inactive ones too, so old entries and the settings page can name them. */
  findAll(merchantId: string) {
    return this.prisma.entry_categories.findMany({
      where: { merchant_id: merchantId },
      select: FIELDS,
      orderBy: [{ direction: 'asc' }, { name: 'asc' }],
    });
  }

  create(merchantId: string, userId: string, dto: CreateEntryCategoryDto) {
    this.assertBase(dto.direction, dto.base_category);
    return this.unique(() =>
      this.prisma.entry_categories.create({
        data: {
          merchant_id: merchantId,
          name: this.cleanName(dto.name),
          direction: dto.direction,
          base_category: dto.base_category,
          created_by: userId,
          updated_by: userId,
        },
        select: FIELDS,
      }),
    );
  }

  async update(
    id: string,
    merchantId: string,
    userId: string,
    dto: UpdateEntryCategoryDto,
  ) {
    const found = await this.prisma.entry_categories.findFirst({
      where: { id, merchant_id: merchantId },
    });
    if (!found) throw new NotFoundException('Category not found');
    if (dto.base_category && dto.base_category !== found.base_category) {
      this.assertBase(found.direction as EntryDirection, dto.base_category);
      // Changing it would leave past entries under a category that moved.
      const used = await this.prisma.wallet_entries.count({
        where: { category_id: id },
      });
      if (used) {
        throw new BadRequestException(
          'Kelompok tidak bisa diubah setelah kategori dipakai',
        );
      }
    }
    return this.unique(() =>
      this.prisma.entry_categories.update({
        where: { id },
        data: {
          name: dto.name === undefined ? undefined : this.cleanName(dto.name),
          base_category: dto.base_category,
          is_active: dto.is_active,
          updated_by: userId,
          updated_at: new Date(),
        },
        select: FIELDS,
      }),
    );
  }

  private assertBase(direction: EntryDirection, base: string) {
    const allowed: readonly string[] = WALLET_CATEGORIES[direction];
    if (!allowed.includes(base)) {
      throw new BadRequestException(
        `Category ${base} cannot move money ${direction}`,
      );
    }
  }

  private cleanName(name: string) {
    const clean = name.trim();
    if (!clean) throw new BadRequestException('Name is required');
    return clean;
  }

  private async unique<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if ((error as { code?: string })?.code === 'P2002') {
        throw new ConflictException('Kategori dengan nama itu sudah ada');
      }
      throw error;
    }
  }
}

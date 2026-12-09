import {
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service.js';
import { CreateCategoryDto } from './dto/create-category.dto.js';
import { UpdateCategoryDto } from './dto/update-category.dto.js';

@Injectable()
export class CategoriesService {
  constructor(private readonly prisma: PrismaService) {}

  // Create category
  async create(dto: CreateCategoryDto) {
    try {
      return await this.prisma.jobCategory.create({
        data: {
          name: dto.name,
          slug: dto.slug,
          description: dto.description,
        },
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Category name or slug already exists');
      }
      throw error;
    }
  }

  // Get active categories
  async findAll() {
    return this.prisma.jobCategory.findMany({
      where: { isActive: true },
      orderBy: { name: 'asc' },
    });
  }

  // Get all categories (Super Admin)
  async findAllAdmin() {
    return this.prisma.jobCategory.findMany({
      orderBy: { name: 'asc' },
    });
  }

  // Update category
  async update(id: string, dto: UpdateCategoryDto) {
    const category = await this.prisma.jobCategory.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    try {
      return await this.prisma.jobCategory.update({
        where: { id },
        data: dto,
      });
    } catch (error) {
      if ((error as { code?: string }).code === 'P2002') {
        throw new ConflictException('Category name or slug already exists');
      }
      throw error;
    }
  }

  // Activate / deactivate category
  async setActive(id: string, isActive: boolean) {
    const category = await this.prisma.jobCategory.findUnique({
      where: { id },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }

    return this.prisma.jobCategory.update({
      where: { id },
      data: { isActive },
    });
  }
}
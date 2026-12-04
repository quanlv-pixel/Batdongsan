import {
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { Type } from 'class-transformer';
import {
  PropertyType,
  TransactionType,
} from '../../generated/prisma/enums.js';

export const LISTING_SORT_OPTIONS = [
  'newest',
  'price_asc',
  'price_desc',
  'area_desc',
] as const;

export type ListingSortOption = (typeof LISTING_SORT_OPTIONS)[number];

export class QueryListingsDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  limit?: number = 20;

  @IsOptional()
  @IsString()
  province?: string;

  @IsOptional()
  @IsString()
  district?: string;

  @IsOptional()
  @IsString()
  ward?: string;

  @IsOptional()
  @IsEnum(PropertyType)
  propertyType?: PropertyType;

  @IsOptional()
  @IsEnum(TransactionType)
  transactionType?: TransactionType;

  @IsOptional()
  @Matches(/^[1-9]\d*$/, {
    message: 'minPrice must be a positive integer',
  })
  minPrice?: string;

  @IsOptional()
  @Matches(/^[1-9]\d*$/, {
    message: 'maxPrice must be a positive integer',
  })
  maxPrice?: string;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minArea?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxArea?: number;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  @IsOptional()
  @IsIn(LISTING_SORT_OPTIONS)
  sort?: ListingSortOption;
}

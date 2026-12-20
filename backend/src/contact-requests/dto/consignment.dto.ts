import {
  IsEnum,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
} from 'class-validator';
import {
  ConsignmentStatus,
  PropertyType,
  TransactionType,
} from '../../generated/prisma/enums.js';

export class CreateConsignmentDto {
  @IsString()
  @IsNotEmpty({ message: 'title must not be empty' })
  @MaxLength(200)
  title!: string;

  @IsEnum(PropertyType)
  propertyType!: PropertyType;

  @IsEnum(TransactionType)
  transactionType!: TransactionType;

  @IsString()
  @Matches(/^[1-9]\d*$/, { message: 'expectedPriceVnd must be a positive integer string' })
  expectedPriceVnd!: string;

  @IsNumber()
  @Min(1)
  areaSqm!: number;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  province!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  district!: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  ward?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  notes?: string;
}

export class AssignConsignmentDto {
  @IsString()
  @IsNotEmpty({ message: 'agentId must not be empty' })
  agentId!: string;
}

export class UpdateConsignmentStatusDto {
  @IsEnum(ConsignmentStatus)
  status!: ConsignmentStatus;
}

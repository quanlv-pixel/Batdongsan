import {
  Equals,
  IsBoolean,
  IsEnum,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';
import { FinancialReadiness, UrgencyLevel } from '../../generated/prisma/enums.js';

export class CreateContactRequestDto {
  @IsString()
  @IsNotEmpty({ message: 'listingId must not be empty' })
  listingId!: string;

  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString({ message: 'message must be a string' })
  @IsNotEmpty({ message: 'message must not be blank when provided' })
  @MaxLength(1000, { message: 'message must not exceed 1000 characters' })
  message?: string;

  @IsBoolean({ message: 'contactConsent must be a boolean' })
  @Equals(true, { message: 'contactConsent must be true' })
  contactConsent!: boolean;

  @IsOptional()
  @IsEnum(FinancialReadiness, { message: 'financialReadiness must be a valid enum value' })
  financialReadiness?: FinancialReadiness;

  @IsOptional()
  @IsEnum(UrgencyLevel, { message: 'urgencyLevel must be a valid enum value' })
  urgencyLevel?: UrgencyLevel;
}

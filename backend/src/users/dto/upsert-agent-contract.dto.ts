import {
  IsEnum,
  IsISO8601,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
} from 'class-validator';
import { ContractStatus, EmploymentType } from '../../generated/prisma/enums.js';

export class UpsertAgentContractDto {
  @IsString()
  @IsNotEmpty({ message: 'contractCode must not be empty' })
  @MaxLength(50, { message: 'contractCode must not exceed 50 characters' })
  contractCode!: string;

  @IsEnum(EmploymentType, { message: 'employmentType must be FULL_TIME or PARTNER' })
  employmentType!: EmploymentType;

  @IsString()
  @Matches(/^\d+$/, { message: 'baseSalaryVnd must be a non-negative integer string' })
  baseSalaryVnd!: string;

  @IsNumber()
  @Min(0, { message: 'commissionRate must be >= 0' })
  @Max(50, { message: 'commissionRate must be <= 50' })
  commissionRate!: number;

  @IsISO8601({}, { message: 'startDate must be a valid ISO date string' })
  startDate!: string;

  @IsOptional()
  @IsISO8601({}, { message: 'endDate must be a valid ISO date string' })
  endDate?: string | null;

  @IsEnum(ContractStatus, { message: 'status must be ACTIVE or EXPIRED' })
  status!: ContractStatus;
}

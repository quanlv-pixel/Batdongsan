import { IsEnum } from 'class-validator';
import { BoostTier } from '../../generated/prisma/enums.js';

export class BoostListingDto {
  @IsEnum(BoostTier, { message: 'tier must be one of FREE, SILVER, DIAMOND' })
  tier!: BoostTier;
}

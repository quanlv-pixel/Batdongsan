import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { SavedListingsService } from './saved-listings.service.js';
import { QuerySavedListingsDto } from './dto/query-saved-listings.dto.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';

@Controller('saved-listings')
@UseGuards(JwtAuthGuard)
export class SavedListingsController {
  constructor(private readonly savedListingsService: SavedListingsService) {}

  /**
   * GET /api/saved-listings/ids
   * Registered strictly before :listingId routes.
   */
  @Get('ids')
  async getSavedListingIds(@CurrentUser('id') userId: string) {
    return this.savedListingsService.getSavedListingIds(userId);
  }

  @Get()
  async getSavedListings(
    @CurrentUser('id') userId: string,
    @Query() query: QuerySavedListingsDto,
  ) {
    return this.savedListingsService.getSavedListings(userId, query);
  }

  @Post(':listingId')
  @HttpCode(HttpStatus.OK)
  async saveListing(
    @CurrentUser('id') userId: string,
    @Param('listingId') listingId: string,
  ) {
    return this.savedListingsService.saveListing(userId, listingId);
  }

  @Delete(':listingId')
  @HttpCode(HttpStatus.OK)
  async unsaveListing(
    @CurrentUser('id') userId: string,
    @Param('listingId') listingId: string,
  ) {
    return this.savedListingsService.unsaveListing(userId, listingId);
  }
}

import {
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import { FavoritesService } from './favorites.service';

@ApiTags('Favorites')
@ApiBearerAuth()
@Controller('favorites')
export class FavoritesController {
  constructor(private readonly favoritesService: FavoritesService) {}

  @Get()
  @ApiOperation({ summary: 'List current user favorite branches' })
  @ApiOkResponse({ description: 'Favorite branches returned' })
  async listMyFavorites(@CurrentUser() user: AuthenticatedUser) {
    return this.favoritesService.listMyFavorites(user.id);
  }

  @Post(':branchId')
  @ApiOperation({ summary: 'Save a branch to favorites (idempotent)' })
  @ApiOkResponse({ description: 'Branch added to favorites' })
  async addFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ) {
    return this.favoritesService.addFavorite(user.id, branchId);
  }

  @Delete(':branchId')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove a branch from favorites' })
  @ApiNoContentResponse({ description: 'Branch removed from favorites' })
  async removeFavorite(
    @CurrentUser() user: AuthenticatedUser,
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ): Promise<void> {
    await this.favoritesService.removeFavorite(user.id, branchId);
  }
}

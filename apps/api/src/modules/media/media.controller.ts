import {
  BadRequestException,
  Controller,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiCreatedResponse,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type';
import {
  MAX_VIDEO_BYTES,
  MediaService,
  type UploadedMediaResult,
} from './media.service';

interface MulterUploadedFile {
  buffer: Buffer;
  originalname: string;
  mimetype: string;
  size: number;
}

@ApiTags('Media Upload')
@ApiBearerAuth()
@Controller('media')
export class MediaController {
  constructor(private readonly mediaService: MediaService) {}

  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('upload')
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_VIDEO_BYTES },
    }),
  )
  @ApiConsumes('multipart/form-data')
  @ApiQuery({
    name: 'folder',
    required: false,
    enum: ['branding', 'branches', 'portfolio', 'chat', 'general'],
  })
  @ApiBody({
    schema: {
      type: 'object',
      properties: {
        file: { type: 'string', format: 'binary' },
      },
      required: ['file'],
    },
  })
  @ApiOperation({
    summary:
      'Upload an image (JPG/PNG/WebP/GIF up to 10MB) or video (MP4/WebM/MOV up to 50MB)',
  })
  @ApiCreatedResponse({ description: 'Media uploaded and public URL returned' })
  async uploadMedia(
    @CurrentUser() user: AuthenticatedUser,
    @UploadedFile() file: MulterUploadedFile | undefined,
    @Query('folder') folder?: string,
  ): Promise<UploadedMediaResult> {
    if (!file) {
      throw new BadRequestException({
        code: 'MISSING_FILE',
        message: 'Vui lòng chọn tệp ảnh hoặc video để tải lên.',
      });
    }

    return this.mediaService.saveUploadedFile({
      buffer: file.buffer,
      originalName: file.originalname,
      userId: user.id,
      folder,
    });
  }
}

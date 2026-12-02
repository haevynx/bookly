import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiCreatedResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { BusinessMemberRole } from '@bookly/shared-types';
import { IsBoolean } from 'class-validator';
import { RequireBusinessRoles } from '../auth/decorators/business-roles.decorator';
import { Public } from '../auth/decorators/public.decorator';
import { CreateVoucherDto } from './dto/create-voucher.dto';
import { ValidateVoucherDto } from './dto/validate-voucher.dto';
import { VouchersService } from './vouchers.service';

class ToggleVoucherDto {
  @IsBoolean()
  isActive: boolean;
}

@ApiTags('Vouchers & Promotions')
@Controller()
export class VouchersController {
  constructor(private readonly vouchersService: VouchersService) {}

  @Public()
  @Get('branches/:branchId/vouchers')
  @ApiOperation({ summary: 'List active public vouchers available at a branch' })
  @ApiOkResponse({ description: 'Active branch vouchers returned' })
  async listBranchVouchers(
    @Param('branchId', new ParseUUIDPipe({ version: '4' })) branchId: string,
  ) {
    return this.vouchersService.listPublicBranchVouchers(branchId);
  }

  @Public()
  @Throttle({ default: { limit: 30, ttl: 60_000 } })
  @Post('vouchers/validate')
  @ApiOperation({
    summary: 'Validate a voucher code and preview discount amount for a branch',
  })
  @ApiOkResponse({ description: 'Voucher discount preview returned' })
  async validateVoucher(@Body() dto: ValidateVoucherDto) {
    return this.vouchersService.validateVoucher(dto);
  }

  @Get('businesses/:businessId/vouchers')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER, BusinessMemberRole.STAFF)
  @ApiOperation({ summary: 'List all vouchers for a business (Owner / Staff)' })
  @ApiOkResponse({ description: 'Business vouchers returned' })
  async listBusinessVouchers(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
  ) {
    return this.vouchersService.listBusinessVouchers(businessId);
  }

  @Post('businesses/:businessId/vouchers')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Create a promotional voucher (Owner)' })
  @ApiCreatedResponse({ description: 'Voucher created' })
  async createVoucher(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Body() dto: CreateVoucherDto,
  ) {
    return this.vouchersService.createVoucher(businessId, dto);
  }

  @Patch('businesses/:businessId/vouchers/:voucherId/status')
  @ApiBearerAuth()
  @RequireBusinessRoles(BusinessMemberRole.OWNER)
  @ApiOperation({ summary: 'Activate or pause a voucher (Owner)' })
  @ApiOkResponse({ description: 'Voucher status updated' })
  async toggleStatus(
    @Param('businessId', new ParseUUIDPipe({ version: '4' }))
    businessId: string,
    @Param('voucherId', new ParseUUIDPipe({ version: '4' })) voucherId: string,
    @Body() dto: ToggleVoucherDto,
  ) {
    return this.vouchersService.setVoucherActive(
      businessId,
      voucherId,
      dto.isActive,
    );
  }
}

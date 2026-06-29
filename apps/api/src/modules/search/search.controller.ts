import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { ApiTags, ApiBearerAuth, ApiOperation, ApiQuery } from '@nestjs/swagger';
import { IsString, IsOptional, IsUUID, MinLength } from 'class-validator';
import { SearchService } from './search.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

class SearchQueryDto {
  @IsUUID()
  workspaceId: string;

  @IsString()
  @MinLength(2)
  q: string;

  @IsOptional()
  limit?: number;
}

@ApiTags('Search')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('search')
export class SearchController {
  constructor(private readonly searchService: SearchService) {}

  @Get()
  @ApiOperation({ summary: 'Prefix search across tasks and projects using Trie DSA' })
  @ApiQuery({ name: 'workspaceId', required: true })
  @ApiQuery({ name: 'q', required: true, description: 'Search prefix (min 2 chars)' })
  @ApiQuery({ name: 'limit', required: false })
  search(@Query() query: SearchQueryDto) {
    return this.searchService.search(query.workspaceId, query.q, query.limit ?? 10);
  }
}

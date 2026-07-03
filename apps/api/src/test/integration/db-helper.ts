import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { User } from '../../database/entities/user.entity';
import { RefreshToken } from '../../database/entities/refresh-token.entity';
import { Organization } from '../../database/entities/organization.entity';
import { OrganizationMember } from '../../database/entities/organization-member.entity';

export function integrationDbModule() {
  return TypeOrmModule.forRoot({
    type: 'postgres',
    host: process.env.DB_HOST ?? 'localhost',
    port: +(process.env.DB_PORT ?? 5432),
    username: process.env.DB_USERNAME ?? 'devtaskhub',
    password: process.env.DB_PASSWORD ?? 'devtaskhub_secret',
    database: process.env.DB_TEST_NAME ?? 'devtaskhub_test',
    entities: [User, RefreshToken, Organization, OrganizationMember],
    synchronize: true,
    logging: false,
  });
}

// Truncate tables in dependency order before each test so each test starts clean.
export async function truncateAll(ds: DataSource) {
  await ds.query(
    'TRUNCATE refresh_tokens, organization_members, organizations, users CASCADE',
  );
}

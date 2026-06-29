import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { randomUUID } from 'crypto';
import { FileAttachment } from '../../database/entities/file-attachment.entity';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'application/pdf',
  'text/plain', 'text/csv',
  'application/zip',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
]);

const MAX_FILE_SIZE = 50 * 1024 * 1024; // 50 MB

export interface PresignResult {
  uploadUrl: string;
  s3Key: string;
  expiresIn: number;
}

@Injectable()
export class FilesService {
  private s3: S3Client;
  private bucket: string;

  constructor(
    private config: ConfigService,
    @InjectRepository(FileAttachment) private attachRepo: Repository<FileAttachment>,
  ) {
    this.bucket = config.get('aws.s3Bucket');
    this.s3 = new S3Client({
      region: config.get('aws.region'),
      credentials:
        config.get('nodeEnv') !== 'production'
          ? undefined // uses default chain (env vars / instance profile)
          : {
              accessKeyId: config.get('aws.accessKeyId'),
              secretAccessKey: config.get('aws.secretAccessKey'),
            },
    });
  }

  /**
   * Step 1 — client requests a presigned PUT URL.
   * The file is uploaded directly to S3 from the browser; the API never handles the bytes.
   */
  async createPresignedUploadUrl(
    uploaderId: string,
    originalName: string,
    mimeType: string,
    sizeBytes: number,
  ): Promise<PresignResult> {
    if (!ALLOWED_MIME_TYPES.has(mimeType)) {
      throw new BadRequestException(`File type '${mimeType}' is not allowed`);
    }
    if (sizeBytes > MAX_FILE_SIZE) {
      throw new BadRequestException('File exceeds 50 MB limit');
    }

    const ext = originalName.split('.').pop() ?? 'bin';
    const s3Key = `uploads/${uploaderId}/${randomUUID()}.${ext}`;
    const expiresIn = 300; // 5 minutes

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: s3Key,
      ContentType: mimeType,
      ContentLength: sizeBytes,
      Metadata: { uploader: uploaderId, originalName },
    });

    const uploadUrl = await getSignedUrl(this.s3, command, { expiresIn });
    return { uploadUrl, s3Key, expiresIn };
  }

  /**
   * Step 2 — client calls this after the S3 PUT succeeds.
   * Creates the FileAttachment record in the database.
   */
  async confirmUpload(
    uploaderId: string,
    s3Key: string,
    originalName: string,
    mimeType: string,
    sizeBytes: number,
    taskId?: string,
    commentId?: string,
  ): Promise<FileAttachment> {
    return this.attachRepo.save(
      this.attachRepo.create({
        uploaderId,
        s3Key,
        originalName,
        mimeType,
        sizeBytes,
        taskId: taskId ?? null,
        commentId: commentId ?? null,
      }),
    );
  }

  /** Generate a time-limited download URL for a file */
  async getDownloadUrl(id: string): Promise<string> {
    const file = await this.attachRepo.findOne({ where: { id } });
    if (!file) throw new NotFoundException('File not found');

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: file.s3Key,
      ResponseContentDisposition: `attachment; filename="${file.originalName}"`,
    });

    return getSignedUrl(this.s3, command, { expiresIn: 900 }); // 15 min
  }

  async findForTask(taskId: string): Promise<FileAttachment[]> {
    return this.attachRepo.find({
      where: { taskId },
      relations: ['uploader'],
      order: { createdAt: 'DESC' },
    });
  }

  async remove(id: string, requesterId: string): Promise<void> {
    const file = await this.attachRepo.findOne({ where: { id } });
    if (!file) throw new NotFoundException('File not found');
    if (file.uploaderId !== requesterId) {
      throw new BadRequestException('You can only delete your own uploads');
    }

    await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: file.s3Key }));
    await this.attachRepo.remove(file);
  }
}

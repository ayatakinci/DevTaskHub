import { Test } from '@nestjs/testing';
import { BadRequestException, NotFoundException } from '@nestjs/common';
import { getRepositoryToken } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { FilesService } from './files.service';
import { FileAttachment } from '../../database/entities/file-attachment.entity';

// Mock the entire AWS SDK so no network calls are made in tests
jest.mock('@aws-sdk/client-s3', () => ({
  S3Client: jest.fn().mockImplementation(() => ({ send: jest.fn() })),
  PutObjectCommand: jest.fn(),
  DeleteObjectCommand: jest.fn(),
  GetObjectCommand: jest.fn(),
}));

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockResolvedValue('https://s3.amazonaws.com/bucket/key?presigned=1'),
}));

function makeAttachRepo() {
  return {
    findOne: jest.fn(),
    find: jest.fn(),
    create: jest.fn((dto) => dto),
    save: jest.fn(async (e) => ({ id: 'file-1', ...e })),
    remove: jest.fn(),
  };
}

function makeConfig() {
  return {
    get: jest.fn((key: string) => {
      const map: Record<string, string> = {
        'aws.region': 'eu-west-1',
        'aws.s3Bucket': 'devtaskhub-files',
        'aws.accessKeyId': 'AKIA_TEST',
        'aws.secretAccessKey': 'secret',
        nodeEnv: 'test',
      };
      return map[key];
    }),
  };
}

describe('FilesService', () => {
  let service: FilesService;
  let attachRepo: ReturnType<typeof makeAttachRepo>;

  beforeEach(async () => {
    attachRepo = makeAttachRepo();
    const module = await Test.createTestingModule({
      providers: [
        FilesService,
        { provide: getRepositoryToken(FileAttachment), useValue: attachRepo },
        { provide: ConfigService, useValue: makeConfig() },
      ],
    }).compile();
    service = module.get(FilesService);
  });

  describe('createPresignedUploadUrl', () => {
    it('returns a presigned upload URL for an allowed MIME type', async () => {
      const result = await service.createPresignedUploadUrl(
        'user-1', 'photo.png', 'image/png', 1024,
      );
      expect(result.uploadUrl).toMatch(/presigned/);
      expect(result.s3Key).toMatch(/uploads\/user-1\//);
      expect(result.expiresIn).toBe(300);
    });

    it('throws BadRequestException for a disallowed MIME type', async () => {
      await expect(
        service.createPresignedUploadUrl('user-1', 'malware.exe', 'application/x-msdownload', 1024),
      ).rejects.toThrow(BadRequestException);
    });

    it('throws BadRequestException when file exceeds 50 MB', async () => {
      const tooBig = 51 * 1024 * 1024;
      await expect(
        service.createPresignedUploadUrl('user-1', 'huge.pdf', 'application/pdf', tooBig),
      ).rejects.toThrow(BadRequestException);
    });

    it('accepts files exactly at the 50 MB limit', async () => {
      const exactLimit = 50 * 1024 * 1024;
      await expect(
        service.createPresignedUploadUrl('user-1', 'big.pdf', 'application/pdf', exactLimit),
      ).resolves.toHaveProperty('uploadUrl');
    });

    it('accepts all allowed MIME types', async () => {
      const allowed = [
        ['image/jpeg', 'photo.jpg'],
        ['image/png', 'photo.png'],
        ['image/gif', 'anim.gif'],
        ['image/webp', 'img.webp'],
        ['application/pdf', 'doc.pdf'],
        ['text/plain', 'notes.txt'],
        ['text/csv', 'data.csv'],
        ['application/zip', 'archive.zip'],
      ];
      for (const [mime, name] of allowed) {
        await expect(
          service.createPresignedUploadUrl('user-1', name, mime, 1024),
        ).resolves.toHaveProperty('uploadUrl');
      }
    });

    it('generates a unique S3 key per call', async () => {
      const r1 = await service.createPresignedUploadUrl('user-1', 'a.pdf', 'application/pdf', 100);
      const r2 = await service.createPresignedUploadUrl('user-1', 'b.pdf', 'application/pdf', 100);
      expect(r1.s3Key).not.toBe(r2.s3Key);
    });
  });

  describe('confirmUpload', () => {
    it('saves a FileAttachment record and returns it', async () => {
      const result = await service.confirmUpload(
        'user-1', 'uploads/user-1/uuid.pdf', 'report.pdf', 'application/pdf', 2048, 'task-1',
      );
      expect(attachRepo.save).toHaveBeenCalled();
      expect(result).toHaveProperty('id', 'file-1');
    });

    it('saves with null taskId and commentId when not provided', async () => {
      await service.confirmUpload('user-1', 'uploads/user-1/uuid.pdf', 'report.pdf', 'application/pdf', 2048);
      const saved = attachRepo.create.mock.calls[0][0];
      expect(saved.taskId).toBeNull();
      expect(saved.commentId).toBeNull();
    });
  });

  describe('getDownloadUrl', () => {
    it('returns a presigned download URL for a known file', async () => {
      attachRepo.findOne.mockResolvedValue({ id: 'file-1', s3Key: 'uploads/u/f.pdf', originalName: 'f.pdf' });
      const url = await service.getDownloadUrl('file-1');
      expect(url).toMatch(/presigned/);
    });

    it('throws NotFoundException for unknown file', async () => {
      attachRepo.findOne.mockResolvedValue(null);
      await expect(service.getDownloadUrl('ghost')).rejects.toThrow(NotFoundException);
    });
  });

  describe('remove', () => {
    it('deletes from S3 and removes DB record for the uploader', async () => {
      const file = { id: 'file-1', s3Key: 'key', uploaderId: 'user-1' };
      attachRepo.findOne.mockResolvedValue(file);
      const { S3Client } = require('@aws-sdk/client-s3');
      const s3Instance = new S3Client();
      s3Instance.send.mockResolvedValue({});

      await service.remove('file-1', 'user-1');

      expect(attachRepo.remove).toHaveBeenCalledWith(file);
    });

    it('throws NotFoundException for unknown file', async () => {
      attachRepo.findOne.mockResolvedValue(null);
      await expect(service.remove('ghost', 'user-1')).rejects.toThrow(NotFoundException);
    });

    it('throws BadRequestException when requester is not the uploader', async () => {
      attachRepo.findOne.mockResolvedValue({ id: 'file-1', s3Key: 'key', uploaderId: 'owner' });
      await expect(service.remove('file-1', 'other-user')).rejects.toThrow(BadRequestException);
    });
  });
});

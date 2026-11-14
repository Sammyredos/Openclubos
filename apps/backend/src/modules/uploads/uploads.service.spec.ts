import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { plainToInstance } from 'class-transformer';
import { validate } from 'class-validator';
import { PresignedUrlDto } from './dto/presigned-url.dto';
import { UploadsService } from './uploads.service';

jest.mock('@aws-sdk/s3-request-presigner', () => ({
  getSignedUrl: jest.fn().mockResolvedValue('https://r2.example.com/signed'),
}));

describe('UploadsService', () => {
  let service: UploadsService;

  beforeEach(() => {
    jest.clearAllMocks();
    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'R2_ENDPOINT') return 'https://r2.example.com';
        if (key === 'R2_BUCKET') return 'openclub-test';
        if (key === 'CDN_BASE_URL') return 'https://cdn.example.com';
        return 'test-value';
      }),
    } as unknown as ConfigService;

    service = new UploadsService(configService);
  });

  it('DTO rejects disallowed contentType and oversized filename', async () => {
    const dto = plainToInstance(PresignedUrlDto, {
      filename: 'a'.repeat(256) + '.png',
      contentType: 'text/html',
    });
    const errors = await validate(dto);
    expect(errors.map((e) => e.property)).toEqual(
      expect.arrayContaining(['filename', 'contentType']),
    );
  });

  it('rejects directory traversal, path separators, null bytes, and mismatched extensions', async () => {
    await expect(
      service.getPresignedUrl('../secret.png', 'image/png'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.getPresignedUrl('folder/avatar.png', 'image/png'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.getPresignedUrl('folder\\avatar.png', 'image/png'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.getPresignedUrl('avatar.png\0.jpg', 'image/png'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.getPresignedUrl('payload.html', 'image/png'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.getPresignedUrl('vector.svg', 'image/png'),
    ).rejects.toThrow(BadRequestException);
    await expect(
      service.getPresignedUrl('file.txt', 'text/plain'),
    ).rejects.toThrow(BadRequestException);
  });

  it('sanitizes filename characters and builds flat uploads/ key with validated extension', async () => {
    const res = await service.getPresignedUrl(
      'My Club Logo (2026)!.png',
      'image/png',
    );

    expect(getSignedUrl).toHaveBeenCalledTimes(1);
    const commandArg = (getSignedUrl as jest.Mock).mock.calls[0][1];
    expect(commandArg.input.Key).toMatch(
      /^uploads\/[a-f0-9]{32}-My_Club_Logo_2026\.png$/,
    );
    expect(res.publicUrl).toMatch(
      /^https:\/\/cdn\.example\.com\/uploads\/[a-f0-9]{32}-My_Club_Logo_2026\.png$/,
    );
  });

  it('appends canonical extension when filename omits an extension', async () => {
    const res = await service.getPresignedUrl('tournament-banner', 'image/jpeg');
    expect(res.publicUrl).toMatch(
      /^https:\/\/cdn\.example\.com\/uploads\/[a-f0-9]{32}-tournament-banner\.jpg$/,
    );
  });
});


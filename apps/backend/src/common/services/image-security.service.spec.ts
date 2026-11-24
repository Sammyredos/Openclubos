import { BadRequestException } from '@nestjs/common';
import sharp from 'sharp';
import { ImageSecurityService } from './image-security.service';

describe('ImageSecurityService', () => {
  let service: ImageSecurityService;

  beforeEach(() => {
    service = new ImageSecurityService();
  });

  it('rejects a Windows PE executable renamed as .png (MZ magic bytes)', async () => {
    const fakeExe = Buffer.from(
      '4d5a90000300000004000000ffff0000b8000000000000004000000000000000',
      'hex',
    );
    await expect(service.sanitizeImageBuffer(fakeExe)).rejects.toThrow(
      BadRequestException,
    );
  });

  it('rejects an HTML/script payload disguised as a data:image/png URL', async () => {
    const htmlPayload = Buffer.from('<script>alert("xss")</script>').toString(
      'base64',
    );
    await expect(
      service.sanitizeDataUrl(`data:image/png;base64,${htmlPayload}`),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects SVG data URIs (blocks SVG XSS)', async () => {
    const svgPayload = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
    ).toString('base64');
    await expect(
      service.sanitizeDataUrl(`data:image/svg+xml;base64,${svgPayload}`),
    ).rejects.toThrow(BadRequestException);
  });

  it('rejects javascript: URLs in image fields', async () => {
    await expect(
      service.sanitizeImageField('javascript:alert(1)'),
    ).rejects.toThrow(BadRequestException);
  });

  it('re-encodes genuine PNG and strips appended polyglot malware bytes', async () => {
    const validPng = await sharp({
      create: {
        width: 16,
        height: 16,
        channels: 4,
        background: { r: 0, g: 154, b: 96, alpha: 1 },
      },
    })
      .png()
      .toBuffer();

    const marker = Buffer.from('MALICIOUS_POLYGLOT_PAYLOAD_12345');
    const polyglot = Buffer.concat([validPng, marker]);

    const result = await service.sanitizeImageBuffer(polyglot);
    expect(result.mimeType).toBe('image/png');
    expect(result.ext).toBe('.png');
    expect(result.width).toBe(16);
    expect(result.height).toBe(16);
    expect(result.buffer.includes(marker)).toBe(false);
    expect(result.dataUrl.startsWith('data:image/png;base64,')).toBe(true);
  });

  it('accepts and re-encodes genuine JPEG and WebP images', async () => {
    const validJpeg = await sharp({
      create: {
        width: 12,
        height: 12,
        channels: 3,
        background: { r: 15, g: 23, b: 42 },
      },
    })
      .jpeg()
      .toBuffer();

    const jpegRes = await service.sanitizeImageBuffer(validJpeg);
    expect(jpegRes.mimeType).toBe('image/jpeg');
    expect(jpegRes.ext).toBe('.jpg');

    const validWebp = await sharp({
      create: {
        width: 12,
        height: 12,
        channels: 4,
        background: { r: 0, g: 154, b: 96, alpha: 1 },
      },
    })
      .webp()
      .toBuffer();

    const webpRes = await service.sanitizeImageBuffer(validWebp);
    expect(webpRes.mimeType).toBe('image/webp');
    expect(webpRes.ext).toBe('.webp');
  });
});

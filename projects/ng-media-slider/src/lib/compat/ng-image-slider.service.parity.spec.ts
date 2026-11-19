import { TestBed } from '@angular/core/testing';
import { v10 } from '../../parity-fixtures/fixtures';
import { NgImageSliderService } from './ng-image-slider.service';

interface ServiceFixture {
  isBase64: { input: string; output: boolean }[];
  base64FileExtension: { input: string; output: string }[];
}
const recorded: ServiceFixture = v10.service;

describe('NgImageSliderService (parity with both original packages)', () => {
  const service = () => TestBed.inject(NgImageSliderService);

  for (const c of recorded.isBase64) {
    it(`isBase64(${JSON.stringify(c.input)})`, () => expect(service().isBase64(c.input)).toBe(c.output));
  }

  for (const c of recorded.base64FileExtension) {
    it(`base64FileExtension(${JSON.stringify(c.input)})`, () => expect(service().base64FileExtension(c.input)).toBe(c.output));
  }

  for (const c of v10.ordering.cases) {
    it(`orderArray: ${c.name} ${c.type} (sorts in place, as the original did)`, () => {
      const input = structuredClone(c.input);
      const result = service().orderArray(input, c.type);
      expect(result).toBe(input);
      expect(result.map((i) => i.id)).toEqual(c.output);
    });
  }

  it('orderArray returns empty or missing input as-is', () => {
    const empty: { order?: number }[] = [];
    expect(service().orderArray(empty, 'ASC')).toBe(empty);
    expect(service().orderArray(undefined, 'ASC')).toEqual([]);
    const items = [{ order: 2 }, { order: 1 }];
    expect(service().orderArray(items, '')).toEqual([{ order: 2 }, { order: 1 }]);
  });

  it('isImageExist resolves from the image load result', async () => {
    const created: { onload?: () => void; onerror?: () => void; src?: string }[] = [];
    vi.stubGlobal(
      'Image',
      class {
        onload?: () => void;
        onerror?: () => void;
        set src(value: string) {
          created.push(this);
          queueMicrotask(() => (value.includes('missing') ? this.onerror?.() : this.onload?.()));
        }
      },
    );
    try {
      expect(await service().isImageExist('ok.jpg')).toBe(true);
      expect(await service().isImageExist('missing.jpg')).toBe(false);
      expect(await service().isImageExist('')).toBe(false);
      expect(created.length).toBe(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('isImageExist resolves false outside a browser', async () => {
    vi.stubGlobal('Image', undefined);
    try {
      expect(await service().isImageExist('ok.jpg')).toBe(false);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

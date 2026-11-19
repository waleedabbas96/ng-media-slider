import { Injectable } from '@angular/core';
import { orderItems } from '../core/ordering';
import { OrderType } from '../models';

const BASE64 = /^([0-9a-zA-Z+/]{4})*(([0-9a-zA-Z+/]{2}==)|([0-9a-zA-Z+/]{3}=))?$/;

/**
 * The helper service exported by `ng-image-slider` / `ng-image-slider-v16`, kept so code
 * that injected it still compiles and behaves the same (parity-tested against both).
 *
 * @deprecated The slider no longer needs it. It will be removed in a future major version.
 */
@Injectable({ providedIn: 'root' })
export class NgImageSliderService {
  /** True when the string is valid base64 (without a `data:` prefix). An empty string counts as valid. */
  isBase64(str: string): boolean {
    return BASE64.test(str);
  }

  /**
   * File type of a `data:...;base64,` URI, e.g. `'png'` or `'mp4'`.
   * Like the original, other strings return their first 11 characters.
   */
  base64FileExtension(str: string): string {
    return str.substring('data:image/'.length, str.indexOf(';base64'));
  }

  /**
   * Sorts items by their `order` key, ASC or DESC; items without one go last.
   * Like the original, it sorts `arr` in place and returns it. Unlike the original,
   * the sort is stable.
   */
  orderArray<T extends { order?: number | null }>(arr: T[] = [], orderType: OrderType | string = 'ASC'): T[] {
    if (!arr?.length || !orderType) {
      return arr;
    }
    const sorted = orderItems(arr, orderType === 'DESC' ? 'DESC' : 'ASC');
    sorted.forEach((item, i) => (arr[i] = item));
    return arr;
  }

  /** Resolves `true` if the image at `url` loads, `false` if it fails (or outside a browser). */
  isImageExist(url: string): Promise<boolean> {
    if (!url || typeof Image === 'undefined') {
      return Promise.resolve(false);
    }
    return new Promise((resolve) => {
      const image = new Image();
      image.onload = () => resolve(true);
      image.onerror = () => resolve(false);
      image.src = url;
    });
  }
}
